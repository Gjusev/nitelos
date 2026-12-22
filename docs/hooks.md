# Hooks for coding agents (extra `hooks`)

The Claude Code plugin ships separately (`claude-code` extra, [claude-code.md](claude-code.md)).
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
[examples/claude_code_stop_hook/](../examples/claude_code_stop_hook/).

## Limitations

- The Codex and OpenCode adapters are tested offline with recorded input. They have
  not been verified against live releases yet.
