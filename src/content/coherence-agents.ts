import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import { isPersonaFile } from './agents.js'
import { isFile, listEntries, unterminatedFrontmatterProblem } from './coherence-shared.js'
import { hasUnterminatedFrontmatter, opensFrontmatter, parseFrontmatter } from './frontmatter.js'

export interface AgentsCheck {
  problems: string[]
  personas: number
}

interface Wrapper {
  tool: string
  dir: string
  extension: string
  layout: 'flat' | 'folder'
  format: 'yaml' | 'toml'
  requiresName: boolean
  guide: string
}

interface DescribedWrapper {
  path: string
  description: string
}

interface WrapperCheck {
  problems: string[]
  described?: DescribedWrapper
}

interface FoundWrapper {
  persona: string
  path: string
}

const GUIDES_DIR = 'examples/create-skill-or-agent/references'

const WRAPPERS: Wrapper[] = [
  {
    tool: 'Claude Code',
    dir: '.claude/agents',
    extension: '.md',
    layout: 'flat',
    format: 'yaml',
    requiresName: true,
    guide: 'how-use-agent-in-claude.md',
  },
  {
    tool: 'Codex CLI',
    dir: '.codex/agents',
    extension: '.toml',
    layout: 'flat',
    format: 'toml',
    requiresName: true,
    guide: 'how-use-agent-in-codex.md',
  },
  {
    tool: 'Cursor',
    dir: '.cursor/rules',
    extension: '.mdc',
    layout: 'flat',
    format: 'yaml',
    requiresName: false,
    guide: 'how-use-agent-in-cursor.md',
  },
  {
    tool: 'opencode',
    dir: '.opencode/agents',
    extension: '.md',
    layout: 'flat',
    format: 'yaml',
    requiresName: false,
    guide: 'how-use-agent-in-opencode.md',
  },
  {
    tool: 'Antigravity',
    dir: '.agents/agents',
    extension: '',
    layout: 'folder',
    format: 'yaml',
    requiresName: true,
    guide: 'how-use-agent-in-antigravity.md',
  },
]

const SYNCABLE_PERSONA_NAME = /^[A-Za-z0-9_-]+$/
const REQUIRED_SECTIONS = ['Périmètre', 'Hors périmètre', 'Processus', 'Contrat de sortie']
const PERSONA_REFERENCE = /\.agents\/([A-Za-z0-9_-]+)\.md/
const DEVELOPER_INSTRUCTIONS_BLOCK = /^developer_instructions\s*=\s*"""[\s\S]*?"""/m
const SYNC_FRONTMATTER = /^---\n[\s\S]*?\n---\n/
const SYNC_SCRIPTS_DIR = 'scripts/sync-agents'
const SYNCED_WRAPPERS_DIR = /^SRC="\$ROOT\/([^"]+)"$/m

export function checkAgents(root: string): AgentsCheck {
  const personas = listPersonas(root)
  return {
    problems: [
      ...checkWrappersMatchSyncScripts(root),
      ...personas.flatMap(persona => checkPersona(root, persona)),
      ...personas.flatMap(persona => checkWrappersOf(root, persona)),
      ...checkWrappersWithoutPersona(root, new Set(personas)),
    ],
    personas: personas.length,
  }
}

function checkWrappersMatchSyncScripts(root: string): string[] {
  const synced = listSyncedWrapperDirs(root)
  const checkedDirs = new Set(WRAPPERS.map(wrapper => wrapper.dir))
  const syncedDirs = new Set(synced.map(script => script.dir))

  return [
    ...synced
      .filter(script => !checkedDirs.has(script.dir))
      .map(
        script =>
          `${script.path} : installe les wrappers de ${script.dir}, que la vérification de cohérence ne connaît pas. Ajoutez cet outil à WRAPPERS dans src/content/coherence-agents.ts.`,
      ),
    ...WRAPPERS.filter(wrapper => !syncedDirs.has(wrapper.dir)).map(
      wrapper =>
        `src/content/coherence-agents.ts : l'outil ${wrapper.tool} (${wrapper.dir}) n'est installé par aucun script de ${SYNC_SCRIPTS_DIR}/. Retirez-le de WRAPPERS, ou ajoutez son script de synchronisation.`,
    ),
  ]
}

function listSyncedWrapperDirs(root: string): { path: string; dir: string }[] {
  return listEntries(join(root, SYNC_SCRIPTS_DIR), 'file')
    .filter(file => file.endsWith('.sh'))
    .flatMap(file => {
      const path = `${SYNC_SCRIPTS_DIR}/${file}`
      const dir = SYNCED_WRAPPERS_DIR.exec(readFileSync(join(root, path), 'utf-8'))?.[1]
      return dir === undefined ? [] : [{ path, dir }]
    })
}

function listPersonas(root: string): string[] {
  return readdirSync(join(root, '.agents'), { withFileTypes: true })
    .filter(isPersonaFile)
    .map(entry => entry.name.replace(/\.md$/, ''))
    .sort((a, b) => a.localeCompare(b))
}

function checkPersona(root: string, persona: string): string[] {
  const path = `.agents/${persona}.md`
  const raw = readFileSync(join(root, path), 'utf-8')
  const invalidName = `${path} : nom de persona invalide (lettres, chiffres, - et _ uniquement), scripts/sync-agents.sh ne la trouverait pas. Renommez le fichier.`
  const tripleApostrophe = `${path} : contient ''' (triple apostrophe), ce qui casse le wrapper Codex installé par scripts/sync-agents.sh. Remplacez ces apostrophes.`

  return [
    ...(SYNCABLE_PERSONA_NAME.test(persona) ? [] : [invalidName]),
    ...checkSyncableFrontmatter(path, raw),
    ...REQUIRED_SECTIONS.filter(section => !hasSection(raw, section)).map(
      section =>
        `${path} : section « ## ${section} » absente. Ajoutez-la : les wrappers demandent d'appliquer le Périmètre, le Hors périmètre, le Processus et le Contrat de sortie.`,
    ),
    ...(withoutSyncFrontmatter(raw).includes("'''") ? [tripleApostrophe] : []),
  ]
}

function checkSyncableFrontmatter(path: string, raw: string): string[] {
  if (!opensFrontmatter(raw)) {
    return []
  }
  if (raw.includes('\r\n')) {
    return [
      `${path} : fins de ligne Windows (CRLF), que scripts/sync-agents.sh ne reconnaît pas. Convertissez le fichier en fins de ligne Unix (LF).`,
    ]
  }
  if (hasUnterminatedFrontmatter(raw)) {
    return [unterminatedFrontmatterProblem(path)]
  }
  if (!SYNC_FRONTMATTER.test(raw)) {
    return [
      `${path} : le --- qui ferme l'en-tête n'est suivi d'aucun retour à la ligne, scripts/sync-agents.sh ne le reconnaîtrait pas. Ajoutez un retour à la ligne après ce ---.`,
    ]
  }

  return []
}

function withoutSyncFrontmatter(raw: string): string {
  return raw.replace(SYNC_FRONTMATTER, '')
}

function hasSection(markdown: string, title: string): boolean {
  return new RegExp(`^## ${title}[ \\t]*\\r?$`, 'm').test(markdown)
}

function checkWrappersOf(root: string, persona: string): string[] {
  const checks = WRAPPERS.map(wrapper => checkWrapper(root, wrapper, persona))
  const described = checks.flatMap(check => (check.described ? [check.described] : []))
  return [...checks.flatMap(check => check.problems), ...checkSameDescription(described)]
}

function checkWrapper(root: string, wrapper: Wrapper, persona: string): WrapperCheck {
  const path = wrapperPath(wrapper, persona)
  if (!isFile(join(root, path))) {
    return {
      problems: [
        `${path} : wrapper ${wrapper.tool} manquant pour la persona .agents/${persona}.md. Créez-le d'après ${guidePath(wrapper)}.`,
      ],
    }
  }

  const raw = readFileSync(join(root, path), 'utf-8')
  const headerProblems = checkWrapperHeader(wrapper, path, raw)
  const problems = [...headerProblems, ...checkPersonaReference(path, raw, persona)]
  const fieldsReadable = wrapper.format === 'toml' || headerProblems.length === 0
  if (!fieldsReadable) {
    return { problems }
  }

  const { name, description } = readWrapperFields(wrapper, raw)
  problems.push(...checkWrapperName(wrapper, path, name, persona))
  if (!description) {
    problems.push(
      `${path} : description absente ou vide. Renseignez la même description que les autres wrappers de l'agent.`,
    )
    return { problems }
  }

  return { problems, described: { path, description } }
}

function wrapperPath(wrapper: Wrapper, persona: string): string {
  return wrapper.layout === 'folder'
    ? `${wrapper.dir}/${persona}/agent.md`
    : `${wrapper.dir}/${persona}${wrapper.extension}`
}

function guidePath(wrapper: Wrapper): string {
  return `${GUIDES_DIR}/${wrapper.guide}`
}

function checkWrapperHeader(wrapper: Wrapper, path: string, raw: string): string[] {
  if (wrapper.format === 'toml') {
    return DEVELOPER_INSTRUCTIONS_BLOCK.test(raw)
      ? []
      : [
          `${path} : bloc developer_instructions = """ … """ introuvable, scripts/sync-agents.sh ne pourrait pas y insérer la persona. Rétablissez-le (voir ${guidePath(wrapper)}).`,
        ]
  }
  if (!opensFrontmatter(raw)) {
    return [
      `${path} : en-tête YAML absent, scripts/sync-agents.sh s'arrêterait. Commencez le fichier par un bloc --- contenant description (voir ${guidePath(wrapper)}).`,
    ]
  }

  return checkSyncableFrontmatter(path, raw)
}

function checkPersonaReference(path: string, raw: string, persona: string): string[] {
  const referenced = PERSONA_REFERENCE.exec(raw)?.[1]
  if (referenced === undefined) {
    return [
      `${path} : ne référence aucune persona, scripts/sync-agents.sh s'arrêterait. Ajoutez la consigne de lecture de .agents/${persona}.md.`,
    ]
  }
  if (referenced !== persona) {
    return [`${path} : référence .agents/${referenced}.md au lieu de .agents/${persona}.md. Corrigez le chemin.`]
  }

  return []
}

function readWrapperFields(wrapper: Wrapper, raw: string): { name?: string; description?: string } {
  if (wrapper.format === 'toml') {
    return { name: readTomlString(raw, 'name'), description: readTomlString(raw, 'description') }
  }

  const { data } = parseFrontmatter(raw)
  return { name: data.name, description: data.description }
}

function readTomlString(raw: string, key: string): string | undefined {
  return new RegExp(`^${key}\\s*=\\s*"(.*)"\\s*$`, 'm').exec(raw)?.[1]
}

function checkWrapperName(wrapper: Wrapper, path: string, name: string | undefined, persona: string): string[] {
  if (!wrapper.requiresName) {
    return []
  }

  const expected = wrapper.format === 'toml' ? `name = "${persona}"` : `name: ${persona}`
  if (!name) {
    return [`${path} : name absent. Ajoutez ${expected}.`]
  }
  if (name !== persona) {
    return [`${path} : name « ${name} » différent du nom du fichier « ${persona} ». Remplacez-le par ${expected}.`]
  }

  return []
}

function checkSameDescription(described: DescribedWrapper[]): string[] {
  const [reference, ...others] = described
  return others
    .filter(wrapper => wrapper.description !== reference.description)
    .map(
      wrapper =>
        `${wrapper.path} : description différente de celle de ${reference.path}. Recopiez-la à l'identique : un agent a la même description dans tous les outils.`,
    )
}

function checkWrappersWithoutPersona(root: string, personas: Set<string>): string[] {
  return WRAPPERS.flatMap(wrapper =>
    listWrappers(root, wrapper)
      .filter(found => !personas.has(found.persona))
      .map(
        found =>
          `${found.path} : aucune persona .agents/${found.persona}.md ne correspond à ce wrapper ${wrapper.tool}. Créez la persona ou supprimez le wrapper.`,
      ),
  )
}

function listWrappers(root: string, wrapper: Wrapper): FoundWrapper[] {
  const dir = join(root, wrapper.dir)
  if (wrapper.layout === 'folder') {
    return listEntries(dir, 'directory').map(persona => ({ persona, path: `${wrapper.dir}/${persona}/` }))
  }

  return listEntries(dir, 'file')
    .filter(file => file.endsWith(wrapper.extension))
    .map(file => ({ persona: file.slice(0, -wrapper.extension.length), path: `${wrapper.dir}/${file}` }))
}
