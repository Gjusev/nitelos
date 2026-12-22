# Langfuse reporting (extra `langfuse`)

One categorical score per verification: `nitelos_outcome` = `success` /
`failure` / `abstained`, idempotent (the score id is the nitelos verification
id), carrying evidence references and a one-line reason in the comment — never
raw page content. Install: `pip install "nitelos[langfuse]"` (Python SDK v5;
`create_score` is unchanged from v4).

```python
from langfuse import get_client
from nitelos import Verifier, parse_request
from nitelos.integrations.langfuse import ensure_score_config, record_verdict

client = get_client()
config_id = ensure_score_config(client)  # creates nitelos_outcome once (never PATCHes)
result = Verifier().verify(parse_request(request_json))
if result.execution_status == "ok":
    record_verdict(result, trace_id=trace_id, client=client, config_id=config_id)
    # observation-level: record_verdict(result, trace_id, observation_id=span_id, ...)
```

Backfill existing traces (reads `nitelos.verify` spans via the public API,
re-verifies where evidence is available, abstains otherwise; idempotent unless
`--force`; `--dry-run` reports counts only):

```bash
export LANGFUSE_HOST=... LANGFUSE_PUBLIC_KEY=... LANGFUSE_SECRET_KEY=...
nitelos langfuse backfill --criterion .nitelos/criteria.yaml --since 2026-11-01 --dry-run
nitelos langfuse backfill --criterion .nitelos/criteria.yaml --since 2026-11-01
```

## Limitations

- The tests use fake clients and recorded API pages. The integration has not been
  verified against a live Langfuse project yet.
