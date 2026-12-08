import { existsSync, type PathLike, readdirSync, readFileSync, statSync } from 'fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { checkAgents } from './coherence-agents.js'

vi.mock('fs', () => ({ existsSync: vi.fn(), readdirSync: vi.fn(), readFileSync: vi.fn(), statSync: vi.fn() }))

const existsSyncMock = vi.mocked(existsSync)
const readdirSyncMock = vi.mocked(readdirSync)
const readFileSyncMock = vi.mocked(readFileSync)
const statSyncMock = vi.mocked(statSync)

const ROOT = '/repo'
const GUIDES = 'examples/create-skill-or-agent/references'
const PERSONA =
  '---\ngroup: produit\norder: 1\n---\n\n# Alpha\n\nVous êtes **Alpha**.\n\n## Périmètre\n\n- a\n\n## Hors périmètre\n\n- b\n\n## Processus\n\n1. c\n\n## Contrat de sortie\n\nd\n'
const CLAUDE_WRAPPER =
  '---\nname: alpha-agent\ndescription: "Alpha : agent de test"\n---\n\nLis et applique la persona définie dans `.agents/alpha-agent.md`.\n'
const CODEX_WRAPPER =
  'name = "alpha-agent"\ndescription = "Alpha : agent de test"\n\ndeveloper_instructions = """\nLis et applique la persona définie dans .agents/alpha-agent.md.\n"""\n'
const CURSOR_WRAPPER =
  '---\ndescription: "Alpha : agent de test"\nalwaysApply: false\n---\n\n@../../.agents/alpha-agent.md\n'
const OPENCODE_WRAPPER =
  '---\ndescription: "Alpha : agent de test"\nmode: subagent\n---\n\nLis et applique la persona définie dans `.agents/alpha-agent.md`.\n'
const ANTIGRAVITY_WRAPPER =
  '---\nname: alpha-agent\ndescription: "Alpha : agent de test"\n---\n\n# Alpha\n\nLis et applique la persona définie dans `.agents/alpha-agent.md`.\n'
const WRAPPERS = [
  { tool: 'Claude Code', path: '.claude/agents/<n>.md', guide: 'how-use-agent-in-claude.md' },
  { tool: 'Codex CLI', path: '.codex/agents/<n>.toml', guide: 'how-use-agent-in-codex.md' },
  { tool: 'Cursor', path: '.cursor/rules/<n>.mdc', guide: 'how-use-agent-in-cursor.md' },
  { tool: 'opencode', path: '.opencode/agents/<n>.md', guide: 'how-use-agent-in-opencode.md' },
  { tool: 'Antigravity', path: '.agents/agents/<n>/agent.md', guide: 'how-use-agent-in-antigravity.md' },
]

let files: Map<string, string | null>

function relativePath(path: PathLike): string {
  return String(path).replace(/^\/repo\/?/, '')
}

function write(path: string, content: string | null = null): void {
  const parts = path.split('/')
  parts.slice(0, -1).forEach((_, index) => files.set(parts.slice(0, index + 1).join('/'), null))
  files.set(path, content)
}

function remove(path: string): void {
  ;[...files.keys()].filter(key => key === path || key.startsWith(`${path}/`)).forEach(key => files.delete(key))
}

function missingWrapper(wrapper: (typeof WRAPPERS)[number], persona: string): string {
  return `${wrapper.path.replace('<n>', persona)} : wrapper ${wrapper.tool} manquant pour la persona .agents/${persona}.md. Créez-le d'après ${GUIDES}/${wrapper.guide}.`
}

function wrapperWithoutPersona(path: string, persona: string, tool: string): string {
  return `${path} : aucune persona .agents/${persona}.md ne correspond à ce wrapper ${tool}. Créez la persona ou supprimez le wrapper.`
}

describe('coherence-agents', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.restoreAllMocks()
    files = new Map()
    write('scripts/sync-agents/common.sh', 'say() { echo "$@"; }\n')
    write('scripts/sync-agents/claude-code.sh', 'SRC="$ROOT/.claude/agents"\n')
    write('scripts/sync-agents/codex.sh', 'SRC="$ROOT/.codex/agents"\n')
    write('scripts/sync-agents/cursor.sh', 'SRC="$ROOT/.cursor/rules"\n')
    write('scripts/sync-agents/opencode.sh', 'SRC="$ROOT/.opencode/agents"\nCONFIG_SRC="$ROOT/opencode.json"\n')
    write('scripts/sync-agents/antigravity.sh', 'SRC="$ROOT/.agents/agents"\n')
    write('.agents/README.md', '# Accueil\n')
    write('.agents/alpha-agent.md', PERSONA)
    write('.claude/agents/alpha-agent.md', CLAUDE_WRAPPER)
    write('.codex/agents/alpha-agent.toml', CODEX_WRAPPER)
    write('.cursor/rules/alpha-agent.mdc', CURSOR_WRAPPER)
    write('.opencode/agents/alpha-agent.md', OPENCODE_WRAPPER)
    write('.agents/agents/alpha-agent/agent.md', ANTIGRAVITY_WRAPPER)

    existsSyncMock.mockImplementation(path => files.has(relativePath(path)))
    statSyncMock.mockImplementation(((path: PathLike) => {
      const content = files.get(relativePath(path))
      return content === undefined ? undefined : { isFile: () => content !== null }
    }) as unknown as typeof statSync)
    readFileSyncMock.mockImplementation(((path: PathLike) =>
      files.get(relativePath(path))) as unknown as typeof readFileSync)
    readdirSyncMock.mockImplementation(((path: PathLike) => {
      const dir = relativePath(path)
      return [...files.entries()]
        .filter(([key]) => key.startsWith(`${dir}/`) && !key.slice(dir.length + 1).includes('/'))
        .map(([key, content]) => ({
          name: key.slice(dir.length + 1),
          isFile: () => content !== null,
          isDirectory: () => content === null,
        }))
    }) as unknown as typeof readdirSync)
  })

  describe('checkAgents', () => {
    it('should report nothing and count one persona when the agent is coherent', () => {
      // When
      const report = checkAgents(ROOT)

      // Then
      expect(report).toEqual({ problems: [], personas: 1 })
    })

    it('should report an invalid persona name and its missing wrappers', () => {
      // Given
      write('.agents/bad.name.md', PERSONA)

      // When
      const { problems } = checkAgents(ROOT)

      // Then
      expect(problems).toEqual([
        '.agents/bad.name.md : nom de persona invalide (lettres, chiffres, - et _ uniquement), scripts/sync-agents.sh ne la trouverait pas. Renommez le fichier.',
        ...WRAPPERS.map(wrapper => missingWrapper(wrapper, 'bad.name')),
      ])
    })

    it('should report the five wrappers in tool order when their persona is deleted', () => {
      // Given
      remove('.agents/alpha-agent.md')

      // When
      const report = checkAgents(ROOT)

      // Then
      expect(report).toEqual({
        problems: [
          wrapperWithoutPersona('.claude/agents/alpha-agent.md', 'alpha-agent', 'Claude Code'),
          wrapperWithoutPersona('.codex/agents/alpha-agent.toml', 'alpha-agent', 'Codex CLI'),
          wrapperWithoutPersona('.cursor/rules/alpha-agent.mdc', 'alpha-agent', 'Cursor'),
          wrapperWithoutPersona('.opencode/agents/alpha-agent.md', 'alpha-agent', 'opencode'),
          wrapperWithoutPersona('.agents/agents/alpha-agent/', 'alpha-agent', 'Antigravity'),
        ],
        personas: 0,
      })
    })
  })
})
