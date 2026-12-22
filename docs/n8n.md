# Check an n8n workflow

n8n marks an execution as `success` when no node failed. That says nothing about
whether the right records were written. This guide checks the records.

There is no nitelos node for n8n. nitelos runs outside n8n, reads the destination
after the workflow and compares it with what should be there. n8n turns off the
Execute Command node by default, and a check that lives outside the workflow also
keeps working when the workflow does not.

## The example

A workflow reads refund requests from Postgres, keeps the approved ones and writes
them to a `refunds` table. The status of R-1042 is `approved ` with a trailing space,
so the filter drops it. No node fails.

| | |
|---|---|
| n8n says | `success` |
| nitelos says | `failure`, R-1042 is missing |

The files are in [examples/n8n](../examples/n8n/): the two workflows, the tables and
the check.

## Set it up

1. **Create the tables** from [schema.sql](../examples/n8n/schema.sql) in a test
   database.
2. **Import both workflows** and choose your credentials in their nodes: one for
   Postgres, and one of type Header Auth with the name `X-Readback-Token` and a long
   random value.
   - [refund-job.json](../examples/n8n/refund-job.json) is the job.
   - [refund-readback.json](../examples/n8n/refund-readback.json) returns the approved
     ids from the source and the written ids from the destination. It changes nothing.
3. **Publish both**, so that their production URLs work.
4. **Run the job**, then the check:

```bash
pip install nitelos
export READBACK_TOKEN=...   # the value from step 2
curl -X POST -H "X-Readback-Token: $READBACK_TOKEN" https://n8n.example.com/webhook/refund-job
python check_refunds.py https://n8n.example.com/webhook/refund-readback
```

```text
failure
  R-1041: supported
  R-1042: refuted
  R-1043: supported
  nothing-unexpected: supported
```

The script is [check_refunds.py](../examples/n8n/check_refunds.py). Its exit code is 0
for `success`, 1 for `failure` and 2 when it could not check, so cron or a CI job can
raise the alarm.

## Do not fix it by running the job again

We tried. After correcting the status we ran the whole workflow once more. R-1042
arrived, and R-1041 and R-1043 were written a second time:

```text
failure
  R-1041: refuted
  R-1042: supported
  R-1043: refuted
  nothing-unexpected: supported
```

Repair the one record, or make the write safe to repeat, for example with a unique key
on `refunds.id`. See [Before you retry](errors-and-abstention.md#before-you-retry).

## Use it with your workflow

- **Take the expected list from the source,** never from the workflow's own output. A
  workflow that drops a record also drops it from its output.
- **Do not copy the workflow's filter** into the read-back. The example compares the
  trimmed status, which is why it sees the record the filter lost.
- **Other destinations work the same way.** Replace the Postgres node in the read-back
  with the node for your destination and return the same two lists. If the destination
  is a SQLite file, skip the read-back and use the
  [SQLite collector](collectors.md#the-sqlite-read-back-collector-kind-sqlite) directly.
- **Protect the read-back URL.** It returns record ids. Use HTTPS and the token, and
  give its database user read access only.

## What we tested

n8n 2.50.18 and Postgres 17 in Docker, with nitelos 0.4.0, on 2026-12-22:

| Situation | Answer |
|---|---|
| one refund missing, execution `success` | `failure` |
| job run twice, two refunds duplicated | `failure` |
| all three written once | `success` |
| an extra row nobody approved | `failure` |
| wrong token, database down or n8n down | `abstained`, exit code 2 |

## Limits

- The read-back runs in n8n, so it shares n8n's access and outages. For a check that
  does not depend on n8n, read the destination directly.
- The check reads one moment. A record that arrives later is missing until then.
- The SQLite collector takes at most 100 expected ids per check. The script fills a
  temporary SQLite table with the answer to reuse that collector.
- It compares ids only. Add the amounts to the read-back, to `columns` and to the
  criteria to compare values.
