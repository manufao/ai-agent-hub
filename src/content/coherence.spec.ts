import { existsSync, lstatSync, type PathLike, readdirSync, readFileSync, readlinkSync, statSync } from 'fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { checkContentCoherence, checkSkills } from './coherence.js'
import { checkAgents } from './coherence-agents.js'

vi.mock('fs', () => ({
  existsSync: vi.fn(),
  lstatSync: vi.fn(),
  readdirSync: vi.fn(),
  readFileSync: vi.fn(),
  readlinkSync: vi.fn(),
  statSync: vi.fn(),
}))
vi.mock('./coherence-agents.js', async importOriginal => ({
  ...(await importOriginal<typeof import('./coherence-agents.js')>()),
  checkAgents: vi.fn(),
}))

const existsSyncMock = vi.mocked(existsSync)
const lstatSyncMock = vi.mocked(lstatSync)
const readdirSyncMock = vi.mocked(readdirSync)
const readFileSyncMock = vi.mocked(readFileSync)
const readlinkSyncMock = vi.mocked(readlinkSync)
const statSyncMock = vi.mocked(statSync)
const checkAgentsMock = vi.mocked(checkAgents)

const ROOT = '/repo'
const SKILL = '---\nname: demo-skill\ndescription: "Skill de test"\n---\n\n# Démo\n'
const SKILL_PATH = '.agents/skills/ingenierie/demo-skill/SKILL.md'
const LINK = '.claude/skills/demo-skill'
const LINK_TARGET = '../../.agents/skills/ingenierie/demo-skill'
const MISSING_LINK = `${LINK} : lien symbolique manquant pour .agents/skills/ingenierie/demo-skill. Créez-le : ln -s ${LINK_TARGET} ${LINK}`

type Entry = { kind: 'file'; content: string } | { kind: 'dir' } | { kind: 'link'; target: string }

let entries: Map<string, Entry>

function relativePath(path: PathLike): string {
  return String(path).replace(/^\/?repo\/?/, '')
}

function add(path: string, entry: Entry): void {
  const parts = path.split('/')
  parts.slice(0, -1).forEach((_, index) => entries.set(parts.slice(0, index + 1).join('/'), { kind: 'dir' }))
  entries.set(path, entry)
}

function write(path: string, content: string): void {
  add(path, { kind: 'file', content })
}

function link(target: string, path: string): void {
  add(path, { kind: 'link', target })
}

function remove(path: string): void {
  ;[...entries.keys()].filter(key => key === path || key.startsWith(`${path}/`)).forEach(key => entries.delete(key))
}

describe('coherence', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.restoreAllMocks()
    entries = new Map()
    write('.agents/skills/ingenierie/README.md', "Skills d'ingénierie\n")
    write(SKILL_PATH, SKILL)
    link(LINK_TARGET, LINK)

    existsSyncMock.mockImplementation(path => entries.has(relativePath(path)))
    statSyncMock.mockImplementation(((path: PathLike) => {
      const entry = entries.get(relativePath(path))
      return entry && { isFile: () => entry.kind === 'file' }
    }) as unknown as typeof statSync)
    lstatSyncMock.mockImplementation(((path: PathLike) => {
      const entry = entries.get(relativePath(path))
      return entry && { isSymbolicLink: () => entry.kind === 'link' }
    }) as unknown as typeof lstatSync)
    readlinkSyncMock.mockImplementation(((path: PathLike) => {
      const entry = entries.get(relativePath(path))
      return entry?.kind === 'link' ? entry.target : undefined
    }) as unknown as typeof readlinkSync)
    readFileSyncMock.mockImplementation(((path: PathLike) => {
      const entry = entries.get(relativePath(path))
      return entry?.kind === 'file' ? entry.content : undefined
    }) as unknown as typeof readFileSync)
    readdirSyncMock.mockImplementation(((path: PathLike) => {
      const dir = relativePath(path)
      return [...entries.entries()]
        .filter(([key]) => key.startsWith(`${dir}/`) && !key.slice(dir.length + 1).includes('/'))
        .map(([key, entry]) => ({
          name: key.slice(dir.length + 1),
          isFile: () => entry.kind === 'file',
          isDirectory: () => entry.kind === 'dir',
        }))
    }) as unknown as typeof readdirSync)
  })

  describe('checkContentCoherence', () => {
    it('should list agent problems before skill problems with both counts', () => {
      // Given
      checkAgentsMock.mockReturnValueOnce({ problems: ['agent'], personas: 2 })
      remove(LINK)

      // When
      const report = checkContentCoherence(ROOT)

      // Then
      expect(report).toEqual({ problems: ['agent', MISSING_LINK], personas: 2, skills: 1 })
      expect(checkAgentsMock).toHaveBeenCalledExactlyOnceWith(ROOT)
    })
  })

  describe('checkSkills', () => {
    it('should report nothing and count the skill when it is coherent', () => {
      // When
      const report = checkSkills(ROOT)

      // Then
      expect(report).toEqual({ problems: [], skills: 1 })
    })

    it('should accept an empty category and extra files in a skill folder', () => {
      // Given
      write('.agents/skills/marketing/README.md', 'Marketing\n')
      write('.agents/skills/ingenierie/demo-skill/scripts/audit.mjs', '\n')
      write('.agents/skills/ingenierie/demo-skill/references/guide.md', '# Guide\n')

      // When
      const { problems } = checkSkills(ROOT)

      // Then
      expect(problems).toEqual([])
    })

    it('should report nothing and count no skill when there are no skills at all', () => {
      // Given
      remove('.agents/skills')
      remove('.claude/skills')

      // When
      const report = checkSkills(ROOT)

      // Then
      expect(report).toEqual({ problems: [], skills: 0 })
    })

    it('should report a skill folder without SKILL.md and nothing else for it', () => {
      // Given
      add('.agents/skills/ingenierie/vide', { kind: 'dir' })

      // When
      const { problems } = checkSkills(ROOT)

      // Then
      expect(problems).toEqual([
        ".agents/skills/ingenierie/vide/ : dossier sans SKILL.md, le site et les outils l'ignorent. Ajoutez SKILL.md ou supprimez le dossier.",
      ])
    })

    it('should report a folder named SKILL.md as a missing SKILL.md and its link as orphan', () => {
      // Given
      remove(SKILL_PATH)
      add(SKILL_PATH, { kind: 'dir' })

      // When
      const { problems } = checkSkills(ROOT)

      // Then
      expect(problems).toEqual([
        ".agents/skills/ingenierie/demo-skill/ : dossier sans SKILL.md, le site et les outils l'ignorent. Ajoutez SKILL.md ou supprimez le dossier.",
        '.claude/skills/demo-skill : ne correspond à aucun skill de .agents/skills/ (lien cassé ou orphelin). Supprimez-le, ou créez le skill.',
      ])
    })

    it('should report a skill folder that is not in kebab-case', () => {
      // Given
      write('.agents/skills/ingenierie/Demo_Skill/SKILL.md', SKILL.replace('name: demo-skill', 'name: Demo_Skill'))
      link('../../.agents/skills/ingenierie/Demo_Skill', '.claude/skills/Demo_Skill')

      // When
      const { problems } = checkSkills(ROOT)

      // Then
      expect(problems).toEqual([
        '.agents/skills/ingenierie/Demo_Skill/ : nom de skill invalide (kebab-case attendu : minuscules, chiffres et tirets). Renommez le dossier.',
      ])
    })

    it('should report a skill name already used in another category and still check its SKILL.md', () => {
      // Given
      write('.agents/skills/productivite/demo-skill/SKILL.md', SKILL.replace('description: "Skill de test"\n', ''))

      // When
      const report = checkSkills(ROOT)

      // Then
      expect(report).toEqual({
        problems: [
          ".agents/skills/productivite/demo-skill/ : nom déjà utilisé par .agents/skills/ingenierie/demo-skill/. Les skills sont installés à plat (.claude/skills/demo-skill) : renommez l'un des deux.",
          ".agents/skills/productivite/demo-skill/SKILL.md : description absente ou vide. Décrivez ce que fait le skill et quand l'utiliser.",
        ],
        skills: 2,
      })
    })

    it('should report a SKILL.md without header and skip its fields', () => {
      // Given
      write(SKILL_PATH, '# Démo\n')

      // When
      const { problems } = checkSkills(ROOT)

      // Then
      expect(problems).toEqual([
        `${SKILL_PATH} : en-tête YAML absent. Commencez le fichier par un bloc --- contenant name et description.`,
      ])
    })

    it('should report a SKILL.md when its header is never closed', () => {
      // Given
      write(SKILL_PATH, '---\nname: demo-skill\n\n# Démo\n')

      // When
      const { problems } = checkSkills(ROOT)

      // Then
      expect(problems).toEqual([
        `${SKILL_PATH} : en-tête ouvert par --- mais jamais fermé. Ajoutez la ligne --- qui le ferme.`,
      ])
    })

    it('should report a SKILL.md without name', () => {
      // Given
      write(SKILL_PATH, SKILL.replace('name: demo-skill\n', ''))

      // When
      const { problems } = checkSkills(ROOT)

      // Then
      expect(problems).toEqual([`${SKILL_PATH} : name absent. Ajoutez name: demo-skill.`])
    })

    it('should report a SKILL.md name that differs from the folder', () => {
      // Given
      write(SKILL_PATH, SKILL.replace('name: demo-skill', 'name: autre'))

      // When
      const { problems } = checkSkills(ROOT)

      // Then
      expect(problems).toEqual([
        `${SKILL_PATH} : name « autre » différent du nom du dossier « demo-skill ». Remplacez-le par name: demo-skill.`,
      ])
    })

    it('should report a SKILL.md without description', () => {
      // Given
      write(SKILL_PATH, SKILL.replace('description: "Skill de test"\n', ''))

      // When
      const { problems } = checkSkills(ROOT)

      // Then
      expect(problems).toEqual([
        `${SKILL_PATH} : description absente ou vide. Décrivez ce que fait le skill et quand l'utiliser.`,
      ])
    })

    it('should report a missing link', () => {
      // Given
      remove(LINK)

      // When
      const { problems } = checkSkills(ROOT)

      // Then
      expect(problems).toEqual([MISSING_LINK])
    })

    it('should report a missing link when .claude/skills/ is absent', () => {
      // Given
      remove('.claude/skills')

      // When
      const { problems } = checkSkills(ROOT)

      // Then
      expect(problems).toEqual([MISSING_LINK])
    })

    it('should report a folder in place of the link', () => {
      // Given
      remove(LINK)
      add(LINK, { kind: 'dir' })

      // When
      const { problems } = checkSkills(ROOT)

      // Then
      expect(problems).toEqual([
        `${LINK} : n'est pas un lien symbolique. Remplacez-le par un lien : ln -s ${LINK_TARGET} ${LINK}`,
      ])
    })

    it('should report an absolute link', () => {
      // Given
      link('/repo/.agents/skills/ingenierie/demo-skill', LINK)

      // When
      const { problems } = checkSkills(ROOT)

      // Then
      expect(problems).toEqual([
        `${LINK} : lien absolu (/repo/.agents/skills/ingenierie/demo-skill), valable sur cette machine seulement. Recréez-le en relatif : ln -sfn ${LINK_TARGET} ${LINK}`,
      ])
    })

    it('should report a link to another folder', () => {
      // Given
      link('../../.agents/skills/productivite/demo-skill', LINK)

      // When
      const { problems } = checkSkills(ROOT)

      // Then
      expect(problems).toEqual([
        `${LINK} : pointe vers ../../.agents/skills/productivite/demo-skill au lieu de ${LINK_TARGET}. Recréez-le : ln -sfn ${LINK_TARGET} ${LINK}`,
      ])
    })

    it('should accept correct links when the root is a relative path', () => {
      // When
      const report = checkSkills('repo')

      // Then
      expect(report).toEqual({ problems: [], skills: 1 })
    })

    it('should accept a link written with a trailing slash', () => {
      // Given
      link(`${LINK_TARGET}/`, LINK)

      // When
      const { problems } = checkSkills(ROOT)

      // Then
      expect(problems).toEqual([])
    })

    it('should report a broken link and a plain file that match no skill', () => {
      // Given
      link('../../.agents/skills/ingenierie/fantome', '.claude/skills/fantome')
      write('.claude/skills/notes.md', 'Notes\n')

      // When
      const { problems } = checkSkills(ROOT)

      // Then
      expect(problems).toEqual([
        '.claude/skills/fantome : ne correspond à aucun skill de .agents/skills/ (lien cassé ou orphelin). Supprimez-le, ou créez le skill.',
        '.claude/skills/notes.md : ne correspond à aucun skill de .agents/skills/ (lien cassé ou orphelin). Supprimez-le, ou créez le skill.',
      ])
    })
  })
})
