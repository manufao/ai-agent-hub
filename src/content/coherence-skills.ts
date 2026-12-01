import { lstatSync, readFileSync, readlinkSync } from 'fs'
import { isAbsolute, join, resolve } from 'path'
import { isFile, listEntries, unterminatedFrontmatterProblem } from './coherence-shared.js'
import { hasUnterminatedFrontmatter, opensFrontmatter, parseFrontmatter } from './frontmatter.js'

export interface SkillsCheck {
  problems: string[]
  skills: number
}

interface SkillFolder {
  category: string
  name: string
  dir: string
}

const SKILLS_DIR = '.agents/skills'
const CLAUDE_SKILLS_DIR = '.claude/skills'
const KEBAB_CASE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function checkSkills(root: string): SkillsCheck {
  const problems: string[] = []
  const installedByName = new Map<string, SkillFolder>()
  let skills = 0

  for (const folder of listSkillFolders(root)) {
    if (!isFile(join(root, folder.dir, 'SKILL.md'))) {
      problems.push(
        `${folder.dir}/ : dossier sans SKILL.md, le site et les outils l'ignorent. Ajoutez SKILL.md ou supprimez le dossier.`,
      )
      continue
    }

    skills++
    if (!KEBAB_CASE.test(folder.name)) {
      problems.push(
        `${folder.dir}/ : nom de skill invalide (kebab-case attendu : minuscules, chiffres et tirets). Renommez le dossier.`,
      )
    }

    const sameName = installedByName.get(folder.name)
    if (sameName) {
      problems.push(
        `${folder.dir}/ : nom déjà utilisé par ${sameName.dir}/. Les skills sont installés à plat (${CLAUDE_SKILLS_DIR}/${folder.name}) : renommez l'un des deux.`,
        ...checkSkillFile(root, folder),
      )
      continue
    }

    installedByName.set(folder.name, folder)
    problems.push(...checkSkillFile(root, folder), ...checkSkillLink(root, folder))
  }

  return { problems: [...problems, ...checkLinksWithoutSkill(root, installedByName)], skills }
}

function listSkillFolders(root: string): SkillFolder[] {
  return listEntries(join(root, SKILLS_DIR), 'directory').flatMap(category =>
    listEntries(join(root, SKILLS_DIR, category), 'directory').map(name => ({
      category,
      name,
      dir: `${SKILLS_DIR}/${category}/${name}`,
    })),
  )
}

function checkSkillFile(root: string, folder: SkillFolder): string[] {
  const path = `${folder.dir}/SKILL.md`
  const raw = readFileSync(join(root, path), 'utf-8')
  if (!opensFrontmatter(raw)) {
    return [`${path} : en-tête YAML absent. Commencez le fichier par un bloc --- contenant name et description.`]
  }
  if (hasUnterminatedFrontmatter(raw)) {
    return [unterminatedFrontmatterProblem(path)]
  }

  const { data } = parseFrontmatter(raw)
  return [...checkSkillName(path, data.name, folder.name), ...checkSkillDescription(path, data.description)]
}

function checkSkillName(path: string, name: string | undefined, folderName: string): string[] {
  if (!name) {
    return [`${path} : name absent. Ajoutez name: ${folderName}.`]
  }
  if (name !== folderName) {
    return [
      `${path} : name « ${name} » différent du nom du dossier « ${folderName} ». Remplacez-le par name: ${folderName}.`,
    ]
  }

  return []
}

function checkSkillDescription(path: string, description: string | undefined): string[] {
  return description
    ? []
    : [`${path} : description absente ou vide. Décrivez ce que fait le skill et quand l'utiliser.`]
}

function checkSkillLink(root: string, folder: SkillFolder): string[] {
  const link = `${CLAUDE_SKILLS_DIR}/${folder.name}`
  const target = `../../${folder.dir}`
  const stat = lstatSync(join(root, link), { throwIfNoEntry: false })
  if (!stat) {
    return [`${link} : lien symbolique manquant pour ${folder.dir}. Créez-le : ln -s ${target} ${link}`]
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
  if (resolve(root, CLAUDE_SKILLS_DIR, linked) !== resolve(root, folder.dir)) {
    return [`${link} : pointe vers ${linked} au lieu de ${target}. Recréez-le : ln -sfn ${target} ${link}`]
  }

  return []
}

function checkLinksWithoutSkill(root: string, installedByName: Map<string, SkillFolder>): string[] {
  return listEntries(join(root, CLAUDE_SKILLS_DIR), 'any')
    .filter(name => !installedByName.has(name))
    .map(
      name =>
        `${CLAUDE_SKILLS_DIR}/${name} : ne correspond à aucun skill de .agents/skills/ (lien cassé ou orphelin). Supprimez-le, ou créez le skill.`,
    )
}
