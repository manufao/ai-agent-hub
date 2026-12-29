<p align="center">
  <img src="docs/images/banner.webp" alt="Three hubs, each linked to a ring of fifteen smaller nodes, on an indigo gradient: a central hub shared by many agents.">
</p>

<p align="center">
  <img src="docs/images/logo.svg" alt="AI Agent Hub logo: a central hub linked to a ring of fifteen agents" width="120">
</p>

<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://readme-typing-svg.demolab.com?font=Inter&weight=600&size=32&center=true&vCenter=true&width=640&height=50&lines=AI+Agent+Hub;Reusable+AI+agents+and+skills&color=F0F6FC">
    <img src="https://readme-typing-svg.demolab.com?font=Inter&weight=600&size=32&center=true&vCenter=true&width=640&height=50&lines=AI+Agent+Hub;Reusable+AI+agents+and+skills&color=1F2328" alt="AI Agent Hub. Reusable AI agents and skills.">
  </picture>
</h1>

<p align="center">
  An open-source collection of AI agents and skills shared across projects and tools, with a website to browse them.
</p>

<p align="center">
  <a href="https://github.com/manufao/ai-agent-hub/actions/workflows/ci.yml"><img src="https://github.com/manufao/ai-agent-hub/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <a href="https://github.com/manufao/ai-agent-hub/actions/workflows/security-scan.yml"><img src="https://github.com/manufao/ai-agent-hub/actions/workflows/security-scan.yml/badge.svg" alt="Security scan status"></a>
  <img src="https://img.shields.io/badge/coverage-100%25-brightgreen" alt="Test coverage: 100%">
  <img src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white" alt="TypeScript 6">
  <img src="https://img.shields.io/badge/Node.js-%3E%3D%2024.24.0-5FA04E?logo=nodedotjs&logoColor=white" alt="Node.js 24.24.0 or later">
  <img src="https://img.shields.io/badge/pnpm-12-F69220?logo=pnpm&logoColor=white" alt="pnpm 12">
  <img src="https://img.shields.io/badge/tests-Vitest-6E9F18?logo=vitest&logoColor=white" alt="Tests with Vitest">
  <img src="https://img.shields.io/badge/lint-ESLint-4B32C3?logo=eslint&logoColor=white" alt="Lint with ESLint">
  <img src="https://img.shields.io/badge/format-Prettier-F7B93E" alt="Format with Prettier">
  <img src="https://img.shields.io/badge/commits-Conventional-FE5196?logo=conventionalcommits&logoColor=white" alt="Conventional Commits">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
</p>

<p align="center">
  <img src="https://skillicons.dev/icons?i=ts,nodejs,tailwind,pnpm,vitest,docker,githubactions" alt="TypeScript, Node.js, Tailwind CSS, pnpm, Vitest, Docker, GitHub Actions">
</p>

## What it is

AI Agent Hub stores agents and skills once and exposes them to every AI coding tool, then serves them as a website (in French) so they are easy to browse.

- **Agents** are personas, one canonical file each in `.agents/<name>.md`, with a thin wrapper per tool (Claude Code, Codex CLI, Cursor, Antigravity CLI, opencode).
- **Skills** follow the open [Agent Skills](https://agentskills.io) format and live in `.agents/skills/<category>/<name>/SKILL.md`.
- **Examples** in `examples/<name>/` show how to put them to work.

The site is a native Node.js HTTP server with EJS views and Tailwind CSS, no front-end framework.

## Prerequisites

- Docker and Docker Compose, **or**
- Node.js 24.24.0 or later and pnpm 12 or later

## Getting started

With Docker (dependencies, CSS build, hot reload):

```bash
git clone https://github.com/manufao/ai-agent-hub.git
cd ai-agent-hub
make up
```

Without Docker:

```bash
pnpm install
pnpm run start:dev
```

Then open [http://localhost:3000](http://localhost:3000). `make down` stops the Docker environment.

| Page                                       | Content                                                    |
| ------------------------------------------ | ---------------------------------------------------------- |
| `/`                                        | Overview (`.agents/README.md`)                             |
| `/agents/<name>`                           | One agent persona                                          |
| `/skills`, `/skills/<category>/<name>`     | Skills, grouped by category                                |
| `/examples/<name>`                         | One implementation example                                 |
| `/health`                                  | `200 ok` when `.agents/` is readable, `503` otherwise      |

Configuration is read from the environment: `PORT` (default `3000`) and `LOG_LEVEL` (`debug`, `info`, `warn`, `error` or `silent`; default `info`). The server logs one JSON line per event on stdout, never user-supplied values or file contents.

## Commands

| Command                      | What it does                                                                           |
| ---------------------------- | -------------------------------------------------------------------------------------- |
| `pnpm run start:dev`         | Build the CSS and start the server with hot reload                                     |
| `pnpm run build`             | Build the CSS and compile TypeScript to `dist/`                                        |
| `pnpm start`                 | Run the compiled server                                                                |
| `pnpm test`                  | Run the tests once                                                                     |
| `pnpm run test:watch`        | Run the tests in watch mode                                                            |
| `pnpm run test:ci`           | Run the tests with coverage, failing below 100%                                        |
| `pnpm run test:types`        | Type-check sources and tests                                                           |
| `pnpm run lint`              | Lint with ESLint                                                                       |
| `pnpm run format`            | Format with Prettier (`format:check` only checks)                                      |
| `pnpm run check:content`     | Check content coherence: wrappers, skill headers, `.claude/skills/` links              |
| `pnpm run check:security`    | Dependency audit, secret scan and lint                                                 |
| `make check`                 | Everything the CI runs: content, format, lint, types, coverage, build, audit           |
| `make up` / `down` / `clean` | Start, stop and clean the Docker development environment                               |

## Tests

Vitest runs every `*.spec.ts` file. Coverage is required at 100% on all of `src/**/*.ts`, so every new module ships with its tests. `make check` is the gate to pass before a pull request.

## Deployment

`docker/prod/Dockerfile` builds a production image: a multi-stage build ending on a distroless Node.js 24 image, run as `nobody` with production dependencies only.

## Quality and security

- Husky hooks: Gitleaks and lint-staged before a commit, commitlint on the message, and a block on direct pushes to `main` or `master`.
- Conventional Commits, squash merges, and a CI that runs the same checks as `make check`.
- A weekly security scan: OSV-Scanner for dependencies, Gitleaks for secrets, Semgrep for static analysis, OWASP ZAP for the running site.
- Dependabot opens grouped weekly updates, with a 7-day cooldown on new releases.

## Using the agents in other projects

The wrappers point to `.agents/<name>.md`, a path that only exists in this clone. Install them for a tool with the sync script, and run it again after pulling changes:

```bash
scripts/sync-agents.sh <claude-code|opencode|codex|antigravity>
scripts/sync-agents.sh cursor <project-dir>
scripts/sync-agents.sh --dry-run <tool>
scripts/sync-agents.sh --prune <tool>
```

After a skill or an agent is renamed or removed, `--prune` removes what the sync installed and no longer exists (symlinks pointing to this clone, agents listed in `~/.local/state/ai-agent-hub/<tool>.manifest`). It never touches real folders, other symlinks or hand-written agents. Options go before the tool.

Per-tool guides are in `examples/create-skill-or-agent/references/`.

## Contributing

1. Fork this repository and create a branch.
2. Add an agent or a skill by following `examples/create-skill-or-agent/SKILL.md`.
3. Run `make check`.
4. Open a pull request.

## License

[MIT](LICENSE), by Emmanuel Maravilha.
