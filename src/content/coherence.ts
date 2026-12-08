import { lstatSync, readFileSync, readlinkSync } from 'fs'
import { isAbsolute, join, resolve } from 'path'

import { checkAgents } from './coherence-agents.js'
import { hasUnterminatedFrontmatter, parseFrontmatter } from './frontmatter.js'
import { isFile, listEntries, OPENS_FRONTMATTER, unterminatedFrontmatter } from './fs-entries.js'

export interface CoherenceReport {
  problems: string[]
  personas: number
  skills: number
}

const SKILLS_DIR = '.agents/skills'
const CLAUDE_SKILLS_DIR = '.claude/skills'

export function checkContentCoherence(root: string): CoherenceReport {
  const agents = checkAgents(root)
  const skills = checkSkills(root)
  return { problems: [...agents.problems, ...skills.problems], personas: agents.personas, skills: skills.skills }
}

export function checkSkills(root: string): { problems: string[]; skills: number } {
  const problems: string[] = []
  const installed = new Map<string, string>()
  let skills = 0

  for (const category of listEntries(join(root, SKILLS_DIR), 'directory')) {
    for (const name of listEntries(join(root, SKILLS_DIR, category), 'directory')) {
      const dir = `${SKILLS_DIR}/${category}/${name}`
      if (!isFile(join(root, dir, 'SKILL.md'))) {
        problems.push(
          `${dir}/ : dossier sans SKILL.md, le site et les outils l'ignorent. Ajoutez SKILL.md ou supprimez le dossier.`,
        )
        continue
      }

      skills++
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) {
        problems.push(
          `${dir}/ : nom de skill invalide (kebab-case attendu : minuscules, chiffres et tirets). Renommez le dossier.`,
        )
      }

      const sameName = installed.get(name)
      if (sameName) {
        problems.push(
          `${dir}/ : nom déjà utilisé par ${sameName}/. Les skills sont installés à plat (${CLAUDE_SKILLS_DIR}/${name}) : renommez l'un des deux.`,
          ...checkSkillFile(root, dir, name),
        )
        continue
      }

      installed.set(name, dir)
      problems.push(...checkSkillFile(root, dir, name), ...checkSkillLink(root, dir, name))
    }
  }

  for (const entry of listEntries(join(root, CLAUDE_SKILLS_DIR), 'any').filter(entry => !installed.has(entry))) {
    problems.push(
      `${CLAUDE_SKILLS_DIR}/${entry} : ne correspond à aucun skill de .agents/skills/ (lien cassé ou orphelin). Supprimez-le, ou créez le skill.`,
    )
  }

  return { problems, skills }
}

function checkSkillFile(root: string, dir: string, name: string): string[] {
  const path = `${dir}/SKILL.md`
  const raw = readFileSync(join(root, path), 'utf-8')
  if (!OPENS_FRONTMATTER.test(raw)) {
    return [`${path} : en-tête YAML absent. Commencez le fichier par un bloc --- contenant name et description.`]
  }
  if (hasUnterminatedFrontmatter(raw)) {
    return [unterminatedFrontmatter(path)]
  }

  const { data } = parseFrontmatter(raw)
  const problems: string[] = []
  if (!data.name) {
    problems.push(`${path} : name absent. Ajoutez name: ${name}.`)
  } else if (data.name !== name) {
    problems.push(
      `${path} : name « ${data.name} » différent du nom du dossier « ${name} ». Remplacez-le par name: ${name}.`,
    )
  }
  if (!data.description) {
    problems.push(`${path} : description absente ou vide. Décrivez ce que fait le skill et quand l'utiliser.`)
  }

  return problems
}

function checkSkillLink(root: string, dir: string, name: string): string[] {
  const link = `${CLAUDE_SKILLS_DIR}/${name}`
  const target = `../../${dir}`
  const stat = lstatSync(join(root, link), { throwIfNoEntry: false })
  if (!stat) {
    return [`${link} : lien symbolique manquant pour ${dir}. Créez-le : ln -s ${target} ${link}`]
  }
  if (!stat.isSymbolicLink()) {
    return [`${link} : n'est pas un lien symbolique. Remplacez-le par un lien : ln -s ${target} ${link}`]
  }

  const linked = readlinkSync(join(root, link))
  if (isAbsolute(linked)) {
    return [
      `${link} : lien absolu (${linked}), valable sur cette machine seulement. Recréez-le en relatif : ln -sfn ${target} ${link}`,
    ]
  }
  if (resolve(root, CLAUDE_SKILLS_DIR, linked) !== resolve(root, dir)) {
    return [`${link} : pointe vers ${linked} au lieu de ${target}. Recréez-le : ln -sfn ${target} ${link}`]
  }

  return []
}
