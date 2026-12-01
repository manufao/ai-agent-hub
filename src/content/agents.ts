import { readdirSync, statSync, type Dirent } from 'fs'
import { agentFilePath, agentsDir, isSafeSegment } from './paths.js'
import { parseFrontmatter } from './frontmatter.js'
import { extractSummary, extractTitle } from './markdown.js'
import { readContentFile, skipUnreadable } from './read-file.js'

export interface AgentSummary {
  slug: string
  title: string
  description: string
  group: string
  groupTitle: string
  order: number
}

export interface Agent extends AgentSummary {
  content: string
}

const GROUPS = ['produit', 'architecture', 'qualite', 'livraison']

const GROUP_TITLES: Record<string, string> = {
  produit: 'Produit',
  architecture: 'Architecture et implémentation',
  qualite: 'Qualité et revue',
  livraison: 'Livraison',
}

const UNGROUPED = 'autres'
const UNORDERED = 999

export function groupTitle(group: string): string {
  return GROUP_TITLES[group] ?? group
}

function groupRank(group: string): number {
  const rank = GROUPS.indexOf(group)
  return rank === -1 ? GROUPS.length : rank
}

function readAgent(slug: string, raw: string): Agent {
  const { data, content } = parseFrontmatter(raw)
  const group = data.group ?? UNGROUPED
  return {
    slug,
    title: extractTitle(content, slug),
    description: extractSummary(content),
    group,
    groupTitle: groupTitle(group),
    order: Number.parseInt(data.order ?? '', 10) || UNORDERED,
    content,
  }
}

export function isPersonaFile(entry: Pick<Dirent, 'name' | 'isFile'>): boolean {
  return entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'README.md'
}

/**
 * Lists every agent persona directly under `.agents/` (flat `<slug>.md` files, README.md excluded),
 * grouped by the `group` frontmatter field and ordered by `order` inside each group.
 */
export function listAgents(): AgentSummary[] {
  return readdirSync(agentsDir, { withFileTypes: true })
    .filter(isPersonaFile)
    .map(entry => {
      const slug = entry.name.replace(/\.md$/, '')
      const filePath = agentFilePath(slug)
      return skipUnreadable(filePath, (): AgentSummary => {
        const agent = readAgent(slug, readContentFile(filePath))
        return {
          slug: agent.slug,
          title: agent.title,
          description: agent.description,
          group: agent.group,
          groupTitle: agent.groupTitle,
          order: agent.order,
        }
      })
    })
    .filter((agent): agent is AgentSummary => agent !== undefined)
    .sort((a, b) => groupRank(a.group) - groupRank(b.group) || a.order - b.order || a.title.localeCompare(b.title))
}

/** Reads a single agent persona by slug. Returns undefined for an unknown or unsafe slug. */
export function getAgent(slug: string): Agent | undefined {
  if (!isSafeSegment(slug) || slug === 'README') {
    return undefined
  }

  const filePath = agentFilePath(slug)
  if (!statSync(filePath, { throwIfNoEntry: false })?.isFile()) {
    return undefined
  }

  return readAgent(slug, readContentFile(filePath))
}
