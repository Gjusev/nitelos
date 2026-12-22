"""SQL-01..08: SQLite read-back collector (kind ``sqlite``)."""

from __future__ import annotations

import hashlib
import json
import sqlite3
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest

from _collector_contract import assert_contract
from nitelos import Verifier, parse_request
from nitelos.cli import main as cli_main
from nitelos.collect import CollectorErrorCode, host_trust_bindings, run_collector
from nitelos.collect.sqlite_rows import COLLECTOR, SqliteConfig

SUBJECT = {"table": "orders"}


@pytest.fixture
def database(tmp_path: Path) -> Path:
    path = tmp_path / "it's #1.sqlite"  # characters that matter in a file URI
    with sqlite3.connect(path) as db:
        db.execute("CREATE TABLE orders (run TEXT, id TEXT, amount INTEGER, rev INTEGER, raw BLOB)")
    db.close()
    return path


def _insert(path: Path, *rows: tuple[Any, ...]) -> None:
    with sqlite3.connect(path) as db:
        db.executemany("INSERT INTO orders VALUES (?, ?, ?, ?, NULL)", rows)
    db.close()


def _config(path: Path, **changes: Any) -> dict[str, Any]:
    return {
        "evidence_id": "readback",
        "checkpoint_id": "cp",
        "subject": SUBJECT,
        "database": str(path),
        "table": "orders",
        "key_column": "id",
        "keys": ["A", "B"],
        "columns": ["amount", "rev"],
        "where": {"run": "r1"},
        **changes,
    }


def _data(config: dict[str, Any]) -> dict[str, Any]:
    result = run_collector(COLLECTOR, config)
    assert result.error is None, result.error
    data: dict[str, Any] = json.loads(result.evidence[0].model_dump_json())["data"]["sqlite"]
    return data


def _decision(config: dict[str, Any], *checks: tuple[str, Any]) -> tuple[str, list[str]]:
    result = run_collector(COLLECTOR, config)
    request = {
        "schema_version": "1",
        "request_id": "r",
        "objective": "o",
        "checkpoint_id": "cp",
        "as_of": datetime.now(UTC).isoformat().replace("+00:00", "Z"),
        "criteria": [
            {
                "id": f"c{index}",
                "description": pointer,
                "kind": "assertion",
                "scope": "external",
                "evidence_ids": [item.id for item in result.evidence],
                "subject": SUBJECT,
                "pointer": pointer,
                "operator": "equals",
                "expected": expected,
            }
            for index, (pointer, expected) in enumerate(checks)
        ],
        "evidence": [json.loads(item.model_dump_json(exclude_none=True)) for item in result.evidence],
    }
    bindings = host_trust_bindings(result) if result.error is None else ()
    verdict = Verifier(trust_bindings=bindings).verify(parse_request(json.dumps(request)))
    return str(verdict.decision), [str(c.state) for c in verdict.criteria]


def test_sql01_contract(database: Path) -> None:
    _insert(database, ("r1", "A", 1, 1), ("r1", "B", 2, 1))
    assert_contract(COLLECTOR, SqliteConfig.model_validate_json(json.dumps(_config(database))))


def test_sql02_missing_record_is_a_failure_and_an_unreadable_database_is_not(database: Path) -> None:
    present = ("/sqlite/records/A/count", 1)
    assert _decision(_config(database), present) == ("failure", ["refuted"])
    absent = _config(database.with_name("absent.sqlite"))
    assert _decision(absent, present) == ("abstained", ["unknown"])
    assert not Path(absent["database"]).exists()  # read-only: never created


def test_sql03_same_count_with_missing_duplicated_and_unexpected_records(database: Path) -> None:
    # the row count matches the source, and the content is still wrong
    _insert(database, ("r1", "A", 1, 1), ("r1", "A", 1, 1), ("r1", "X", 9, 1), ("r2", "B", 2, 1))
    config = _config(database, keys=["A", "B", "C"])
    assert _data(config) == {
        "row_count": 3,
        "unexpected_count": 1,
        "records": {"A": {"count": 2}, "B": {"count": 0}, "C": {"count": 0}},
    }
    assert _decision(config, ("/sqlite/row_count", 3), ("/sqlite/unexpected_count", 0))[0] == "failure"


def test_sql04_null_keys_count_as_unexpected(database: Path) -> None:
    _insert(database, ("r1", None, 1, 1))
    assert _data(_config(database))["unexpected_count"] == 1


def test_sql05_wrong_value_and_old_revision(database: Path) -> None:
    _insert(database, ("r1", "A", 10, 1), ("r1", "B", 10, 1))
    checks = (("/sqlite/records/A/fields/amount", 12), ("/sqlite/records/A/fields/rev", 2))
    assert _decision(_config(database), *checks) == ("failure", ["refuted", "refuted"])


def test_sql06_names_are_never_sql_or_literals(database: Path) -> None:
    before = hashlib.sha256(database.read_bytes()).hexdigest()
    hostile = 'orders"; DROP TABLE orders; --'
    for change in ({"table": hostile}, {"columns": ["nope"]}, {"key_column": "nope"}, {"where": {"nope": 1}}):
        result = run_collector(COLLECTOR, _config(database, **change))
        assert result.error is not None
        assert result.error.code == CollectorErrorCode.CONFIG_INVALID
    assert _data(_config(database, keys=["' OR 1=1 --"]))["records"]["' OR 1=1 --"] == {"count": 0}
    assert hashlib.sha256(database.read_bytes()).hexdigest() == before


def test_sql07_error_codes(database: Path, tmp_path: Path) -> None:
    not_a_database = tmp_path / "notes.txt"
    not_a_database.write_text("x" * 4096, encoding="utf-8")
    with sqlite3.connect(database) as db:
        db.execute("INSERT INTO orders VALUES ('r1', 'A', 1, 1, X'00')")
    db.close()
    for config, code in (
        (_config(not_a_database), CollectorErrorCode.UNAVAILABLE),
        (_config(tmp_path), CollectorErrorCode.UNAVAILABLE),
        (_config(database, columns=["raw"]), CollectorErrorCode.CONFIG_INVALID),
        (_config(database, keys=["1", 1]), CollectorErrorCode.CONFIG_INVALID),
        (_config(database, keys=[]), CollectorErrorCode.CONFIG_INVALID),
    ):
        result = run_collector(COLLECTOR, config)
        assert result.error is not None
        assert result.error.code == code


def test_sql08_cli_kind(database: Path, tmp_path: Path) -> None:
    config, out = tmp_path / "config.json", tmp_path / "out.json"
    config.write_text(json.dumps(_config(database)), encoding="utf-8")
    assert cli_main(["collect", "sqlite", "--config", str(config), "--out", str(out)]) == 0
    assert json.loads(out.read_text(encoding="utf-8"))["evidence"][0]["data"]["sqlite"]["row_count"] == 0


def test_sql09_unexpected_keys_are_listed_only_on_request(database: Path) -> None:
    # expected A and B, found A and C: the count matches, one is missing and one is extra
    _insert(database, ("r1", "A", 1, 1), ("r1", "C", 2, 1), ("r1", "C", 2, 1), ("r1", None, 0, 1))
    assert "unexpected_keys" not in _data(_config(database))
    listed = _data(_config(database, list_unexpected=True))
    assert listed["unexpected_keys"] == [None, "C"]
    assert listed["unexpected_count"] == 3
    capped = _config(database, keys=["A"], list_unexpected=True, limits={"max_list_items": 1})
    assert len(_data(capped)["unexpected_keys"]) == 1
