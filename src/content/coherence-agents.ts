import { existsSync, readdirSync, readFileSync, statSync } from 'fs'
import { join } from 'path'
import { hasUnterminatedFrontmatter, parseFrontmatter } from './frontmatter.js'

const WRAPPERS = [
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

const SECTIONS = ['Périmètre', 'Hors périmètre', 'Processus', 'Contrat de sortie']
const PERSONA_REFERENCE = /\.agents\/([A-Za-z0-9_-]+)\.md/
const DEVELOPER_INSTRUCTIONS = /^developer_instructions\s*=\s*"""[\s\S]*?"""/m
const SYNC_FRONTMATTER = /^---\n[\s\S]*?\n---\n/
const SYNC_SCRIPTS_DIR = 'scripts/sync-agents'
export const OPENS_FRONTMATTER = /^---\r?\n/

export function listEntries(dir: string, kind: 'file' | 'directory' | 'any'): string[] {
  if (!existsSync(dir)) {
    return []
  }

  return readdirSync(dir, { withFileTypes: true })
    .filter(entry => kind === 'any' || (kind === 'file' ? entry.isFile() : entry.isDirectory()))
    .map(entry => entry.name)
    .sort((a, b) => a.localeCompare(b))
}

export function isFile(path: string): boolean {
  return statSync(path, { throwIfNoEntry: false })?.isFile() === true
}

export function unterminatedFrontmatter(path: string): string {
  return `${path} : en-tête ouvert par --- mais jamais fermé. Ajoutez la ligne --- qui le ferme.`
}

export function checkAgents(root: string): { problems: string[]; personas: number } {
  const personas = readdirSync(join(root, '.agents'), { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'README.md')
    .map(entry => entry.name.replace(/\.md$/, ''))
    .sort((a, b) => a.localeCompare(b))

  return {
    problems: [
      ...checkSyncScripts(root),
      ...personas.flatMap(persona => checkPersona(root, persona)),
      ...personas.flatMap(persona => checkWrappers(root, persona)),
      ...checkWrappersWithoutPersona(root, new Set(personas)),
    ],
    personas: personas.length,
  }
}

function checkSyncScripts(root: string): string[] {
  const synced = listEntries(join(root, SYNC_SCRIPTS_DIR), 'file')
    .filter(file => file.endsWith('.sh'))
    .flatMap(file => {
      const dir = /^SRC="\$ROOT\/([^"]+)"$/m.exec(readFileSync(join(root, SYNC_SCRIPTS_DIR, file), 'utf-8'))?.[1]
      return dir === undefined ? [] : [{ path: `${SYNC_SCRIPTS_DIR}/${file}`, dir }]
    })

  return [
    ...synced
      .filter(script => !WRAPPERS.some(wrapper => wrapper.dir === script.dir))
      .map(
        script =>
          `${script.path} : installe les wrappers de ${script.dir}, que la vérification de cohérence ne connaît pas. Ajoutez cet outil à WRAPPERS dans src/content/coherence-agents.ts.`,
      ),
    ...WRAPPERS.filter(wrapper => !synced.some(script => script.dir === wrapper.dir)).map(
      wrapper =>
        `src/content/coherence-agents.ts : l'outil ${wrapper.tool} (${wrapper.dir}) n'est installé par aucun script de ${SYNC_SCRIPTS_DIR}/. Retirez-le de WRAPPERS, ou ajoutez son script de synchronisation.`,
    ),
  ]
}

function checkPersona(root: string, persona: string): string[] {
  const path = `.agents/${persona}.md`
  const raw = readFileSync(join(root, path), 'utf-8')
  return [
    ...(/^[A-Za-z0-9_-]+$/.test(persona)
      ? []
      : [
          `${path} : nom de persona invalide (lettres, chiffres, - et _ uniquement), scripts/sync-agents.sh ne la trouverait pas. Renommez le fichier.`,
        ]),
    ...(OPENS_FRONTMATTER.test(raw) ? checkSyncFrontmatter(path, raw) : []),
    ...SECTIONS.filter(section => !new RegExp(`^## ${section}[ \\t]*\\r?$`, 'm').test(raw)).map(
      section =>
        `${path} : section « ## ${section} » absente. Ajoutez-la : les wrappers demandent d'appliquer le Périmètre, le Hors périmètre, le Processus et le Contrat de sortie.`,
    ),
    ...(raw.replace(SYNC_FRONTMATTER, '').includes("'''")
      ? [
          `${path} : contient ''' (triple apostrophe), ce qui casse le wrapper Codex installé par scripts/sync-agents.sh. Remplacez ces apostrophes.`,
        ]
      : []),
  ]
}

function checkSyncFrontmatter(path: string, raw: string): string[] {
  if (raw.includes('\r\n')) {
    return [
      `${path} : fins de ligne Windows (CRLF), que scripts/sync-agents.sh ne reconnaît pas. Convertissez le fichier en fins de ligne Unix (LF).`,
    ]
  }
  if (hasUnterminatedFrontmatter(raw)) {
    return [unterminatedFrontmatter(path)]
  }
  if (!SYNC_FRONTMATTER.test(raw)) {
    return [
      `${path} : le --- qui ferme l'en-tête n'est suivi d'aucun retour à la ligne, scripts/sync-agents.sh ne le reconnaîtrait pas. Ajoutez un retour à la ligne après ce ---.`,
    ]
  }

  return []
}

function checkWrappers(root: string, persona: string): string[] {
  const problems: string[] = []
  const described: { path: string; description: string }[] = []

  for (const wrapper of WRAPPERS) {
    const path = `${wrapper.dir}/${persona}${wrapper.suffix}`
    const guide = `examples/create-skill-or-agent/references/how-use-agent-in-${wrapper.guide}.md`
    if (!isFile(join(root, path))) {
      problems.push(
        `${path} : wrapper ${wrapper.tool} manquant pour la persona .agents/${persona}.md. Créez-le d'après ${guide}.`,
      )
      continue
    }

    const raw = readFileSync(join(root, path), 'utf-8')
    let headerProblems: string[]
    if (wrapper.toml) {
      headerProblems = DEVELOPER_INSTRUCTIONS.test(raw)
        ? []
        : [
            `${path} : bloc developer_instructions = """ … """ introuvable, scripts/sync-agents.sh ne pourrait pas y insérer la persona. Rétablissez-le (voir ${guide}).`,
          ]
    } else if (OPENS_FRONTMATTER.test(raw)) {
      headerProblems = checkSyncFrontmatter(path, raw)
    } else {
      headerProblems = [
        `${path} : en-tête YAML absent, scripts/sync-agents.sh s'arrêterait. Commencez le fichier par un bloc --- contenant description (voir ${guide}).`,
      ]
    }
    problems.push(...headerProblems)

    const referenced = PERSONA_REFERENCE.exec(raw)?.[1]
    if (referenced === undefined) {
      problems.push(
        `${path} : ne référence aucune persona, scripts/sync-agents.sh s'arrêterait. Ajoutez la consigne de lecture de .agents/${persona}.md.`,
      )
    } else if (referenced !== persona) {
      problems.push(
        `${path} : référence .agents/${referenced}.md au lieu de .agents/${persona}.md. Corrigez le chemin.`,
      )
    }
    if (!wrapper.toml && headerProblems.length > 0) {
      continue
    }

    const fields: { name?: string; description?: string } = wrapper.toml
      ? { name: readTomlString(raw, 'name'), description: readTomlString(raw, 'description') }
      : parseFrontmatter(raw).data
    const expectedName = wrapper.toml ? `name = "${persona}"` : `name: ${persona}`
    if (wrapper.needsName && !fields.name) {
      problems.push(`${path} : name absent. Ajoutez ${expectedName}.`)
    } else if (wrapper.needsName && fields.name !== persona) {
      problems.push(
        `${path} : name « ${fields.name} » différent du nom du fichier « ${persona} ». Remplacez-le par ${expectedName}.`,
      )
    }
    if (fields.description) {
      described.push({ path, description: fields.description })
    } else {
      problems.push(
        `${path} : description absente ou vide. Renseignez la même description que les autres wrappers de l'agent.`,
      )
    }
  }

  const [reference, ...others] = described
  for (const other of others.filter(wrapper => wrapper.description !== reference.description)) {
    problems.push(
      `${other.path} : description différente de celle de ${reference.path}. Recopiez-la à l'identique : un agent a la même description dans tous les outils.`,
    )
  }

  return problems
}

function readTomlString(raw: string, key: string): string | undefined {
  return new RegExp(`^${key}\\s*=\\s*"(.*)"\\s*$`, 'm').exec(raw)?.[1]
}

function checkWrappersWithoutPersona(root: string, personas: Set<string>): string[] {
  return WRAPPERS.flatMap(wrapper => {
    const dir = join(root, wrapper.dir)
    const found = wrapper.suffix.startsWith('/')
      ? listEntries(dir, 'directory').map(name => ({ persona: name, path: `${wrapper.dir}/${name}/` }))
      : listEntries(dir, 'file')
          .filter(file => file.endsWith(wrapper.suffix))
          .map(file => ({ persona: file.slice(0, -wrapper.suffix.length), path: `${wrapper.dir}/${file}` }))

    return found
      .filter(wrapperFound => !personas.has(wrapperFound.persona))
      .map(
        wrapperFound =>
          `${wrapperFound.path} : aucune persona .agents/${wrapperFound.persona}.md ne correspond à ce wrapper ${wrapper.tool}. Créez la persona ou supprimez le wrapper.`,
      )
  })
}
