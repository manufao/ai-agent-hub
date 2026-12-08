import { existsSync, type PathLike, readdirSync, readFileSync, statSync } from 'fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { checkPersona } from './agent-persona-checks.js'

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

describe('agent-persona-checks', () => {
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

  describe('checkPersona', () => {
    it('should report a persona when its frontmatter is never closed', () => {
      // Given
      write('.agents/alpha-agent.md', PERSONA.replace('order: 1\n---\n', 'order: 1\n'))

      // When
      const problems = checkPersona(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([
        '.agents/alpha-agent.md : en-tête ouvert par --- mais jamais fermé. Ajoutez la ligne --- qui le ferme.',
      ])
    })

    it('should report a persona when it uses Windows line endings', () => {
      // Given
      write('.agents/alpha-agent.md', PERSONA.replaceAll('\n', '\r\n'))

      // When
      const problems = checkPersona(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([
        '.agents/alpha-agent.md : fins de ligne Windows (CRLF), que scripts/sync-agents.sh ne reconnaît pas. Convertissez le fichier en fins de ligne Unix (LF).',
      ])
    })

    it('should report every missing persona section in order', () => {
      // Given
      write('.agents/alpha-agent.md', '# Alpha\n\nVous êtes **Alpha**.\n')

      // When
      const problems = checkPersona(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual(
        ['Périmètre', 'Hors périmètre', 'Processus', 'Contrat de sortie'].map(
          section =>
            `.agents/alpha-agent.md : section « ## ${section} » absente. Ajoutez-la : les wrappers demandent d'appliquer le Périmètre, le Hors périmètre, le Processus et le Contrat de sortie.`,
        ),
      )
    })

    it('should accept a triple apostrophe when it is in the persona frontmatter', () => {
      // Given
      write('.agents/alpha-agent.md', PERSONA.replace('order: 1\n', "order: 1\nnote: '''\n"))

      // When
      const problems = checkPersona(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([])
    })

    it('should report a triple apostrophe when it is in the persona body', () => {
      // Given
      write('.agents/alpha-agent.md', `${PERSONA}\nExemple : '''\n`)

      // When
      const problems = checkPersona(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([
        ".agents/alpha-agent.md : contient ''' (triple apostrophe), ce qui casse le wrapper Codex installé par scripts/sync-agents.sh. Remplacez ces apostrophes.",
      ])
    })
  })
})
