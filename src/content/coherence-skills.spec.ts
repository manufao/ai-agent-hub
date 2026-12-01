import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join, relative } from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { checkSkills } from './coherence-skills.js'

const SKILL = '---\nname: demo-skill\ndescription: "Skill de test"\n---\n\n# Démo\n'
const SKILL_PATH = '.agents/skills/ingenierie/demo-skill/SKILL.md'
const LINK = '.claude/skills/demo-skill'
const LINK_TARGET = '../../.agents/skills/ingenierie/demo-skill'

let root: string

function write(rel: string, content: string): void {
  const path = join(root, rel)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

function remove(rel: string): void {
  rmSync(join(root, rel), { recursive: true, force: true })
}

function link(target: string, rel: string): void {
  mkdirSync(dirname(join(root, rel)), { recursive: true })
  symlinkSync(target, join(root, rel))
}

function writeCoherentSkill(): void {
  write('.agents/skills/ingenierie/README.md', "Skills d'ingénierie\n")
  write(SKILL_PATH, SKILL)
  link(LINK_TARGET, LINK)
}

describe('checkSkills', () => {
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'coherence-skills-'))
    writeCoherentSkill()
  })

  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })

  it('reports nothing on a coherent skill and counts it', () => {
    // When
    const report = checkSkills(root)

    // Then
    expect(report).toEqual({ problems: [], skills: 1 })
  })

  it('accepts an empty category and extra files in a skill folder', () => {
    // Given
    write('.agents/skills/marketing/README.md', 'Marketing\n')
    write('.agents/skills/ingenierie/demo-skill/scripts/audit.mjs', '\n')
    write('.agents/skills/ingenierie/demo-skill/references/guide.md', '# Guide\n')

    // When / Then
    expect(checkSkills(root).problems).toEqual([])
  })

  it('reports nothing when there are no skills at all', () => {
    // Given
    remove('.agents/skills')
    remove('.claude/skills')

    // When
    const report = checkSkills(root)

    // Then
    expect(report).toEqual({ problems: [], skills: 0 })
  })

  describe('skill folders', () => {
    it('reports a skill folder without SKILL.md, and nothing else for it', () => {
      // Given
      mkdirSync(join(root, '.agents/skills/ingenierie/vide'))

      // When / Then
      expect(checkSkills(root).problems).toEqual([
        ".agents/skills/ingenierie/vide/ : dossier sans SKILL.md, le site et les outils l'ignorent. Ajoutez SKILL.md ou supprimez le dossier.",
      ])
    })

    it('reports a skill folder that is not in kebab-case', () => {
      // Given
      write('.agents/skills/ingenierie/Demo_Skill/SKILL.md', SKILL.replace('name: demo-skill', 'name: Demo_Skill'))
      link('../../.agents/skills/ingenierie/Demo_Skill', '.claude/skills/Demo_Skill')

      // When / Then
      expect(checkSkills(root).problems).toEqual([
        '.agents/skills/ingenierie/Demo_Skill/ : nom de skill invalide (kebab-case attendu : minuscules, chiffres et tirets). Renommez le dossier.',
      ])
    })

    it('reports a skill name already used in another category, and counts both', () => {
      // Given
      write('.agents/skills/productivite/demo-skill/SKILL.md', SKILL)

      // When
      const report = checkSkills(root)

      // Then
      expect(report).toEqual({
        problems: [
          ".agents/skills/productivite/demo-skill/ : nom déjà utilisé par .agents/skills/ingenierie/demo-skill/. Les skills sont installés à plat (.claude/skills/demo-skill) : renommez l'un des deux.",
        ],
        skills: 2,
      })
    })

    it('still checks the SKILL.md of a skill whose name is taken, but not its link', () => {
      // Given
      write('.agents/skills/productivite/demo-skill/SKILL.md', SKILL.replace('description: "Skill de test"\n', ''))

      // When / Then
      expect(checkSkills(root).problems).toEqual([
        ".agents/skills/productivite/demo-skill/ : nom déjà utilisé par .agents/skills/ingenierie/demo-skill/. Les skills sont installés à plat (.claude/skills/demo-skill) : renommez l'un des deux.",
        ".agents/skills/productivite/demo-skill/SKILL.md : description absente ou vide. Décrivez ce que fait le skill et quand l'utiliser.",
      ])
    })

    it('reports a folder named SKILL.md as a missing SKILL.md, and its link as orphan', () => {
      // Given
      remove(SKILL_PATH)
      mkdirSync(join(root, SKILL_PATH))

      // When / Then
      expect(checkSkills(root).problems).toEqual([
        ".agents/skills/ingenierie/demo-skill/ : dossier sans SKILL.md, le site et les outils l'ignorent. Ajoutez SKILL.md ou supprimez le dossier.",
        '.claude/skills/demo-skill : ne correspond à aucun skill de .agents/skills/ (lien cassé ou orphelin). Supprimez-le, ou créez le skill.',
      ])
    })
  })

  describe('SKILL.md', () => {
    it('reports a missing header, without reading its fields', () => {
      // Given
      write(SKILL_PATH, '# Démo\n')

      // When / Then
      expect(checkSkills(root).problems).toEqual([
        `${SKILL_PATH} : en-tête YAML absent. Commencez le fichier par un bloc --- contenant name et description.`,
      ])
    })

    it('reports a header that is never closed, without reading its fields', () => {
      // Given
      write(SKILL_PATH, '---\nname: demo-skill\n\n# Démo\n')

      // When / Then
      expect(checkSkills(root).problems).toEqual([
        `${SKILL_PATH} : en-tête ouvert par --- mais jamais fermé. Ajoutez la ligne --- qui le ferme.`,
      ])
    })

    it('reports a missing name', () => {
      // Given
      write(SKILL_PATH, SKILL.replace('name: demo-skill\n', ''))

      // When / Then
      expect(checkSkills(root).problems).toEqual([`${SKILL_PATH} : name absent. Ajoutez name: demo-skill.`])
    })

    it('reports a name that differs from the folder', () => {
      // Given
      write(SKILL_PATH, SKILL.replace('name: demo-skill', 'name: autre'))

      // When / Then
      expect(checkSkills(root).problems).toEqual([
        `${SKILL_PATH} : name « autre » différent du nom du dossier « demo-skill ». Remplacez-le par name: demo-skill.`,
      ])
    })

    it('reports a missing description', () => {
      // Given
      write(SKILL_PATH, SKILL.replace('description: "Skill de test"\n', ''))

      // When / Then
      expect(checkSkills(root).problems).toEqual([
        `${SKILL_PATH} : description absente ou vide. Décrivez ce que fait le skill et quand l'utiliser.`,
      ])
    })
  })

  describe('Claude Code links', () => {
    const missingLink = `${LINK} : lien symbolique manquant pour .agents/skills/ingenierie/demo-skill. Créez-le : ln -s ${LINK_TARGET} ${LINK}`

    it('reports a missing link', () => {
      // Given
      remove(LINK)

      // When / Then
      expect(checkSkills(root).problems).toEqual([missingLink])
    })

    it('reports a missing link when .claude/skills/ is absent', () => {
      // Given
      remove('.claude/skills')

      // When / Then
      expect(checkSkills(root).problems).toEqual([missingLink])
    })

    it('reports a folder in place of the link', () => {
      // Given
      remove(LINK)
      mkdirSync(join(root, LINK))

      // When / Then
      expect(checkSkills(root).problems).toEqual([
        `${LINK} : n'est pas un lien symbolique. Remplacez-le par un lien : ln -s ${LINK_TARGET} ${LINK}`,
      ])
    })

    it('reports an absolute link', () => {
      // Given
      const absoluteTarget = join(root, '.agents/skills/ingenierie/demo-skill')
      remove(LINK)
      link(absoluteTarget, LINK)

      // When / Then
      expect(checkSkills(root).problems).toEqual([
        `${LINK} : lien absolu (${absoluteTarget}), valable sur cette machine seulement. Recréez-le en relatif : ln -sfn ${LINK_TARGET} ${LINK}`,
      ])
    })

    it('reports a link to another folder', () => {
      // Given
      remove(LINK)
      link('../../.agents/skills/productivite/demo-skill', LINK)

      // When / Then
      expect(checkSkills(root).problems).toEqual([
        `${LINK} : pointe vers ../../.agents/skills/productivite/demo-skill au lieu de ${LINK_TARGET}. Recréez-le : ln -sfn ${LINK_TARGET} ${LINK}`,
      ])
    })

    it('accepts correct links when the root is given as a relative path', () => {
      // When
      const report = checkSkills(relative(process.cwd(), root))

      // Then
      expect(report).toEqual({ problems: [], skills: 1 })
    })

    it('accepts a link written with a trailing slash', () => {
      // Given
      remove(LINK)
      link(`${LINK_TARGET}/`, LINK)

      // When / Then
      expect(checkSkills(root).problems).toEqual([])
    })

    it('reports a broken link and a plain file that match no skill', () => {
      // Given
      link('../../.agents/skills/ingenierie/fantome', '.claude/skills/fantome')
      write('.claude/skills/notes.md', 'Notes\n')

      // When / Then
      expect(checkSkills(root).problems).toEqual([
        '.claude/skills/fantome : ne correspond à aucun skill de .agents/skills/ (lien cassé ou orphelin). Supprimez-le, ou créez le skill.',
        '.claude/skills/notes.md : ne correspond à aucun skill de .agents/skills/ (lien cassé ou orphelin). Supprimez-le, ou créez le skill.',
      ])
    })
  })
})
