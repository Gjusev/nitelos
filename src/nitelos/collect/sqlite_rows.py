"""The SQLite read-back collector (kind ``sqlite``; stdlib only).

Reads the records a workflow should have written and states presence
explicitly, so that a missing record is a value a criterion can refute. An
absent pointer never refutes (doc 03): an incomplete snapshot does not prove
absence. This collector has read the whole filtered table, so it can say it.

The observation holds, under ``/sqlite``: ``row_count`` (rows matching
``where``), ``unexpected_count`` (matching rows whose key is not in ``keys``,
null keys included) and ``records/<key>`` with ``count`` and, only when exactly
one row has that key, ``fields``. With ``list_unexpected`` it also holds
``unexpected_keys``, the distinct extra keys up to ``limits.max_list_items``. That is
off by default because keys can be personal data. All counts and rows come from one read
transaction.

The database is opened read-only. Path, table, columns and keys are HOST
configuration; names are checked against the table before use and values are
bound parameters. A database that cannot be read is COLLECTOR_UNAVAILABLE,
which abstains and is never confused with an empty table. BLOB and non-finite
values are COLLECTOR_CONFIG_INVALID: leave that column out.
"""

from __future__ import annotations

import hashlib
import math
import sqlite3
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from pydantic import Field, model_validator

from nitelos.collect import (
    CollectionResult,
    CollectorCapabilities,
    CollectorConfig,
    CollectorError,
    CollectorErrorCode,
    ProvenanceRecord,
)
from nitelos.schemas import Evidence, canonical_json

__all__ = ["COLLECTOR", "SqliteCollector", "SqliteConfig"]

_PROGRESS_STEPS = 10_000


class SqliteConfig(CollectorConfig):
    """Kind config: one table, the keys that must be there, the columns to read."""

    database: str = Field(min_length=1, max_length=4096)
    table: str = Field(min_length=1, max_length=128)
    key_column: str = Field(min_length=1, max_length=128)
    keys: tuple[str | int, ...] = Field(min_length=1, max_length=100)
    columns: tuple[str, ...] = Field(default=(), max_length=32)
    where: dict[str, str | int] = Field(default_factory=dict, max_length=8)
    list_unexpected: bool = False

    @model_validator(mode="after")
    def _check_keys(self) -> SqliteConfig:
        if len({str(key) for key in self.keys}) != len(self.keys):
            raise ValueError("keys must be unique")
        if len(self.keys) > self.limits.max_list_items:
            raise ValueError("more keys than limits.max_list_items")
        return self


def _quote(name: str) -> str:
    return '"' + name.replace('"', '""') + '"'


def _read(db: sqlite3.Connection, cfg: SqliteConfig) -> dict[str, Any]:
    db.execute("BEGIN")  # one snapshot for every query below
    known = {row[0] for row in db.execute("SELECT name FROM pragma_table_info(?)", (cfg.table,))}
    # an unknown quoted name would be read as a string literal, not rejected
    if not {cfg.key_column, *cfg.columns, *cfg.where} <= known:
        raise CollectorError(CollectorErrorCode.CONFIG_INVALID)
    table, key = _quote(cfg.table), _quote(cfg.key_column)
    scope = "".join(f" AND {_quote(name)} = ?" for name in cfg.where)
    scope_values = tuple(cfg.where.values())
    # every interpolated name is quoted and was checked against the table
    count = f"SELECT COUNT(*) FROM {table} WHERE 1 = 1{scope}"  # noqa: S608
    records: dict[str, Any] = {}
    for wanted in cfg.keys:
        (found,) = db.execute(f"{count} AND {key} = ?", (*scope_values, wanted)).fetchone()
        record: dict[str, Any] = {"count": found}
        if found == 1 and cfg.columns:
            names = ", ".join(_quote(name) for name in cfg.columns)
            row = db.execute(
                f"SELECT {names} FROM {table} WHERE 1 = 1{scope} AND {key} = ?",  # noqa: S608
                (*scope_values, wanted),
            ).fetchone()
            if any(isinstance(v, bytes) or (isinstance(v, float) and not math.isfinite(v)) for v in row):
                raise CollectorError(CollectorErrorCode.CONFIG_INVALID)
            record["fields"] = dict(zip(cfg.columns, row, strict=True))
        records[str(wanted)] = record
    marks = ", ".join("?" for _ in cfg.keys)
    (total,) = db.execute(count, scope_values).fetchone()
    extra, extra_values = f" AND ({key} IS NULL OR {key} NOT IN ({marks}))", (*scope_values, *cfg.keys)
    (unexpected,) = db.execute(count + extra, extra_values).fetchone()
    data: dict[str, Any] = {"row_count": total, "unexpected_count": unexpected, "records": records}
    if cfg.list_unexpected:
        rows = db.execute(
            f"SELECT DISTINCT {key} FROM {table} WHERE 1 = 1{scope}{extra} ORDER BY 1 LIMIT ?",  # noqa: S608
            (*extra_values, cfg.limits.max_list_items),
        ).fetchall()
        keys = [row[0] for row in rows]
        if any(isinstance(k, bytes) or (isinstance(k, float) and not math.isfinite(k)) for k in keys):
            raise CollectorError(CollectorErrorCode.CONFIG_INVALID)
        data["unexpected_keys"] = keys
    return {"sqlite": data}


class SqliteCollector:
    """Read-only collector over one SQLite table."""

    id = "sqlite"
    version = "0.1.0"
    capabilities = CollectorCapabilities(evidence_kinds=("observation",))
    config_model = SqliteConfig

    def collect(self, config: CollectorConfig) -> CollectionResult:
        cfg = config if isinstance(config, SqliteConfig) else SqliteConfig.model_validate(config.model_dump())
        deadline = time.monotonic() + cfg.limits.timeout_s
        try:
            uri = Path(cfg.database).resolve().as_uri() + "?mode=ro"
            db = sqlite3.connect(uri, uri=True, timeout=cfg.limits.timeout_s, isolation_level=None)
        except (OSError, ValueError, sqlite3.Error):
            raise CollectorError(CollectorErrorCode.UNAVAILABLE) from None
        try:
            db.set_progress_handler(lambda: time.monotonic() > deadline, _PROGRESS_STEPS)
            data = _read(db, cfg)
        except sqlite3.Error:
            late = time.monotonic() > deadline
            raise CollectorError(
                CollectorErrorCode.TIMEOUT if late else CollectorErrorCode.UNAVAILABLE
            ) from None
        finally:
            db.close()
        raw = canonical_json(data).encode("utf-8")
        captured_at = datetime.now(UTC)
        item = Evidence.observation(
            id=cfg.evidence_id,
            sequence=cfg.sequence_start,
            captured_at=captured_at,
            checkpoint_id=cfg.checkpoint_id,
            source_id=self.id,
            subject=cfg.subject,
            phase="final",
            channel="external_api",
            data=data,
        )
        return CollectionResult(
            collector_id=self.id,
            collector_version=self.version,
            evidence=(item,),
            provenance=(
                ProvenanceRecord(
                    evidence_id=item.id,
                    collector_id=self.id,
                    collector_version=self.version,
                    source="SQLite table (read-only)",
                    invocation=f"SELECT {cfg.table}",
                    captured_at=captured_at,
                    subject=cfg.subject,
                    sha256=hashlib.sha256(raw).hexdigest(),
                    raw_bytes=len(raw),
                    normalized_bytes=len(raw),
                ),
            ),
        )


COLLECTOR = SqliteCollector()
