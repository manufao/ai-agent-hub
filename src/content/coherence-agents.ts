import { readdirSync } from 'fs'
import { join } from 'path'

import { checkPersona } from './agent-persona-checks.js'
import { checkSyncScripts, checkWrappersWithoutPersona } from './agent-sync-checks.js'
import { checkWrappers } from './agent-wrapper-checks.js'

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
