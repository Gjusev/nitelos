# Nitelos for Claude Code

When Claude says it is done, this plugin checks the result against evidence it
collects itself. If your tests must pass and the JUnit report shows a failure,
the stop is blocked and Claude is told which test failed. When the evidence is
missing or older than the current turn, the plugin says it cannot tell instead
of reporting success. No model is called.

## Set up

1. Install the Python package (Python 3.12 or 3.13): `pip install nitelos`.
   The plugin does not install it for you.
2. In your project, run `/nitelos:init`. It writes `.nitelos/criteria.json`,
   the file that says what must be true at the end of a turn.
3. Run `/nitelos:check` to see the current verdict. It never blocks.

If Python is not on your PATH, or nitelos lives in a virtual environment, set
`NITELOS_PYTHON` to the full path of that interpreter. On Windows the hooks need
Git Bash.

## What it runs

- **On each prompt:** records the time the turn started.
- **When Claude stops:** runs the collectors named in `.nitelos/criteria.json`
  and compares what they find with your criteria. A failed criterion blocks the
  stop once. The same failure does not block again while Claude is still
  answering that block.

Both hooks do nothing in projects without `.nitelos/criteria.json` or
`.nitelos/criteria.yaml`.

## What it reads, writes and sends

- **Reads:** the criteria file, and only the sources you configure: JUnit XML
  reports, `git` state, a GitHub pull request, a JSON URL, or a SQLite table.
- **Writes:** one small file per session in `nitelos-hooks` under your temporary
  folder, with the session id and the turn start time. The hooks never write to
  your repository.
- **Sends:** nothing by default. The `junit`, `git` and `sqlite` collectors stay on your
  machine. If you enable the `github` collector, it calls the GitHub API and uses
  `GITHUB_TOKEN` or `GH_TOKEN` if set. If you enable the `http` collector, it
  requests the URL you configured. There is no telemetry.

A criteria file in a repository you clone decides which of these run, so read it
before you work there with the plugin enabled.

## Limits

- It is alpha software.
- It checks the criteria you wrote and nothing else. A passing verdict does not
  mean the code is good.

Source, documentation and issues: https://github.com/Gjusev/nitelos.
License: Apache-2.0.
