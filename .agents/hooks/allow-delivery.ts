/**
 * Hook PreToolUse de Claude Code, déclaré dans l'en-tête de courier-git
 * uniquement (.claude/agents/courier-git.md) : il ne s'exécute que pendant que
 * cet agent travaille. Node l'exécute directement (`node allow-delivery.ts`).
 *
 * Il autorise sans confirmation une liste fermée de commandes de livraison, que
 * le classifieur du mode auto refuse sinon à un sous-agent :
 *
 * - `git push [-u|--set-upstream] origin <branche>`, jamais vers main ou master
 * - `gh pr create` avec --base, --head, --title, --body, --draft, --fill
 * - `glab mr create` avec --title, --description, --target-branch,
 *   --source-branch, --yes, --draft, --fill, --squash-before-merge,
 *   --remove-source-branch
 *
 * Tout le reste (autre option, autre forme, caractère que le shell
 * interprète) ne reçoit aucune décision : les permissions habituelles
 * s'appliquent. La commande est découpée en mots selon une grammaire stricte :
 * mots simples en caractères sûrs, ou textes entre guillemets sans `$`, accent
 * grave, barre oblique inverse ni `!`, chacun formant un mot entier.
 */

import { fileURLToPath } from 'node:url'

export interface Word {
  value: string
  quoted: boolean
}

const SAFE_WORD = /^[A-Za-z0-9_./@:,+-][A-Za-z0-9_./@:,+=-]*$/
const SINGLE_QUOTED = /^'([^'\r\n]*)'/
const DOUBLE_QUOTED = /^"([^"$`\\!\r\n]*)"/
const BRANCH = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/
const PROTECTED_BRANCHES = new Set(['main', 'master', 'HEAD'])

/**
 * Découpe une commande en mots, ou renvoie null si un caractère sort de la
 * grammaire.
 */
export function splitWords(command: string): Word[] | null {
  const words: Word[] = []
  let rest = command.replace(/^[ \t]+/, '')
  while (rest !== '') {
    const quoted = SINGLE_QUOTED.exec(rest) ?? DOUBLE_QUOTED.exec(rest)
    let word: Word
    let length: number
    if (quoted) {
      word = { value: quoted[1], quoted: true }
      length = quoted[0].length
    } else {
      const bare = rest.split(/[ \t]/, 1)[0]
      if (!SAFE_WORD.test(bare)) {
        return null
      }
      word = { value: bare, quoted: false }
      length = bare.length
    }
    rest = rest.slice(length)
    // Un mot se termine par un blanc ou par la fin : pas de collage
    if (rest !== '' && !/^[ \t]/.test(rest)) {
      return null
    }
    words.push(word)
    rest = rest.replace(/^[ \t]+/, '')
  }
  return words
}

/** Nom de branche sûr : caractères simples, ni main, ni master. */
export function isDeliverableBranch(name: string): boolean {
  return (
    BRANCH.test(name) &&
    !PROTECTED_BRANCHES.has(name) &&
    !name.includes('..') &&
    !name.includes('//') &&
    !/[./]$/.test(name) &&
    !name.endsWith('.lock')
  )
}

function isBranchWord(word: Word | undefined): boolean {
  return word !== undefined && !word.quoted && isDeliverableBranch(word.value)
}

function isTextWord(word: Word | undefined): boolean {
  return word !== undefined && (word.quoted || !word.value.startsWith('-'))
}

function startsWith(words: Word[], ...prefix: string[]): boolean {
  return prefix.every(
    (part, index) => words[index] !== undefined && !words[index].quoted && words[index].value === part,
  )
}

function isAllowedPush(args: Word[]): boolean {
  const rest = args[0] && !args[0].quoted && ['-u', '--set-upstream'].includes(args[0].value) ? args.slice(1) : args
  return rest.length === 2 && startsWith(rest, 'origin') && isBranchWord(rest[1])
}

// base : branche cible (main permis) ; branch : branche livrée (jamais main)
type OptionKind = 'flag' | 'base' | 'branch' | 'text'

const VALUE_CHECKS: Record<Exclude<OptionKind, 'flag'>, (word: Word | undefined) => boolean> = {
  base: word => word !== undefined && !word.quoted && BRANCH.test(word.value),
  branch: isBranchWord,
  text: isTextWord,
}

function areAllowedOptions(args: Word[], options: Record<string, OptionKind>): boolean {
  for (let index = 0; index < args.length; index++) {
    const option = args[index]
    const kind = option.quoted ? undefined : options[option.value]
    if (kind === undefined) {
      return false
    }
    if (kind === 'flag') {
      continue
    }
    index++
    const value = args[index]
    if (!VALUE_CHECKS[kind](value)) {
      return false
    }
  }
  return true
}

const GH_PR_CREATE: Record<string, OptionKind> = {
  '--base': 'base',
  '-B': 'base',
  '--head': 'branch',
  '-H': 'branch',
  '--title': 'text',
  '-t': 'text',
  '--body': 'text',
  '-b': 'text',
  '--draft': 'flag',
  '-d': 'flag',
  '--fill': 'flag',
  '-f': 'flag',
}

const GLAB_MR_CREATE: Record<string, OptionKind> = {
  '--title': 'text',
  '-t': 'text',
  '--description': 'text',
  '-d': 'text',
  '--target-branch': 'base',
  '-b': 'base',
  '--source-branch': 'branch',
  '-s': 'branch',
  '--yes': 'flag',
  '-y': 'flag',
  '--draft': 'flag',
  '--fill': 'flag',
  '-f': 'flag',
  '--squash-before-merge': 'flag',
  '--remove-source-branch': 'flag',
}

/** Vrai si la commande est une commande de livraison de la liste fermée. */
export function isAllowedDelivery(command: string): boolean {
  const words = splitWords(command)
  if (!words) {
    return false
  }
  if (startsWith(words, 'git', 'push')) {
    return isAllowedPush(words.slice(2))
  }
  if (startsWith(words, 'gh', 'pr', 'create')) {
    return areAllowedOptions(words.slice(3), GH_PR_CREATE)
  }
  if (startsWith(words, 'glab', 'mr', 'create')) {
    return areAllowedOptions(words.slice(3), GLAB_MR_CREATE)
  }
  return false
}

/**
 * Réponse du hook à l'entrée JSON de Claude Code : la décision allow, ou une
 * chaîne vide (aucune décision).
 */
export function decide(input: string): string {
  let command: unknown
  try {
    const payload = JSON.parse(input) as { tool_name?: unknown; tool_input?: { command?: unknown } }
    command = payload.tool_name === 'Bash' ? payload.tool_input?.command : undefined
  } catch {
    return ''
  }
  if (typeof command !== 'string' || !isAllowedDelivery(command)) {
    return ''
  }
  return JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'allow',
      permissionDecisionReason: 'Commande de livraison autorisée pour courier-git',
    },
  })
}

/* v8 ignore start -- point d'entrée, couvert par le test qui lance node */
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let input = ''
  process.stdin.setEncoding('utf8')
  process.stdin.on('data', (chunk: string) => (input += chunk))
  process.stdin.on('end', () => process.stdout.write(decide(input)))
}
/* v8 ignore stop */
