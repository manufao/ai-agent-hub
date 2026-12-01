import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { checkAgents } from './coherence-agents.js'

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

let root: string

function write(rel: string, content: string): void {
  const path = join(root, rel)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

function remove(rel: string): void {
  rmSync(join(root, rel), { recursive: true, force: true })
}

function writeSyncScripts(): void {
  write('scripts/sync-agents/common.sh', 'say() { echo "$@"; }\n')
  write('scripts/sync-agents/claude-code.sh', 'SRC="$ROOT/.claude/agents"\nEXT="md"\n')
  write('scripts/sync-agents/codex.sh', 'SRC="$ROOT/.codex/agents"\nEXT="toml"\n')
  write('scripts/sync-agents/cursor.sh', 'SRC="$ROOT/.cursor/rules"\nEXT="mdc"\n')
  write('scripts/sync-agents/opencode.sh', 'SRC="$ROOT/.opencode/agents"\nCONFIG_SRC="$ROOT/opencode.json"\n')
  write('scripts/sync-agents/antigravity.sh', 'SRC="$ROOT/.agents/agents"\n')
}

function writeCoherentAgent(): void {
  writeSyncScripts()
  write('.agents/README.md', '# Accueil\n')
  write('.agents/alpha-agent.md', PERSONA)
  write('.claude/agents/alpha-agent.md', CLAUDE_WRAPPER)
  write('.codex/agents/alpha-agent.toml', CODEX_WRAPPER)
  write('.cursor/rules/alpha-agent.mdc', CURSOR_WRAPPER)
  write('.opencode/agents/alpha-agent.md', OPENCODE_WRAPPER)
  write('.agents/agents/alpha-agent/agent.md', ANTIGRAVITY_WRAPPER)
}

function missingWrapper(wrapper: (typeof WRAPPERS)[number], persona: string): string {
  const path = wrapper.path.replace('<n>', persona)
  return `${path} : wrapper ${wrapper.tool} manquant pour la persona .agents/${persona}.md. Créez-le d'après ${GUIDES}/${wrapper.guide}.`
}

function wrapperWithoutPersona(path: string, persona: string, tool: string): string {
  return `${path} : aucune persona .agents/${persona}.md ne correspond à ce wrapper ${tool}. Créez la persona ou supprimez le wrapper.`
}

describe('checkAgents', () => {
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'coherence-agents-'))
    writeCoherentAgent()
  })

  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })

  it('reports nothing on a coherent agent, without counting README.md or .agents/agents/ as personas', () => {
    // When
    const report = checkAgents(root)

    // Then
    expect(report).toEqual({ problems: [], personas: 1 })
  })

  describe('tools', () => {
    it('reports a sync script whose wrappers the check does not know', () => {
      // Given
      write('scripts/sync-agents/zed.sh', 'SRC="$ROOT/.zed/agents"\n')

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        'scripts/sync-agents/zed.sh : installe les wrappers de .zed/agents, que la vérification de cohérence ne connaît pas. Ajoutez cet outil à WRAPPERS dans src/content/coherence-agents.ts.',
      ])
    })

    it('reports a checked tool that no sync script installs', () => {
      // Given
      remove('scripts/sync-agents/cursor.sh')

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        "src/content/coherence-agents.ts : l'outil Cursor (.cursor/rules) n'est installé par aucun script de scripts/sync-agents/. Retirez-le de WRAPPERS, ou ajoutez son script de synchronisation.",
      ])
    })
  })

  describe('personas', () => {
    it('reports an invalid persona name, then its missing wrappers', () => {
      // Given
      write('.agents/bad.name.md', PERSONA)

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        '.agents/bad.name.md : nom de persona invalide (lettres, chiffres, - et _ uniquement), scripts/sync-agents.sh ne la trouverait pas. Renommez le fichier.',
        ...WRAPPERS.map(wrapper => missingWrapper(wrapper, 'bad.name')),
      ])
    })

    it('reports a frontmatter that is never closed', () => {
      // Given
      write('.agents/alpha-agent.md', PERSONA.replace('order: 1\n---\n', 'order: 1\n'))

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        '.agents/alpha-agent.md : en-tête ouvert par --- mais jamais fermé. Ajoutez la ligne --- qui le ferme.',
      ])
    })

    it('reports a persona saved with Windows line endings', () => {
      // Given
      write('.agents/alpha-agent.md', PERSONA.replaceAll('\n', '\r\n'))

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        '.agents/alpha-agent.md : fins de ligne Windows (CRLF), que scripts/sync-agents.sh ne reconnaît pas. Convertissez le fichier en fins de ligne Unix (LF).',
      ])
    })

    it('reports a missing section', () => {
      // Given
      write('.agents/alpha-agent.md', PERSONA.replace('## Processus\n', ''))

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        ".agents/alpha-agent.md : section « ## Processus » absente. Ajoutez-la : les wrappers demandent d'appliquer le Périmètre, le Hors périmètre, le Processus et le Contrat de sortie.",
      ])
    })

    it('reports every missing section in order', () => {
      // Given
      write('.agents/alpha-agent.md', '# Alpha\n\nVous êtes **Alpha**.\n')

      // When / Then
      expect(checkAgents(root).problems).toEqual(
        ['Périmètre', 'Hors périmètre', 'Processus', 'Contrat de sortie'].map(
          section =>
            `.agents/alpha-agent.md : section « ## ${section} » absente. Ajoutez-la : les wrappers demandent d'appliquer le Périmètre, le Hors périmètre, le Processus et le Contrat de sortie.`,
        ),
      )
    })

    it('accepts a triple apostrophe in the frontmatter, which the sync strips', () => {
      // Given
      write('.agents/alpha-agent.md', PERSONA.replace('order: 1\n', "order: 1\nnote: '''\n"))

      // When / Then
      expect(checkAgents(root).problems).toEqual([])
    })

    it('reports a triple apostrophe in the persona body', () => {
      // Given
      write('.agents/alpha-agent.md', `${PERSONA}\nExemple : '''\n`)

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        ".agents/alpha-agent.md : contient ''' (triple apostrophe), ce qui casse le wrapper Codex installé par scripts/sync-agents.sh. Remplacez ces apostrophes.",
      ])
    })
  })

  describe('wrappers', () => {
    it('reports a folder in place of a wrapper as a missing wrapper', () => {
      // Given
      remove('.claude/agents/alpha-agent.md')
      mkdirSync(join(root, '.claude/agents/alpha-agent.md'))

      // When / Then
      expect(checkAgents(root).problems).toEqual([missingWrapper(WRAPPERS[0], 'alpha-agent')])
    })

    it('reports a YAML wrapper saved with Windows line endings, without reading its fields', () => {
      // Given
      write('.claude/agents/alpha-agent.md', CLAUDE_WRAPPER.replaceAll('\n', '\r\n'))

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        '.claude/agents/alpha-agent.md : fins de ligne Windows (CRLF), que scripts/sync-agents.sh ne reconnaît pas. Convertissez le fichier en fins de ligne Unix (LF).',
      ])
    })

    it('reports a YAML wrapper whose closing --- ends the file without a line break', () => {
      // Given
      write(
        '.opencode/agents/alpha-agent.md',
        '---\ndescription: "Alpha : voir .agents/alpha-agent.md"\nmode: subagent\n---',
      )

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        ".opencode/agents/alpha-agent.md : le --- qui ferme l'en-tête n'est suivi d'aucun retour à la ligne, scripts/sync-agents.sh ne le reconnaîtrait pas. Ajoutez un retour à la ligne après ce ---.",
      ])
    })

    it.each(WRAPPERS)('reports a missing $tool wrapper', wrapper => {
      // Given
      remove(wrapper.path.replace('<n>', 'alpha-agent'))

      // When / Then
      expect(checkAgents(root).problems).toEqual([missingWrapper(wrapper, 'alpha-agent')])
    })

    it('reports a missing wrapper when the tool folder is absent', () => {
      // Given
      remove('.cursor')

      // When / Then
      expect(checkAgents(root).problems).toEqual([missingWrapper(WRAPPERS[2], 'alpha-agent')])
    })

    it.each([
      { path: '.claude/agents/beta-agent.md', tool: 'Claude Code' },
      { path: '.codex/agents/beta-agent.toml', tool: 'Codex CLI' },
      { path: '.cursor/rules/beta-agent.mdc', tool: 'Cursor' },
      { path: '.opencode/agents/beta-agent.md', tool: 'opencode' },
      { path: '.agents/agents/beta-agent/', tool: 'Antigravity' },
    ])('reports a $tool wrapper without persona', ({ path, tool }) => {
      // Given
      write(path.endsWith('/') ? `${path}agent.md` : path, ANTIGRAVITY_WRAPPER)

      // When / Then
      expect(checkAgents(root).problems).toEqual([wrapperWithoutPersona(path, 'beta-agent', tool)])
    })

    it('ignores files that cannot be wrappers', () => {
      // Given
      write('.cursor/rules/notes.txt', 'Notes\n')
      write('.agents/agents/readme.md', '# Agents\n')

      // When / Then
      expect(checkAgents(root).problems).toEqual([])
    })

    it('reports the five wrappers of a deleted persona, in tool order', () => {
      // Given
      remove('.agents/alpha-agent.md')

      // When
      const report = checkAgents(root)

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

    it('reports a YAML wrapper without header, without reading its fields', () => {
      // Given
      write('.opencode/agents/alpha-agent.md', 'Lis et applique la persona définie dans `.agents/alpha-agent.md`.\n')

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        `.opencode/agents/alpha-agent.md : en-tête YAML absent, scripts/sync-agents.sh s'arrêterait. Commencez le fichier par un bloc --- contenant description (voir ${GUIDES}/how-use-agent-in-opencode.md).`,
      ])
    })

    it('reports a YAML wrapper whose header is never closed', () => {
      // Given
      write('.claude/agents/alpha-agent.md', CLAUDE_WRAPPER.replace('test"\n---\n', 'test"\n'))

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        '.claude/agents/alpha-agent.md : en-tête ouvert par --- mais jamais fermé. Ajoutez la ligne --- qui le ferme.',
      ])
    })

    it('reports a TOML wrapper without developer_instructions block', () => {
      // Given
      write(
        '.codex/agents/alpha-agent.toml',
        'name = "alpha-agent"\ndescription = "Alpha : agent de test"\n\nLis et applique la persona définie dans .agents/alpha-agent.md.\n',
      )

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        `.codex/agents/alpha-agent.toml : bloc developer_instructions = """ … """ introuvable, scripts/sync-agents.sh ne pourrait pas y insérer la persona. Rétablissez-le (voir ${GUIDES}/how-use-agent-in-codex.md).`,
      ])
    })

    it('reports a wrapper that references no persona', () => {
      // Given
      write('.cursor/rules/alpha-agent.mdc', CURSOR_WRAPPER.replace('@../../.agents/alpha-agent.md', 'Rien.'))

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        ".cursor/rules/alpha-agent.mdc : ne référence aucune persona, scripts/sync-agents.sh s'arrêterait. Ajoutez la consigne de lecture de .agents/alpha-agent.md.",
      ])
    })

    it('reports a wrapper that references another persona', () => {
      // Given
      write('.claude/agents/alpha-agent.md', CLAUDE_WRAPPER.replace('.agents/alpha-agent.md', '.agents/beta-agent.md'))

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        '.claude/agents/alpha-agent.md : référence .agents/beta-agent.md au lieu de .agents/alpha-agent.md. Corrigez le chemin.',
      ])
    })

    it('reports a missing name in a YAML wrapper', () => {
      // Given
      write('.agents/agents/alpha-agent/agent.md', ANTIGRAVITY_WRAPPER.replace('name: alpha-agent\n', ''))

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        '.agents/agents/alpha-agent/agent.md : name absent. Ajoutez name: alpha-agent.',
      ])
    })

    it('reports a missing name in a TOML wrapper', () => {
      // Given
      write('.codex/agents/alpha-agent.toml', CODEX_WRAPPER.replace('name = "alpha-agent"\n', ''))

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        '.codex/agents/alpha-agent.toml : name absent. Ajoutez name = "alpha-agent".',
      ])
    })

    it('reports a name that differs from the file name', () => {
      // Given
      write('.claude/agents/alpha-agent.md', CLAUDE_WRAPPER.replace('name: alpha-agent', 'name: alpha'))

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        '.claude/agents/alpha-agent.md : name « alpha » différent du nom du fichier « alpha-agent ». Remplacez-le par name: alpha-agent.',
      ])
    })

    it('reports an empty description, without comparing it', () => {
      // Given
      write('.opencode/agents/alpha-agent.md', OPENCODE_WRAPPER.replace('"Alpha : agent de test"', '""'))

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        ".opencode/agents/alpha-agent.md : description absente ou vide. Renseignez la même description que les autres wrappers de l'agent.",
      ])
    })

    it('reports a missing description in a TOML wrapper', () => {
      // Given
      write('.codex/agents/alpha-agent.toml', CODEX_WRAPPER.replace('description = "Alpha : agent de test"\n', ''))

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        ".codex/agents/alpha-agent.toml : description absente ou vide. Renseignez la même description que les autres wrappers de l'agent.",
      ])
    })

    it('reports a description that differs from the first wrapper', () => {
      // Given
      write('.cursor/rules/alpha-agent.mdc', CURSOR_WRAPPER.replace('Alpha : agent de test', 'Autre'))

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        ".cursor/rules/alpha-agent.mdc : description différente de celle de .claude/agents/alpha-agent.md. Recopiez-la à l'identique : un agent a la même description dans tous les outils.",
      ])
    })

    it('compares descriptions with the next wrapper when the first has none', () => {
      // Given
      write('.claude/agents/alpha-agent.md', CLAUDE_WRAPPER.replace('description: "Alpha : agent de test"\n', ''))
      write('.cursor/rules/alpha-agent.mdc', CURSOR_WRAPPER.replace('Alpha : agent de test', 'Autre'))

      // When / Then
      expect(checkAgents(root).problems).toEqual([
        ".claude/agents/alpha-agent.md : description absente ou vide. Renseignez la même description que les autres wrappers de l'agent.",
        ".cursor/rules/alpha-agent.mdc : description différente de celle de .codex/agents/alpha-agent.toml. Recopiez-la à l'identique : un agent a la même description dans tous les outils.",
      ])
    })
  })
})
