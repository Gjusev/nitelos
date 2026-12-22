"""EX: the job says success, one refund is missing (kind ``sqlite``, offline).

A refund job reports success. The list of approved refunds comes from the source,
not from the job. The built-in SQLite collector reads the destination and says how
many rows each approved refund has. Three destinations, three decisions:

- one refund is missing: ``failure``
- all refunds are there: ``success``
- the database cannot be read: ``abstained``
"""

from __future__ import annotations

import json
import sqlite3
import tempfile
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from nitelos import Verifier, parse_request
from nitelos.collect import host_trust_bindings, run_collector
from nitelos.collect.sqlite_rows import COLLECTOR

APPROVED = ("R-1041", "R-1042", "R-1043")  # from the source system
SUBJECT = {"job": "refunds"}


def verify(database: Path) -> Any:
    result = run_collector(
        COLLECTOR,
        {
            "evidence_id": "refunds-table",
            "checkpoint_id": "after-job",
            "subject": SUBJECT,
            "database": str(database),
            "table": "refunds",
            "key_column": "id",
            "keys": list(APPROVED),
        },
    )
    request = {
        "schema_version": "1",
        "request_id": "refund-job",
        "objective": "Every approved refund was recorded once",
        "checkpoint_id": "after-job",
        "as_of": datetime.now(UTC).isoformat().replace("+00:00", "Z"),
        "criteria": [
            {
                "id": refund,
                "description": f"{refund} is recorded exactly once",
                "kind": "assertion",
                "scope": "external",
                "evidence_ids": [item.id for item in result.evidence],
                "subject": SUBJECT,
                "pointer": f"/sqlite/records/{refund}/count",
                "operator": "equals",
                "expected": 1,
            }
            for refund in APPROVED
        ],
        "evidence": [json.loads(item.model_dump_json(exclude_none=True)) for item in result.evidence],
    }
    bindings = host_trust_bindings(result) if result.error is None else ()
    decision = Verifier(trust_bindings=bindings).verify(parse_request(json.dumps(request)))
    print(f"decision: {decision.decision}")
    if result.error is not None:
        print(f"  {result.error.code.value}")
    for criterion, refund in zip(decision.criteria, APPROVED, strict=True):
        found = "nothing"
        if result.evidence:
            data = json.loads(result.evidence[0].model_dump_json())["data"]
            found = data["sqlite"]["records"][refund]["count"]
        print(f"  {refund}: expected 1, found {found} ({criterion.state})")
    return decision


def run() -> list[Any]:
    decisions = []
    with tempfile.TemporaryDirectory() as folder:
        for name, rows in (("one missing", ("R-1041", "R-1043")), ("all there", APPROVED)):
            path = Path(folder) / f"{name}.sqlite"
            db = sqlite3.connect(path)
            with db:
                db.execute("CREATE TABLE refunds (id TEXT)")
                db.executemany("INSERT INTO refunds VALUES (?)", [(row,) for row in rows])
            db.close()
            print(f"\n{name}")
            decisions.append(verify(path))
        print("\ndatabase unreadable")
        decisions.append(verify(Path(folder) / "absent.sqlite"))
    return decisions


if __name__ == "__main__":
    print("refund job: success")
    run()
