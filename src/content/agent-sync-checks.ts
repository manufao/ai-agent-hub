import { readFileSync } from 'fs'
import { join } from 'path'

import { listEntries } from './fs-entries.js'
import { WRAPPERS } from './wrappers.js'

const SYNC_SCRIPTS_DIR = 'scripts/sync-agents'

export function checkSyncScripts(root: string): string[] {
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
          `${script.path} : installe les wrappers de ${script.dir}, que la vérification de cohérence ne connaît pas. Ajoutez cet outil à WRAPPERS dans src/content/wrappers.ts.`,
      ),
    ...WRAPPERS.filter(wrapper => !synced.some(script => script.dir === wrapper.dir)).map(
      wrapper =>
        `src/content/wrappers.ts : l'outil ${wrapper.tool} (${wrapper.dir}) n'est installé par aucun script de ${SYNC_SCRIPTS_DIR}/. Retirez-le de WRAPPERS, ou ajoutez son script de synchronisation.`,
    ),
  ]
}

export function checkWrappersWithoutPersona(root: string, personas: Set<string>): string[] {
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
