export const WRAPPERS = [
  { tool: 'Claude Code', dir: '.claude/agents', suffix: '.md', toml: false, needsName: true, guide: 'claude' },
  { tool: 'Codex CLI', dir: '.codex/agents', suffix: '.toml', toml: true, needsName: true, guide: 'codex' },
  { tool: 'Cursor', dir: '.cursor/rules', suffix: '.mdc', toml: false, needsName: false, guide: 'cursor' },
  { tool: 'opencode', dir: '.opencode/agents', suffix: '.md', toml: false, needsName: false, guide: 'opencode' },
  {
    tool: 'Antigravity',
    dir: '.agents/agents',
    suffix: '/agent.md',
    toml: false,
    needsName: true,
    guide: 'antigravity',
  },
]
