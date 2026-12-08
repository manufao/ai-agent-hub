import { existsSync, type PathLike, readdirSync, readFileSync, statSync } from 'fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { checkWrappers } from './agent-wrapper-checks.js'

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

describe('agent-wrapper-checks', () => {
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

  describe('checkWrappers', () => {
    it.each(WRAPPERS)('should report a missing $tool wrapper', wrapper => {
      // Given
      remove(wrapper.path.replace('<n>', 'alpha-agent'))

      // When
      const problems = checkWrappers(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([missingWrapper(wrapper, 'alpha-agent')])
    })

    it('should report a missing wrapper when the tool folder is absent', () => {
      // Given
      remove('.cursor')

      // When
      const problems = checkWrappers(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([missingWrapper(WRAPPERS[2], 'alpha-agent')])
    })

    it('should report a missing wrapper when a folder stands in its place', () => {
      // Given
      remove('.claude/agents/alpha-agent.md')
      write('.claude/agents/alpha-agent.md/notes.md', 'Notes\n')

      // When
      const problems = checkWrappers(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([missingWrapper(WRAPPERS[0], 'alpha-agent')])
    })

    it('should report a YAML wrapper without header and skip its fields', () => {
      // Given
      write('.opencode/agents/alpha-agent.md', 'Lis et applique la persona définie dans `.agents/alpha-agent.md`.\n')

      // When
      const problems = checkWrappers(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([
        `.opencode/agents/alpha-agent.md : en-tête YAML absent, scripts/sync-agents.sh s'arrêterait. Commencez le fichier par un bloc --- contenant description (voir ${GUIDES}/how-use-agent-in-opencode.md).`,
      ])
    })

    it('should report a YAML wrapper when its header is never closed', () => {
      // Given
      write('.claude/agents/alpha-agent.md', CLAUDE_WRAPPER.replace('test"\n---\n', 'test"\n'))

      // When
      const problems = checkWrappers(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([
        '.claude/agents/alpha-agent.md : en-tête ouvert par --- mais jamais fermé. Ajoutez la ligne --- qui le ferme.',
      ])
    })

    it('should report a YAML wrapper when it uses Windows line endings', () => {
      // Given
      write('.claude/agents/alpha-agent.md', CLAUDE_WRAPPER.replaceAll('\n', '\r\n'))

      // When
      const problems = checkWrappers(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([
        '.claude/agents/alpha-agent.md : fins de ligne Windows (CRLF), que scripts/sync-agents.sh ne reconnaît pas. Convertissez le fichier en fins de ligne Unix (LF).',
      ])
    })

    it('should report a YAML wrapper when its closing --- ends the file without a line break', () => {
      // Given
      write(
        '.opencode/agents/alpha-agent.md',
        '---\ndescription: "Alpha : voir .agents/alpha-agent.md"\nmode: subagent\n---',
      )

      // When
      const problems = checkWrappers(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([
        ".opencode/agents/alpha-agent.md : le --- qui ferme l'en-tête n'est suivi d'aucun retour à la ligne, scripts/sync-agents.sh ne le reconnaîtrait pas. Ajoutez un retour à la ligne après ce ---.",
      ])
    })

    it('should report a TOML wrapper without developer_instructions block', () => {
      // Given
      write(
        '.codex/agents/alpha-agent.toml',
        'name = "alpha-agent"\ndescription = "Alpha : agent de test"\n\nLis et applique la persona définie dans .agents/alpha-agent.md.\n',
      )

      // When
      const problems = checkWrappers(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([
        `.codex/agents/alpha-agent.toml : bloc developer_instructions = """ … """ introuvable, scripts/sync-agents.sh ne pourrait pas y insérer la persona. Rétablissez-le (voir ${GUIDES}/how-use-agent-in-codex.md).`,
      ])
    })

    it('should report a wrapper that references no persona', () => {
      // Given
      write('.cursor/rules/alpha-agent.mdc', CURSOR_WRAPPER.replace('@../../.agents/alpha-agent.md', 'Rien.'))

      // When
      const problems = checkWrappers(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([
        ".cursor/rules/alpha-agent.mdc : ne référence aucune persona, scripts/sync-agents.sh s'arrêterait. Ajoutez la consigne de lecture de .agents/alpha-agent.md.",
      ])
    })

    it('should report a wrapper that references another persona', () => {
      // Given
      write('.claude/agents/alpha-agent.md', CLAUDE_WRAPPER.replace('.agents/alpha-agent.md', '.agents/beta-agent.md'))

      // When
      const problems = checkWrappers(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([
        '.claude/agents/alpha-agent.md : référence .agents/beta-agent.md au lieu de .agents/alpha-agent.md. Corrigez le chemin.',
      ])
    })

    it('should report a missing name in a YAML wrapper', () => {
      // Given
      write('.agents/agents/alpha-agent/agent.md', ANTIGRAVITY_WRAPPER.replace('name: alpha-agent\n', ''))

      // When
      const problems = checkWrappers(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual(['.agents/agents/alpha-agent/agent.md : name absent. Ajoutez name: alpha-agent.'])
    })

    it('should report a missing name in a TOML wrapper', () => {
      // Given
      write('.codex/agents/alpha-agent.toml', CODEX_WRAPPER.replace('name = "alpha-agent"\n', ''))

      // When
      const problems = checkWrappers(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual(['.codex/agents/alpha-agent.toml : name absent. Ajoutez name = "alpha-agent".'])
    })

    it('should report a wrapper name that differs from the file name', () => {
      // Given
      write('.claude/agents/alpha-agent.md', CLAUDE_WRAPPER.replace('name: alpha-agent', 'name: alpha'))

      // When
      const problems = checkWrappers(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([
        '.claude/agents/alpha-agent.md : name « alpha » différent du nom du fichier « alpha-agent ». Remplacez-le par name: alpha-agent.',
      ])
    })

    it('should report an empty description without comparing it', () => {
      // Given
      write('.opencode/agents/alpha-agent.md', OPENCODE_WRAPPER.replace('"Alpha : agent de test"', '""'))

      // When
      const problems = checkWrappers(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([
        ".opencode/agents/alpha-agent.md : description absente ou vide. Renseignez la même description que les autres wrappers de l'agent.",
      ])
    })

    it('should report a missing description in a TOML wrapper', () => {
      // Given
      write('.codex/agents/alpha-agent.toml', CODEX_WRAPPER.replace('description = "Alpha : agent de test"\n', ''))

      // When
      const problems = checkWrappers(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([
        ".codex/agents/alpha-agent.toml : description absente ou vide. Renseignez la même description que les autres wrappers de l'agent.",
      ])
    })

    it('should report a description that differs from the first wrapper', () => {
      // Given
      write('.cursor/rules/alpha-agent.mdc', CURSOR_WRAPPER.replace('Alpha : agent de test', 'Autre'))

      // When
      const problems = checkWrappers(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([
        ".cursor/rules/alpha-agent.mdc : description différente de celle de .claude/agents/alpha-agent.md. Recopiez-la à l'identique : un agent a la même description dans tous les outils.",
      ])
    })

    it('should compare descriptions with the next wrapper when the first has none', () => {
      // Given
      write('.claude/agents/alpha-agent.md', CLAUDE_WRAPPER.replace('description: "Alpha : agent de test"\n', ''))
      write('.cursor/rules/alpha-agent.mdc', CURSOR_WRAPPER.replace('Alpha : agent de test', 'Autre'))

      // When
      const problems = checkWrappers(ROOT, 'alpha-agent')

      // Then
      expect(problems).toEqual([
        ".claude/agents/alpha-agent.md : description absente ou vide. Renseignez la même description que les autres wrappers de l'agent.",
        ".cursor/rules/alpha-agent.mdc : description différente de celle de .codex/agents/alpha-agent.toml. Recopiez-la à l'identique : un agent a la même description dans tous les outils.",
      ])
    })
  })
})
