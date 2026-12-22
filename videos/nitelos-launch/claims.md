# Claims map

Every factual statement in the films and the README visuals, with its source.
Editorial lines (questions, instructions to the viewer) are marked as such.

| Claim on screen | Type | Source |
|---|---|---|
| `registration succeeded` (agent summary) | fixture text | `examples/demo_incomplete_form.py`, `metadata.agent_summary` |
| `context only, never proof` | fixture text | same file, inline comment on `agent_summary` |
| `validation_error true`, `email_filled false` | fixture data | same file, observation `obs-form.data` |
| "No validation error remains on the form", `/validation_error equals false` | fixture data | same file, criterion `no-errors` |
| `decision: failure`, `criterion no-errors: refuted (basis: deterministic)`, `evidence obs-form at /validation_error (assertion_checked)`, `execution_status: ok` | executed output | `evidence/demo_incomplete_form.stdout.txt` (exit 0) |
| "The check ran fine. The outcome failed." | paraphrase of output | `execution_status: ok` + `decision: failure` in the same stdout |
| `upload-file`, `reported_status completed`, "The exported report is stored in the external system" | fixture data | `examples/demo_external_pending.py` |
| `decision: abstained`, `INSUFFICIENT_EVIDENCE`, `MISSING_EVIDENCE` | executed output | `evidence/demo_external_pending.stdout.txt` (exit 0) |
| `evidence_ids:` (empty) on the `stored` criterion | fixture data | `examples/demo_external_pending.py` (`evidence_ids: []`) |
| `decision: success`, `criterion no-errors: supported` (demo film, success card) | executed output | `evidence/quickstart.stdout.txt` (exit 0) |
| Explainer: "It can run on any model.", "nitelos never calls the model." | product boundary | `docs/planning/00-executive-summary.md` ("a model-agnostic Python library"); nitelos takes JSON evidence and never invokes the agent's model (README, `docs/recipes/caller-collection.md`) |
| Explainer: model names Claude, GPT, Gemini, Llama, Mistral, Qwen, DeepSeek, "your own model" | illustration, not an integration claim | text only, no logos; on-screen footnote "model names are examples · nitelos ships no integration with them". v0.1 ships no hosted adapters (`00-executive-summary.md`, deferred list) |
| Explainer evidence kinds: page state, screenshot (PNG + sha256 digest), tool results, external record + TrustBinding | SDK capability | `Channel` enum and `_OBSERVED_CHANNELS` / `_EXTERNAL_CHANNELS` in `src/nitelos/policy.py`; screenshot digests in `docs/quickstart.md`; `upload-file: completed` is fixture data from `examples/demo_external_pending.py` |
| Explainer: "deterministic checks · offline", "never clicks, fetches or retries" | SDK behaviour | README "What is deterministic"; `docs/traces.md`, `docs/recipes/caller-collection.md` |
| Explainer: "Built for agent developers / evaluation engineers / computer-use research / reliability teams" | intended audience | `docs/planning/00-executive-summary.md` ("agent developers, computer-use researchers, evaluation engineers, and reliability teams") |
| Workflow film: "No validation error remains on the form", `validation_error true`, `failure`, "refuted by evidence obs-form at /validation_error" | fixture data + executed output | `examples/demo_incomplete_form.py`; `evidence/demo_incomplete_form.stdout.txt` (`evidence obs-form at /validation_error (assertion_checked)`) |
| Workflow film: "Your agent says the task is done.", "Write down what done means.", "Hand over the evidence it left behind.", "nitelos compares the two.", "The answer, with the evidence that decided it." | editorial (steps of the API flow) | README "How it works" |
| Loop: `validation_error true` → `refuted` / `failure`, `false` → `supported` / `success`, `email_filled true` | executed output | `false`: `evidence/quickstart.stdout.txt`; `true`: the same script with that one value flipped, `evidence/quickstart_flipped.stdout.txt` (exit 0) |
| State cards: `reason_codes` lines and the example file named under each | executed output | the three `evidence/*.stdout.txt` files above |
| Social card: "A Python SDK that checks what an AI agent claims against the evidence it left." | product description | README opening paragraph |
| success = every criterion supported; failure = a criterion refuted; abstained = not enough evidence to decide | SDK semantics | strict conjunction in `src/nitelos/policy.py`; `docs/success-criteria.md`, `docs/errors-and-abstention.md` |
| "Judged only on the evidence you supply." | product boundary | README ("It never acts on the agent's behalf: no clicks, no network fetches, no retries") |
| Refund film: R-1041, R-1042, R-1043, rows 1 / 0 / 1, "expected 1, found 0", `failure`, `success`, `abstained` | fixture data + executed output | `examples/sqlite_missing_refund.py`; `evidence/sqlite_missing_refund.stdout.txt` (nitelos 0.4.0, 2026-12-22) |
| Warehouse film: `R-1042: expected 1, found 0` / `failure`, then `expected 1, found 1` / `success` | fixture data + executed output | same example and stdout: the "one missing" and "all there" cases |
| Story film: "Where is my refund?", customer complaints 1 and 0 | illustration | one invented case told twice; no claim about real complaint numbers |
| Connection film: nitelos reads the destination and your list, never the job's own report; "go on", "send again", "ask a person" | product boundary and examples | README "How it works"; the three reactions are examples of what the caller's code can do |
| Warehouse and story films: the belt stops, "You send it again" | illustration | nitelos gives the verdict; stopping and resending is done by the caller's code |
| Refund film: "refund job: success" | fixture text | the job's own report in the same example; not a nitelos decision |
| `pip install nitelos` | distribution | PyPI `nitelos 0.1.0`, published 2026-10-16 via trusted publishing |
| "Verify the outcome, not the attempt." | brand tagline | README, `pyproject.toml` description |
| "Does the evidence agree?", "Write down what done means.", "Check it against the evidence." | editorial | n/a |

Not claimed anywhere: accuracy, speed, latency, customers, integrations,
benchmark results. The examples are synthetic fixtures; their timestamps are
fixture data, and the films carry the label `synthetic example · real output`.
