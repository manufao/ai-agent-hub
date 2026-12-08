import { existsSync, type PathLike, readdirSync, readFileSync, statSync } from 'fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { checkSyncScripts, checkWrappersWithoutPersona } from './agent-sync-checks.js'

vi.mock('fs', () => ({ existsSync: vi.fn(), readdirSync: vi.fn(), readFileSync: vi.fn(), statSync: vi.fn() }))

const existsSyncMock = vi.mocked(existsSync)
const readdirSyncMock = vi.mocked(readdirSync)
const readFileSyncMock = vi.mocked(readFileSync)
const statSyncMock = vi.mocked(statSync)

const ROOT = '/repo'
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

function wrapperWithoutPersona(path: string, persona: string, tool: string): string {
  return `${path} : aucune persona .agents/${persona}.md ne correspond à ce wrapper ${tool}. Créez la persona ou supprimez le wrapper.`
}

describe('agent-sync-checks', () => {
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

  describe('checks', () => {
    it('should report a sync script whose wrappers the check does not know', () => {
      // Given
      write('scripts/sync-agents/zed.sh', 'SRC="$ROOT/.zed/agents"\n')

      // When
      const problems = checkSyncScripts(ROOT)

      // Then
      expect(problems).toEqual([
        'scripts/sync-agents/zed.sh : installe les wrappers de .zed/agents, que la vérification de cohérence ne connaît pas. Ajoutez cet outil à WRAPPERS dans src/content/wrappers.ts.',
      ])
    })

    it('should report a checked tool when no sync script installs it', () => {
      // Given
      remove('scripts/sync-agents/cursor.sh')

      // When
      const problems = checkSyncScripts(ROOT)

      // Then
      expect(problems).toEqual([
        "src/content/wrappers.ts : l'outil Cursor (.cursor/rules) n'est installé par aucun script de scripts/sync-agents/. Retirez-le de WRAPPERS, ou ajoutez son script de synchronisation.",
      ])
    })

    it.each([
      { path: '.claude/agents/beta-agent.md', tool: 'Claude Code' },
      { path: '.codex/agents/beta-agent.toml', tool: 'Codex CLI' },
      { path: '.cursor/rules/beta-agent.mdc', tool: 'Cursor' },
      { path: '.opencode/agents/beta-agent.md', tool: 'opencode' },
      { path: '.agents/agents/beta-agent/', tool: 'Antigravity' },
    ])('should report a $tool wrapper when no persona matches it', ({ path, tool }) => {
      // Given
      write(path.endsWith('/') ? `${path}agent.md` : path, ANTIGRAVITY_WRAPPER)

      // When
      const problems = checkWrappersWithoutPersona(ROOT, new Set(['alpha-agent']))

      // Then
      expect(problems).toEqual([wrapperWithoutPersona(path, 'beta-agent', tool)])
    })

    it('should ignore files that cannot be wrappers', () => {
      // Given
      write('.cursor/rules/notes.txt', 'Notes\n')
      write('.agents/agents/readme.md', '# Agents\n')

      // When
      const problems = checkWrappersWithoutPersona(ROOT, new Set(['alpha-agent']))

      // Then
      expect(problems).toEqual([])
    })
  })
})
