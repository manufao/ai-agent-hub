import { existsSync, readdirSync, statSync } from 'fs'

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
