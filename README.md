<h1 align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/brand/nitelos-wordmark-dark.svg"><img src="docs/assets/brand/nitelos-wordmark-light.svg" alt="Nitelos" width="340"></picture></h1>

<p align="center"><strong>Verify the outcome, not the attempt.</strong></p>

<p align="center">
  <a href="https://pypi.org/project/nitelos/"><img src="https://img.shields.io/pypi/v/nitelos.svg" alt="PyPI version"></a>
  <img src="https://img.shields.io/pypi/pyversions/nitelos.svg" alt="Supported Python versions">
  <img src="https://img.shields.io/pypi/l/nitelos.svg" alt="License">
  <a href="https://github.com/Gjusev/nitelos/actions/workflows/ci.yml"><img src="https://github.com/Gjusev/nitelos/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

**nitelos checks whether an AI agent really did what it says it did.** It is a
small Python SDK: you describe what "done" means, hand it the evidence the agent
left behind, and it answers `success`, `failure` or `abstained`.

<p align="center">
  <a href="https://huggingface.co/datasets/Gjusev/nitelos-launch/resolve/main/nitelos-explainer-28s.mp4"><img src="docs/assets/nitelos-film-preview.gif" width="800" alt="The nitelos film. The agent says registration succeeded. It can run on any model, and nitelos never calls the model. nitelos reads the evidence the run left behind, checks it against the criterion you wrote, and decides failure, refuted by evidence obs-form at /validation_error. The agent's claim is struck through. Synthetic example, real output."></a>
  <br><sub><a href="https://huggingface.co/datasets/Gjusev/nitelos-launch/resolve/main/nitelos-explainer-28s.mp4">▶ Watch the 28-second film with sound</a></sub>
</p>

## How it works

1. **Your agent runs a task**, on whatever model or framework you use, and
   reports a result, for example `registration succeeded`. nitelos never calls
   that model and treats the report as context, never as proof.
2. **You write down what "done" means** as criteria: "no validation error remains
   on the form", expressed as `/validation_error equals false`.
3. **Your runner hands over the evidence** it captured: the final page state,
   screenshots, what each tool returned, records read from external systems.
4. **nitelos compares criteria and evidence** and answers `success`, `failure` or
   `abstained`, with the evidence behind every decided criterion.

nitelos only judges. It never clicks, fetches or retries for the agent; the
runner that collects the evidence stays yours (an agent harness, a test suite, a
CI job).

## Example: the summary says success, the form says otherwise

The agent above reports `registration succeeded`, but the form it left behind
still shows a validation error. Trust the summary and that failure lands in your
metrics as a success. This is the real output of
[`examples/demo_incomplete_form.py`](examples/demo_incomplete_form.py):

```text
execution_status: ok
decision:         failure
criterion no-errors: refuted (basis: deterministic)
  evidence obs-form at /validation_error (assertion_checked)
reason_codes:     ['CRITERION_REFUTED']
```

The check itself ran fine (`execution_status: ok`). The outcome failed
(`decision: failure`), and the result names the exact piece of evidence that
refuted it.

## Install

```bash
pip install nitelos
```

Python 3.12 or 3.13. The core installs two dependencies (pydantic and pillow) and
runs offline. Optional extras: `nitelos[eval]` adds the evaluation runner's
statistics, and `nitelos[local]` adds the experimental local visual backend
(CPU, validated on Linux). Working from a checkout: `uv sync`. Details in
[docs/installation.md](docs/installation.md).

Status: alpha (v0.3.1). Requests carry `schema_version: "1"`; expect the Python
API to change before 1.0. v0.1 code keeps working on the v0.2 and v0.3 lines: the
public request/result contract is unchanged (see the migration notes in
[CHANGELOG.md](CHANGELOG.md)).

## Integrations (v0.2 and v0.3)

Verify outcomes where your agents already run. Every integration follows the
same rule: the truth comes from host-collected evidence, never from the
agent's claim. The tests are offline and run against recorded fixtures. For
the Codex and OpenCode hook adapters and for Langfuse reporting, verification
against a live release is still pending (see [NOTES.md](NOTES.md)).

| Integration | What it does | Guide |
|---|---|---|
| Claude Code plugin | Stop hook that blocks a stop when verification fails; `/nitelos:init`, `/nitelos:check` | [docs/claude-code.md](docs/claude-code.md) |
| Collectors: git, junit, github, http, sqlite, Playwright | Read-only evidence collection with caps, redaction and provenance | [docs/collectors.md](docs/collectors.md) |
| MCP server | `verify_outcome`, host-pinned `collect`, read-only `describe_criteria` over stdio | [docs/mcp.md](docs/mcp.md) |
| Inspect AI scorer | Verification as a `C`/`I`/`A` score with abstention-aware accuracy | [docs/inspect.md](docs/inspect.md) |
| DeepEval metric | Deterministic 1/0 `NitelosOutcomeMetric` | [docs/deepeval.md](docs/deepeval.md) |
| LangGraph node | `verify_outcome_node` with routing on the decision | [docs/langgraph.md](docs/langgraph.md) |
| OpenTelemetry | One span per verification with allowlisted attributes | [docs/opentelemetry.md](docs/opentelemetry.md) |
| Langfuse reporting (v0.3) | Categorical `nitelos_outcome` score per verdict, plus trace backfill from the public API | README section below |
| Hook adapters: Codex, OpenCode (v0.3) | The verify pipeline behind Codex Stop hooks; observe-only reporting on OpenCode | README section below |
| Pre-action gate (experimental) | Act/ask decision math from host-supplied confidence signals | [docs/gate.md](docs/gate.md) |

## Langfuse reporting (`nitelos[langfuse]`)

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
# -> success: 41 / failure: 7 / abstained: 2 / skipped: 50 / total: 100
```

Tests are fully offline (fake clients, canned API pages). The single opt-in
live test (`tests/test_langfuse_integration.py::test_lf_live_record_verdict_roundtrip`,
marker `langfuse_live`) talks **only to the Langfuse API** and is skipped unless
`NITELOS_RUN_LANGFUSE_LIVE=1`. Owner rule for any live run: an LLM call must go
through the Z.ai Coding Plan endpoint (`https://api.z.ai/api/coding/paas/v4`,
model `glm-5.3-flash`, key env `NITELOS_ZAI_KEY`) — and any billing/endpoint
error **stops and reports**; the code never falls back to another provider.

## Coding-agent hooks (`nitelos[hooks]`)

The Claude Code plugin ships separately (`claude-code` extra, docs/claude-code.md).
v0.3 adds adapters for Codex and OpenCode plus an installer:

- **Codex** (`nitelos.integrations.hooks.codex`): same Stop-hook pipeline; a
  block makes Codex **continue** with the reason as the next prompt (never a
  turn rejection). Abstention logs to stderr and never blocks; the loop guard
  respects `stop_hook_active`. The installer prints the mandatory `/hooks`
  trust step.
- **OpenCode** (`nitelos.integrations.hooks.opencode`): **observe-and-report
  only** — OpenCode has no completion-blocking hook. The generated plugin
  reports on the `session.idle` event; an optional `tool.execute.before` guard
  (env `NITELOS_OPENCODE_TOOL_GUARD`) can block individual tool calls, the only
  blocking OpenCode supports.
- **Installer**: never overwrites an existing config without `--force`.

```bash
nitelos hooks install --harness codex                # print the .codex/hooks.json snippet
nitelos hooks install --harness claude-code --target .claude/settings.json
nitelos hooks install --harness opencode --target .opencode/plugins/nitelos-observe.ts
nitelos hooks install --harness codex --target .codex/hooks.json --force  # replace
```

A working demo (an agent claiming "tests pass" while they fail, and the Stop
hook blocking it) lives in
[examples/claude_code_stop_hook/](examples/claude_code_stop_hook/).

## Quickstart

A complete, runnable check. The criterion expects no validation error, and the
observation agrees:

```python
import hashlib, json
from nitelos import Verifier, canonical_json, parse_request

observation = {
    "id": "obs-form",
    "kind": "observation",
    "sequence": 0,
    "captured_at": "2026-10-20T10:00:00Z",
    "checkpoint_id": "cp-final",
    "source_id": "my-agent-runner",
    "subject": {"form": "registration-1"},
    "phase": "final",
    "channel": "dom",
    "data": {"validation_error": False, "email_filled": True},
}
observation["sha256"] = hashlib.sha256(canonical_json(observation["data"]).encode("utf-8")).hexdigest()

request = parse_request(
    json.dumps(
        {
            "schema_version": "1",
            "request_id": "quickstart-1",
            "objective": "Complete the registration form",
            "checkpoint_id": "cp-final",
            "as_of": "2026-10-20T10:01:00Z",
            "criteria": [
                {
                    "id": "no-errors",
                    "description": "No validation error remains on the form",
                    "kind": "assertion",
                    "scope": "observed_state",
                    "evidence_ids": ["obs-form"],
                    "subject": {"form": "registration-1"},
                    "pointer": "/validation_error",
                    "operator": "equals",
                    "expected": False,
                }
            ],
            "evidence": [observation],
        }
    )
)

result = Verifier().verify(request)
print(result.decision)
```

```text
success
```

`parse_request` validates the JSON into a schema-1 `VerificationRequest`; the
`sha256` binds the evidence to its exact content. A plain `Verifier()` uses the
strict `VerificationPolicy`, which disallows model inference. Screenshots arrive
through `Evidence.screenshot(...)` plus their raw bytes in an `ArtifactStore`.
The same script lives in [examples/quickstart.py](examples/quickstart.py), with a
walkthrough in [docs/quickstart.md](docs/quickstart.md).

## Reading a result

| `decision` | When | Example |
|---|---|---|
| `success` | every criterion is supported by eligible evidence | [`examples/quickstart.py`](examples/quickstart.py) |
| `failure` | at least one criterion is refuted | [`examples/demo_incomplete_form.py`](examples/demo_incomplete_form.py) |
| `abstained` | nothing is refuted, but at least one criterion cannot be decided: evidence missing, pending, untrusted or contradictory | [`examples/demo_external_pending.py`](examples/demo_external_pending.py) |

`execution_status` is a separate question: did the verification itself run?
`ok` means it did and `decision` holds the answer. `input_error` (a malformed
request) and `backend_error` (a backend that failed) mean it did not, and then
`decision` is `None`. A failed outcome and a failed check are never the same
thing. Every reason code is listed in
[docs/errors-and-abstention.md](docs/errors-and-abstention.md).

The abstention case matters as much as the failure. In
`demo_external_pending.py` the upload tool reports `completed`, but the
criterion needs the file to exist in an external system and no external record
was supplied. nitelos answers `abstained` with `MISSING_EVIDENCE` instead of
guessing.

## What is deterministic, and what is experimental

- **Deterministic and offline:** assertions (an RFC 6901 JSON pointer with
  `equals`, `in` or `exists` over a normalized observation), evidence
  eligibility (subject, checkpoint, freshness, phase), trust bindings, decision
  aggregation and every error code. Same input, same answer.
- **External criteria** require a `TrustBinding` built by the host. Imported
  JSON cannot authorize its own external claims.
- **Visual criteria (experimental, off by default):** an optional local image
  model (SmolVLM2-2.2B-Instruct) decides them only when you opt in through the
  policy. Every such result is labeled `model_inferred` and carries the
  `VISUAL_GROUNDING_UNVERIFIED` limitation. See [docs/backends.md](docs/backends.md).

## Evaluation status

v0.1 was measured on a synthetic benchmark of 120 authored cases, split into a
development half and a held-out test half. On the deterministic path this is
policy conformance, not accuracy: the expected decision is derived from
each case's state by the policy's own specified rules, so the benchmark
checks the implementation against its own specification on authored fixtures. It matched on 120 of 120 cases
(60 per half). The experimental visual backend is a different story. Per half it conformed
on 41 of 60 cases and answered decisively on 42 of 60. Of the 38 decisive
answers on cases with a known outcome, 12 were wrong, every one of them an
over-claim of `success` (false-rejection rate 0.0). Separately, it answered
`success` on 7 of the 18 cases whose evidence was insufficient or
contradictory.
Every figure, with its denominator, is in
[reports/v0.1/SUMMARY.md](reports/v0.1/SUMMARY.md).

Final-test labels were audited by two independent AI reviewers plus
adjudication; no human annotation audit was performed. The benchmark is
synthetic, so these results make no claim about real-world performance.

## Documentation

| I want to | Read |
|---|---|
| install the core or an extra | [docs/installation.md](docs/installation.md) |
| run a first check | [docs/quickstart.md](docs/quickstart.md) |
| write good success criteria | [docs/success-criteria.md](docs/success-criteria.md) |
| collect and supply evidence | [docs/traces.md](docs/traces.md), [docs/recipes/caller-collection.md](docs/recipes/caller-collection.md), [docs/evidence-limits.md](docs/evidence-limits.md) |
| understand errors and abstention | [docs/errors-and-abstention.md](docs/errors-and-abstention.md) |
| use the async API, close and cancel safely | [docs/lifecycle.md](docs/lifecycle.md) |
| use or write a visual backend | [docs/backends.md](docs/backends.md), [docs/custom-adapters.md](docs/custom-adapters.md) |
| evaluate and read benchmark results | [docs/evaluation.md](docs/evaluation.md), [reports/v0.1/SUMMARY.md](reports/v0.1/SUMMARY.md) |
| review security, privacy and cost | [docs/security-privacy.md](docs/security-privacy.md), [docs/performance.md](docs/performance.md) |

The full index, including the historical design baseline, is
[docs/README.md](docs/README.md). Brand assets and the sources of the launch
films (HTML compositions; renders are built locally) live in
[videos/nitelos-launch](videos/nitelos-launch/).

Release history: [CHANGELOG.md](CHANGELOG.md).

[Contributing](CONTRIBUTING.md) · [Security policy](SECURITY.md) · [Apache-2.0](LICENSE)

<!-- mcp-name: io.github.Gjusev/nitelos -->
