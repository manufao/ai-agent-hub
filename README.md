# AI Agent Hub

An open-source collection of reusable AI agents that can be shared across different projects. This repository serves as a central hub where developers can store, share, and discover AI agent configurations.

> Project bootstrapped using [create-nodejs-ts](https://github.com/vitorsalgado/create-nodejs-ts) - A starter toolkit for Node.js applications with TypeScript, testing, linting, and formatting pre-configured.

## Overview

**AI Agent Hub** provides a web interface to browse and explore AI agents and skills, organized by category with a sidebar navigation. Contributors can add their own agents and skills and benefit from community contributions. See `.agents/README.md` for the site's own overview, and `examples/create-skill-or-agent/SKILL.md` for how to contribute one.

## Getting Started

### Prerequisites

**Option 1 - Docker (Recommended):**
- Docker
- Docker Compose

**Option 2 - Local Development:**
- Node.js (v24+)
- pnpm (v12+)

### Quick Start with Docker

1. Clone the repository:
```bash
git clone https://github.com/manufao/ai-agent-hub.git
cd ai-agent-hub
```

2. Start the development environment:
```bash
make up
```

Or using docker compose directly:
```bash
docker compose -f ./docker/compose/docker-compose.dev.yml up
```

3. Open your browser at [http://localhost:3000](http://localhost:3000)

The Docker setup automatically:
- Installs all dependencies
- Builds Tailwind CSS
- Starts the development server with hot reload
- Watches for file changes

**Stop the server:**
```bash
make down
```

### Local Development (without Docker)

If you prefer to run without Docker:

1. Install dependencies:
```bash
pnpm install
```

2. Start the development server:
```bash
pnpm run start:dev
```

The `start:dev` script automatically builds CSS and starts the server with hot reload.

3. Open your browser at [http://localhost:3000](http://localhost:3000)

### Site Pages

Once the server is running:

- `/` - Overview (`.agents/README.md`)
- `/agents/<name>` - An agent persona (`.agents/<name>.md`)
- `/skills`, `/skills/<category>`, `/skills/<category>/<name>` - Skills, grouped by category
- `/examples/<name>` - Implementation examples (`examples/<name>/SKILL.md`)
- `/health` - Health check: `200 ok` when `.agents/` is readable, `503` otherwise

### Other Available Commands

- `make check` - Run every CI check (content coherence, format, lint, types, coverage, build, audit)
- `pnpm run check:content` - Check content coherence: every persona has its five wrappers, wrappers point to their persona, skill headers match their folder, `.claude/skills/` links resolve (also run by `make check` and CI)
- `make up` - Start Docker development environment
- `make down` - Stop Docker environment
- `make clean` - Clean Docker volumes
- `pnpm run build` - Build for production
- `pnpm test` - Run tests
- `pnpm run test:watch` - Run tests in watch mode
- `pnpm run test:types` - Type-check sources and tests
- `pnpm run lint` - Lint code
- `pnpm run format` - Format code with Prettier
- `pnpm run security:check` - Run dependency audit and secret scan

### Observability and troubleshooting

The server writes one JSON line per event on stdout (`docker compose logs` or `pnpm start`). Set `LOG_LEVEL` (`debug`, `info`, `warn`, `error`, `silent`; default `info`) to change the verbosity. Logs never contain user-supplied values or file contents: a 404 is logged with its route family only, and a request URL is logged without its query string.

| Event | Level | Meaning | What to do |
| --- | --- | --- | --- |
| `startup.listening` | info | The server is up | Nothing |
| `startup.port_in_use` | error | The port is already taken | Stop the other process or change `PORT` |
| `startup.invalid_port` | error | `PORT` is not an integer between 0 and 65535 | Fix `PORT` |
| `startup.content_dir_missing` | error | `.agents/`, `.agents/skills/` or `examples/` is missing (see `missing`) | Restore the folder; the server did not start |
| `content.unreadable` | error | A content file cannot be read (see `file`); the site skips it and keeps running | Fix the permissions or the file |
| `content.frontmatter_invalid` | warn | A frontmatter block is opened with `---` but never closed (see `file`) | Close it with `---` |
| `http.not_found` | info | A page does not exist (see `route`) | Nothing if isolated; look for a broken link if frequent |
| `http.unhandled` | error | An unexpected error; the visitor got a generic 500 page (stack in `err`) | Read the stack, reproduce with the logged `url` |

The two content events are logged once per file until the server restarts. Out of scope for now: response-time metrics and alerting, which only make sense once the site is deployed and monitored.

### Using the agents in other repositories

The wrappers point to `.agents/<name>.md`, a path that only exists here. Run the sync script once per machine, and again after changing an agent or a persona (including after a `git pull`), to install them for a tool:

```bash
scripts/sync-agents.sh <claude-code|opencode|codex|antigravity>  # user-level install
scripts/sync-agents.sh cursor <project-dir>                      # Cursor has no global location
scripts/sync-agents.sh --dry-run <tool>                          # preview, writes nothing
```

Each installed agent is the wrapper's header (name, description, tools, model, effort…) followed by the content of its persona, without the persona's frontmatter: the agent starts with its persona and has no file to read. The model of each agent is therefore set in the wrapper's header. Remaining `.agents/` paths are rewritten as absolute paths to this clone, and the skills are symlinked. For opencode, the script also merges the `provider` and `agent` sections of `opencode.json` (the latter sets the model of opencode's built-in `build` agent) into `~/.config/opencode/opencode.json`, the global config opencode reads in every repository, so the models the agents reference exist outside this clone; it warns about Ollama models the agents reference that are not installed. The script stops if a wrapper references no persona or if the persona is missing. The script itself only orchestrates: shared steps live in `scripts/sync-agents/common.sh`, and each tool has its own `scripts/sync-agents/<tool>.sh` with its locations and its extra steps; to support a new tool, add a file there. See `examples/create-skill-or-agent/references/how-use-agent-in-opencode.md` for how to choose a model per agent with opencode.

#### Delivery commands (`git push`, `gh pr create`, `glab mr create`)

Only courier-git delivers. Each tool enforces this as far as its permission model allows:

- **Claude Code**: courier-git's header declares a `PreToolUse` hook (`node "$CLAUDE_PROJECT_DIR/.agents/hooks/allow-delivery.ts"`) that runs only while that agent works. It allows without a prompt an allowlist of exact forms: `git push [-u] origin <branch>` (never `main` or `master`), and `gh pr create` / `glab mr create` with a closed set of options. The command is split into words with a strict grammar (safe characters, or whole quoted texts without `$`, backtick, backslash or `!`); anything else gets no decision and goes through the usual permissions. Tests: `.agents/hooks/allow-delivery.spec.ts`, run by `make check`. Every other agent and the main session keep the usual permissions.
- **opencode**: per-agent `permission.bash` rules. courier-git allows the simple forms only (anything else asks; force, delete, mirror, `--no-verify` and pushes to `main`/`master` are denied wherever the option sits); every other agent, and the built-in `build`, `plan`, `general` and `explore` agents (`opencode.json`), deny them, including behind a global option or a launcher (`git -C . push`, `pnpm exec git push`).
- **Codex CLI, Cursor, Antigravity**: these tools have no per-agent command permissions, so the delivery commands always ask for confirmation, for every agent, courier-git included, as do the forms that can hide one (`gh pr new`, `git -C`, `pnpm exec`, `npx`, `env`…). The sync script installs `.codex/rules/delivery.rules` into `~/.codex/rules/`, merges `.cursor/hooks.json` (hook `.agents/hooks/ask-delivery.sh`, `failClosed`) into the user-level `~/.cursor/hooks.json`, and adds `permissions.ask` rules to `~/.gemini/antigravity-cli/settings.json`. Existing rules and hooks are kept; a previous version of this repository's Cursor hook is replaced.

These are guard rails, not a sandbox: a custom script that pushes is not recognised.

## Technology Stack

- **Runtime**: Node.js 24 with TypeScript 6
- **Server**: Native HTTP server (no Express)
- **Templating**: EJS 7
- **Styling**: Tailwind CSS v4
- **Markdown**: marked 18
- **Logging**: pino 10 (JSON lines on stdout)
- **Testing**: Vitest 5
- **Linting**: ESLint 10 with typescript-eslint 8 (flat config)
- **Formatting**: Prettier 3
- **Git Hooks**: Husky 9, lint-staged 17, commitlint 21
- **Dev Server**: tsx
- **Package Manager**: pnpm 12
- **Security**: OSV-Scanner (dependencies, on trial in place of pnpm audit), Gitleaks (secret scanning), Semgrep (SAST), OWASP ZAP (DAST)

## How to Contribute

We welcome contributions! Here's how you can help:

1. Fork this repository
2. Create a new branch for your agent or skill
3. Follow `examples/create-skill-or-agent/SKILL.md` to add a new agent (`.agents/<name>.md`) or skill (`.agents/skills/<category>/<name>/SKILL.md`)
4. Test your changes locally
5. Submit a pull request


## License

MIT

## Author

Emmanuel Maravilha 
