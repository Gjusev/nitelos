"""Check the result of an n8n workflow from outside n8n.

    python check_refunds.py https://n8n.example.com/webhook/refund-readback \\
        https://n8n.example.com/webhook/refund-verdict

The second URL is optional: the verdict is sent there, so n8n can tell a person.
READBACK_TOKEN holds the value of the webhook's X-Readback-Token header. Exit code:
0 success, 1 failure, 2 abstained or not checked. Run it after the workflow, with
cron, a CI job or any scheduler.
"""

from __future__ import annotations

import json
import os
import sqlite3
import sys
import tempfile
import urllib.request
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from nitelos import Verifier, parse_request
from nitelos.collect import host_trust_bindings, run_collector
from nitelos.collect.sqlite_rows import COLLECTOR

SUBJECT = {"workflow": "refund-job"}


def read_back(url: str, token: str) -> tuple[list[str], list[str]] | None:
    """The approved and the written ids, or None when they cannot be read."""
    request = urllib.request.Request(url, headers={"X-Readback-Token": token})  # noqa: S310
    try:
        with urllib.request.urlopen(request, timeout=20) as response:  # noqa: S310
            body = json.load(response)
        approved, written = body["approved"], body["written"]
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(f"read-back failed: {type(error).__name__}")
        return None
    if not (isinstance(approved, list) and approved and isinstance(written, list)):
        print("read-back failed: unexpected answer")
        return None
    return approved, written


def check(approved: list[str], written: list[str]) -> Any:
    """Every approved refund was written once, and nothing else was."""
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "readback.sqlite"
        db = sqlite3.connect(path)
        with db:
            db.execute("CREATE TABLE written (id TEXT)")
            db.executemany("INSERT INTO written VALUES (?)", [(row,) for row in written])
        db.close()
        evidence = run_collector(
            COLLECTOR,
            {
                "evidence_id": "refunds",
                "checkpoint_id": "after-run",
                "subject": SUBJECT,
                "database": str(path),
                "table": "written",
                "key_column": "id",
                "keys": approved,  # at most 100 per check
            },
        )
    checks = [(row, f"/sqlite/records/{row}/count", 1) for row in approved]
    checks.append(("nothing-unexpected", "/sqlite/unexpected_count", 0))
    request = {
        "schema_version": "1",
        "request_id": "refund-job",
        "objective": "Every approved refund was written once",
        "checkpoint_id": "after-run",
        "as_of": datetime.now(UTC).isoformat().replace("+00:00", "Z"),
        "criteria": [
            {
                "id": name,
                "description": name,
                "kind": "assertion",
                "scope": "external",
                "evidence_ids": [item.id for item in evidence.evidence],
                "subject": SUBJECT,
                "pointer": pointer,
                "operator": "equals",
                "expected": expected,
            }
            for name, pointer, expected in checks
        ],
        "evidence": [item.model_dump(mode="json", exclude_none=True) for item in evidence.evidence],
    }
    bindings = host_trust_bindings(evidence) if evidence.error is None else ()
    return Verifier(trust_bindings=bindings).verify(parse_request(json.dumps(request)))


def send(url: str, token: str, verdict: dict[str, Any]) -> None:
    """Send the verdict to n8n. A failed delivery never changes the verdict."""
    headers = {"X-Readback-Token": token, "Content-Type": "application/json"}
    request = urllib.request.Request(url, json.dumps(verdict).encode(), headers)  # noqa: S310
    try:
        urllib.request.urlopen(request, timeout=20).close()  # noqa: S310
    except (OSError, ValueError) as error:
        print(f"verdict not delivered: {type(error).__name__}")


def main() -> int:
    token = os.environ.get("READBACK_TOKEN", "")
    rows = read_back(sys.argv[1], token)
    verdict: dict[str, Any] = {"decision": "abstained", "refuted": []}
    if rows is None:
        print("abstained: no evidence, so no verdict")
    else:
        result = check(*rows)
        refuted = [c.criterion_id for c in result.criteria if str(c.state) == "refuted"]
        verdict = {"decision": str(result.decision), "refuted": refuted}
        print(result.decision)
        for criterion in result.criteria:
            print(f"  {criterion.criterion_id}: {criterion.state}")
    if len(sys.argv) > 2:
        send(sys.argv[2], token, verdict)
    return {"success": 0, "failure": 1}.get(verdict["decision"], 2)


if __name__ == "__main__":
    raise SystemExit(main())
