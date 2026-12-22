#!/usr/bin/env bash
# Usage: nitelos-hook.sh prompt|stop|check
# Runs `python -m nitelos.claude_code` with the first interpreter that has
# nitelos (or only NITELOS_PYTHON, when set). The hooks do nothing in projects
# without a .nitelos criteria file.
set -u
export NITELOS_HOOK_ROLE="${1:-stop}"

if [ "$NITELOS_HOOK_ROLE" != check ] && [ ! -f .nitelos/criteria.json ] && [ ! -f .nitelos/criteria.yaml ]; then
  exit 0
fi

if [ -n "${NITELOS_PYTHON:-}" ]; then
  "$NITELOS_PYTHON" -m nitelos.claude_code 2>/dev/null && exit 0
else
  # Trying each one also skips the Windows Store python3 stub.
  for candidate in python3 python py; do
    "$candidate" -m nitelos.claude_code 2>/dev/null && exit 0
  done
fi

message="nitelos did not run. Install it with: pip install nitelos (Python 3.12 or 3.13), or set NITELOS_PYTHON to the interpreter that has it."
case "$NITELOS_HOOK_ROLE" in
  stop) echo "{\"systemMessage\":\"$message\"}" ;;
  check) echo "$message" ;;
esac
exit 0
