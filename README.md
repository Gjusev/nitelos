<h1 align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Gjusev/nitelos/integration/v0.1/docs/assets/brand/nitelos-wordmark-dark.svg"><img src="https://raw.githubusercontent.com/Gjusev/nitelos/integration/v0.1/docs/assets/brand/nitelos-wordmark-light.svg" alt="Nitelos" width="340"></picture></h1>

<p align="center"><strong>Verify the outcome, not the attempt.</strong></p>

<p align="center">
  <a href="https://pypi.org/project/nitelos/"><img src="https://img.shields.io/pypi/v/nitelos.svg" alt="PyPI version"></a>
  <img src="https://img.shields.io/pypi/pyversions/nitelos.svg" alt="Supported Python versions">
  <img src="https://img.shields.io/pypi/l/nitelos.svg" alt="License">
  <a href="https://github.com/Gjusev/nitelos/actions/workflows/ci.yml"><img src="https://github.com/Gjusev/nitelos/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

**The job says success. Did the refund arrive?** nitelos is a small Python library
that checks the result of an automation or AI agent, not its status message. You
say what must be true, it reads the evidence, and it answers `success`, `failure`
or `abstained`.

<p align="center">
  <img src="https://raw.githubusercontent.com/Gjusev/nitelos/integration/v0.1/docs/assets/nitelos-story.webp" width="800" alt="A refund job on a conveyor. The sign says success, 3 of 3 refunds sent, but the tray for R-1042 is empty and nobody notices. Later a customer asks: where is my refund? Customer complaints: 1. The film rewinds. This time nitelos checks the trays: failure, R-1042 expected 1, found 0. You check why, then resend it, and the check says success. Customer complaints: 0.">
</p>

- **It can say "I cannot tell".** Missing or unreadable evidence gives `abstained`,
  never a guessed success.
- **Every verdict names its evidence**, so you can see which record or value
  decided it.
- **No model calls.** The core runs offline, and the same input gives the same
  answer.

## Try it

```bash
pip install nitelos
```

Python 3.12 or 3.13. Save this as `refunds.py` and run it:

```python
import json, sqlite3
from datetime import UTC, datetime
from nitelos import Verifier, parse_request
from nitelos.collect import host_trust_bindings, run_collector
from nitelos.collect.sqlite_rows import COLLECTOR

# The job reported success, but only two of three refunds were written.
db = sqlite3.connect("refunds.sqlite")
db.executescript("""
    DROP TABLE IF EXISTS refunds;
    CREATE TABLE refunds (id TEXT);
    INSERT INTO refunds VALUES ('R-1041'), ('R-1043');
""")
db.close()

approved = ["R-1041", "R-1042", "R-1043"]  # from your source, not from the job

# 1. Read what is really there.
evidence = run_collector(
    COLLECTOR,
    {
        "evidence_id": "table",
        "checkpoint_id": "after-job",
        "subject": {"job": "refunds"},
        "database": "refunds.sqlite",
        "table": "refunds",
        "key_column": "id",
        "keys": approved,
    },
)

# 2. Say what must be true, and check it.
request = parse_request(
    json.dumps(
        {
            "schema_version": "1",
            "request_id": "refund-job",
            "checkpoint_id": "after-job",
            "objective": "Every approved refund was written once",
            "as_of": datetime.now(UTC).isoformat().replace("+00:00", "Z"),
            "criteria": [
                {
                    "id": refund,
                    "description": f"{refund} exists once",
                    "kind": "assertion",
                    "scope": "external",
                    "evidence_ids": ["table"],
                    "subject": {"job": "refunds"},
                    "pointer": f"/sqlite/records/{refund}/count",
                    "operator": "equals",
                    "expected": 1,
                }
                for refund in approved
            ],
            "evidence": [item.model_dump(mode="json", exclude_none=True) for item in evidence.evidence],
        }
    )
)
result = Verifier(trust_bindings=host_trust_bindings(evidence)).verify(request)

print(result.decision)
for check in result.criteria:
    print(check.criterion_id, check.state)
```

```text
failure
R-1041 supported
R-1042 refuted
R-1043 supported
```

Add `R-1042` to the `INSERT` and it prints `success`. The example
with all three answers, including a database that cannot be read, is [examples/sqlite_missing_refund.py](https://github.com/Gjusev/nitelos/blob/integration/v0.1/examples/sqlite_missing_refund.py).

## How it works

<p align="center">
  <img src="https://raw.githubusercontent.com/Gjusev/nitelos/integration/v0.1/docs/assets/nitelos-connect.webp" width="800" alt="Your job writes its results to a database, an API or files. You write a list of what must be there. nitelos reads the results, compares them with your list and tells your code: success, failure or abstained. Your code decides what happens next. The job itself is not connected to nitelos.">
</p>

1. **You write down what "done" means** as criteria, such as "refund R-1042 exists
   once". Take them from your source or your specification, never from the agent.
2. **Your code collects the evidence** after the run: a database read, a test
   report, a page state, an API response. A collector can do it for you.
3. **nitelos compares the two** and returns the decision with the evidence behind
   each criterion.

What the agent says about itself is context, never proof. nitelos only judges: it
does not click, retry or repair, and your code decides what happens next.

| `decision` | Meaning |
|---|---|
| `success` | every criterion is supported by the evidence |
| `failure` | at least one criterion is refuted |
| `abstained` | nothing is refuted, but something could not be decided: evidence is missing, old, untrusted or contradictory |

`execution_status` answers a different question: did the check itself run? If it
is not `ok`, `decision` is `None`, so a broken check never looks like a failed
outcome. All codes are in
[docs/errors-and-abstention.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/errors-and-abstention.md).

## Example: an n8n workflow that lost a refund

<p align="center">
  <img src="https://raw.githubusercontent.com/Gjusev/nitelos/integration/v0.1/docs/assets/n8n-job-success.png" width="800" alt="An execution in n8n that succeeded. Every node is green. Three items go into the filter Only approved and two come out.">
</p>

Three refunds go in, two come out, and n8n reports success. One status had a trailing
space, so the filter dropped it. nitelos reads the table afterwards and answers
`failure: R-1042`. The [n8n guide](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/n8n.md) has the workflows to import and
sends the verdict back to n8n, so it can tell a person.

## Do you need this?

**For one workflow, probably not.** A few lines of your own find a missing record:

```python
missing = set(approved) - set(written)
```

nitelos does not see anything your code could not see. You still decide what must be
there and how to read it. It starts to pay off when:

- **"I could not check" must never look like "all good".** A failed read gives
  `abstained`, not an empty list that passes.
- **Someone will ask for proof.** Each verdict keeps what was expected, what was read
  and when, with a digest that shows later changes.
- **You have many checks.** They share one format and the same three answers, and old
  evidence is rejected instead of reused.
- **An AI agent says it is done.** The Claude Code plugin and the MCP server already
  connect the check to the agent.

It has a cost: one more dependency, still in alpha, and more code than the line above.

## Use it where you work

| You have | Use | Guide |
|---|---|---|
| Records in SQLite, a JSON API, a GitHub pull request, JUnit reports or a git repository | Collectors | [docs/collectors.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/collectors.md) |
| An n8n workflow | A check that runs outside n8n and reads the destination (no n8n node) | [docs/n8n.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/n8n.md) |
| Claude Code | A plugin that stops Claude from finishing while your tests fail | [docs/claude-code.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/claude-code.md) |
| Codex or OpenCode | Hook adapters (tested offline, not yet against live releases) | [docs/hooks.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/hooks.md) |
| An MCP client | `uvx --with mcp==2.3.0 nitelos mcp` | [docs/mcp.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/mcp.md) |
| Playwright | Page state and a screenshot as evidence | [docs/collectors.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/collectors.md) |
| LangGraph | A graph node that routes on the decision | [docs/langgraph.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/langgraph.md) |
| Inspect AI or DeepEval | A scorer or a metric | [docs/inspect.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/inspect.md), [docs/deepeval.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/deepeval.md) |
| OpenTelemetry or Langfuse | A span or a score per verdict (Langfuse not yet tested live) | [docs/opentelemetry.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/opentelemetry.md), [docs/langfuse.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/langfuse.md) |

Anything else that produces JSON works too: see
[docs/quickstart.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/quickstart.md).

## What it does not do

- It checks the criteria you wrote and nothing more. A `success` is only as good
  as they are.
- **`failure` does not mean "send it again".** It means the record was not there when
  nitelos looked. It may still arrive, and sending a refund twice pays it twice. Check
  the source or use an idempotency key before you retry.
- A matching record does not prove which run wrote it.
- A digest shows that evidence did not change after capture. It does not show that
  the capture was honest. See [docs/evidence-limits.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/evidence-limits.md).
- Judging screenshots with a local model is experimental and off by default. In our
  benchmark it claimed success too often, so do not rely on it.

**Status: alpha (v0.5.0).** The Python API may change before 1.0. The request and
result format (`schema_version: "1"`) has not changed since v0.1.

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
[reports/v0.1/SUMMARY.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/reports/v0.1/SUMMARY.md).

Final-test labels were audited by two independent AI reviewers plus
adjudication; no human annotation audit was performed. The benchmark is
synthetic, so these results make no claim about real-world performance.

## Documentation

| I want to | Read |
|---|---|
| install an extra or work from source | [docs/installation.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/installation.md) |
| check any JSON evidence, step by step | [docs/quickstart.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/quickstart.md) |
| write good criteria | [docs/success-criteria.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/success-criteria.md) |
| collect evidence from my own runner | [docs/recipes/caller-collection.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/recipes/caller-collection.md) |
| compare it with other tools | [docs/comparison.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/comparison.md) |
| review security and privacy | [docs/security-privacy.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/security-privacy.md) |
| see everything | [docs/README.md](https://github.com/Gjusev/nitelos/blob/integration/v0.1/docs/README.md) |

[Changelog](https://github.com/Gjusev/nitelos/blob/integration/v0.1/CHANGELOG.md) · [Contributing](https://github.com/Gjusev/nitelos/blob/integration/v0.1/CONTRIBUTING.md) · [Security policy](https://github.com/Gjusev/nitelos/blob/integration/v0.1/SECURITY.md) · [Apache-2.0](https://github.com/Gjusev/nitelos/blob/integration/v0.1/LICENSE)

Found a run that said success and wasn't? [Open an issue](https://github.com/Gjusev/nitelos/issues/new/choose)
with a synthetic version of it.

<!-- mcp-name: io.github.Gjusev/nitelos -->
