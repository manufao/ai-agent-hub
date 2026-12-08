import { readFileSync } from 'fs'
import { join } from 'path'

import { checkSyncFrontmatter } from './agent-persona-checks.js'
import { parseFrontmatter } from './frontmatter.js'
import { isFile, OPENS_FRONTMATTER } from './fs-entries.js'
import { WRAPPERS } from './wrappers.js'

const PERSONA_REFERENCE = /\.agents\/([A-Za-z0-9_-]+)\.md/
const DEVELOPER_INSTRUCTIONS = /^developer_instructions\s*=\s*"""[\s\S]*?"""/m

export function checkWrappers(root: string, persona: string): string[] {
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
