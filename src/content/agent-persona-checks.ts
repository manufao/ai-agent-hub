import { readFileSync } from 'fs'
import { join } from 'path'

import { hasUnterminatedFrontmatter } from './frontmatter.js'
import { OPENS_FRONTMATTER, unterminatedFrontmatter } from './fs-entries.js'

const SECTIONS = ['Périmètre', 'Hors périmètre', 'Processus', 'Contrat de sortie']
const SYNC_FRONTMATTER = /^---\n[\s\S]*?\n---\n/

export function checkPersona(root: string, persona: string): string[] {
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

export function checkSyncFrontmatter(path: string, raw: string): string[] {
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
