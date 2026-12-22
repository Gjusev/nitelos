# Check an n8n workflow

n8n marks an execution as `success` when no node failed. That says nothing about
whether the right records were written. This guide checks the records.

There is no nitelos node for n8n. nitelos runs outside n8n, reads the destination
after the workflow and compares it with what should be there. n8n turns off the
Execute Command node by default, and a check that lives outside the workflow also
keeps working when the workflow does not.

For a single workflow, a query of your own may be enough. See
[Do you need this?](https://github.com/Gjusev/nitelos/blob/integration/v0.1/README.md#do-you-need-this)

## The example

A workflow reads refund requests from Postgres, keeps the approved ones and writes
them to a `refunds` table. The status of R-1042 is `approved ` with a trailing space,
so the filter drops it. No node fails:

![The execution in n8n. Every node is green and the run succeeded. Three items leave Read requests and two leave Only approved.](assets/n8n-job-success.png)

Three items go into the filter and two come out. n8n cannot know that this is wrong.

| | |
|---|---|
| n8n says | `success` |
| nitelos says | `failure`, R-1042 is missing |

How the parts connect:

```mermaid
flowchart LR
    S[(Source: approved refunds)] --> J[n8n: Refund job]
    J --> D[(Destination: refunds)]
    S --> R[n8n: Refund read-back]
    D --> R
    R --> N[check_refunds.py with nitelos]
    N -- verdict --> V[n8n: Refund verdict]
    V --> P[A person, only when needed]
```

The files are in [examples/n8n](../examples/n8n/): three workflows, the tables and the
check.

## Set it up

1. **Create the tables** from [schema.sql](../examples/n8n/schema.sql) in a test
   database.
2. **Import the workflows:** open a new workflow, then **⋯ → Import** and the file. n8n
   may ask whether the file comes from an AI tool; choose **Skip**.
3. **Add the credentials** in the nodes marked in red: one for Postgres, and one of type
   Header Auth with the name `X-Readback-Token` and a long random value.
   - [refund-job.json](../examples/n8n/refund-job.json) is the job.
   - [refund-readback.json](../examples/n8n/refund-readback.json) returns the approved
     ids from the source and the written ids from the destination. It changes nothing.
   - [refund-verdict.json](../examples/n8n/refund-verdict.json) receives the answer. It is
     optional, see [Send the verdict back](#send-the-verdict-back-to-n8n).
4. **Publish them**, so that their production URLs work.
5. **Run the job**, then the check:

```bash
pip install nitelos
export READBACK_TOKEN=...   # the value from step 3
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
raise the alarm. For example, ten minutes after a job that runs at 6:00:

```text
READBACK_TOKEN=...
10 6 * * * python /opt/check_refunds.py https://n8n.example.com/webhook/refund-readback || /opt/alert.sh
```

## Send the verdict back to n8n

Give the check a second URL and n8n can tell a person:

```bash
python check_refunds.py https://n8n.example.com/webhook/refund-readback \
    https://n8n.example.com/webhook/refund-verdict
```

![The Refund verdict workflow after a failure. It takes the false branch, writes the message and reaches Tell a person.](assets/n8n-verdict.png)

- `success` ends in **All good**.
- `failure` writes `Refund check failed: R-1042`.
- `abstained` writes `Refund check could not decide. Look before you rerun anything.`

**Tell a person (replace me)** does nothing on purpose. Put your Slack, email or ticket
node there and use `{{ $json.text }}` as the message. Do not connect it to the job, or a
late record gets paid twice.

If n8n is down, this message cannot arrive. The exit code still reports the problem, so
keep an alarm outside n8n as well.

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
- **For another destination,** replace the Postgres node in the read-back with the node
  for yours and return the same two lists, `approved` and `written`. We tested Postgres
  and MySQL. Others, such as Google Sheets, are untested. If the destination
  is a SQLite file, skip the read-back and use the
  [SQLite collector](collectors.md#the-sqlite-read-back-collector-kind-sqlite) directly.
- **Protect the read-back URL.** It returns record ids. Use HTTPS and the token, and
  give its database user read access only.

## What we tested

n8n 2.50.18 in Docker with nitelos 0.5.0 from PyPI, on 2026-12-22. We imported and
published the workflows in the n8n editor and used Postgres 17:

| Situation | Answer |
|---|---|
| one refund missing, n8n execution `success` | `failure` |
| job run twice, two refunds duplicated, n8n execution `success` again | `failure` |
| all three written once | `success` |
| an extra row nobody approved | `failure` |
| wrong token, database down or n8n down (with 0.4.0) | `abstained`, exit code 2 |
| HTTPS with a certificate the system does not trust | `abstained` |
| HTTPS with a trusted certificate | the normal answer |
| the check in cron on Linux | exit code 1 raised the alarm |
| MySQL 8.4 instead of Postgres, one refund missing | `failure` |
| verdict sent to n8n: `success`, `failure`, `abstained` | the right branch and message each time |
| the verdict URL does not exist | the verdict and exit code stay the same |

Not tested: n8n Cloud, destinations other than Postgres and MySQL, and a real Slack or
email node after the verdict.

## Limits

- The read-back runs in n8n, so it shares n8n's access and outages. For a check that
  does not depend on n8n, read the destination directly.
- The check reads one moment. A record that arrives later is missing until then.
- The SQLite collector takes at most 100 expected ids per check. The script fills a
  temporary SQLite table with the answer to reuse that collector.
- It compares ids only. Add the amounts to the read-back, to `columns` and to the
  criteria to compare values.
