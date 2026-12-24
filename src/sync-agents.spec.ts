/**
 * Test suite for scripts/sync-agents.sh
 */

import { spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { rootDir } from './content/paths.js'

const AGENT_NAMES = ['alpha', 'beta']
const SKILL_NAMES = ['skill-a', 'skill-b']
const created: string[] = []

function write(path: string, content: string): void {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  created.push(dir)
  return dir
}

function makeHub(): string {
  const hub = makeTempDir('sync-hub-')
  mkdirSync(join(hub, 'scripts'), { recursive: true })
  cpSync(join(rootDir, 'scripts/sync-agents.sh'), join(hub, 'scripts/sync-agents.sh'))
  cpSync(join(rootDir, 'scripts/sync-agents'), join(hub, 'scripts/sync-agents'), { recursive: true })
  for (const name of AGENT_NAMES) {
    const title = name.charAt(0).toUpperCase() + name.slice(1)
    const wrapper = `---\nname: ${name}\ndescription: test\n---\n\nLis et applique la persona définie dans \`.agents/${name}.md\`. Respecte exactement son Périmètre.\n`
    write(join(hub, `.agents/${name}.md`), `---\ngroup: test\n---\n\n# ${title}\n\nPersona ${name}.\n`)
    write(join(hub, `.claude/agents/${name}.md`), wrapper)
    write(join(hub, `.opencode/agents/${name}.md`), wrapper)
    write(join(hub, `.agents/agents/${name}/agent.md`), wrapper)
    write(
      join(hub, `.codex/agents/${name}.toml`),
      `name = "${name}"\ndeveloper_instructions = """\nLis et applique la persona définie dans .agents/${name}.md.\n"""\n`,
    )
    write(
      join(hub, `.cursor/rules/${name}.mdc`),
      `---\ndescription: test\nalwaysApply: false\n---\n\n@../../.agents/${name}.md\n`,
    )
  }
  write(join(hub, '.cursor/hooks.json'), '{"version": 1, "hooks": {}}')
  for (const name of SKILL_NAMES) {
    write(join(hub, `.agents/skills/cat/${name}/SKILL.md`), `---\nname: ${name}\ndescription: test\n---\n`)
  }
  write(join(hub, 'opencode.json'), '{"provider": {}, "agent": {}}')
  return hub
}

function makeHome(): string {
  const home = makeTempDir('sync-home-')
  for (const dir of ['.claude', '.codex', '.config/opencode', '.gemini']) {
    mkdirSync(join(home, dir), { recursive: true })
  }
  return home
}

function testEnv(home: string): NodeJS.ProcessEnv {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
  return {
    ...env,
    HOME: home,
    XDG_STATE_HOME: join(home, '.local/state'),
    PATH: `/usr/bin:/bin:${dirname(process.execPath)}`,
  }
}

function run(hub: string, home: string, args: string[]) {
  const result = spawnSync('bash', [join(hub, 'scripts/sync-agents.sh'), ...args], {
    encoding: 'utf8',
    env: testEnv(home),
  })
  return { status: result.status, stdout: result.stdout, stderr: result.stderr }
}

function removeAgentFromHub(hub: string, name: string): void {
  for (const path of [
    `.agents/${name}.md`,
    `.claude/agents/${name}.md`,
    `.opencode/agents/${name}.md`,
    `.codex/agents/${name}.toml`,
    `.cursor/rules/${name}.mdc`,
    `.agents/agents/${name}`,
  ]) {
    rmSync(join(hub, path), { recursive: true, force: true })
  }
}

function manifestPath(home: string, name: string): string {
  return join(home, '.local/state/ai-agent-hub', `${name}.manifest`)
}

function listDir(path: string): string[] {
  return existsSync(path) ? readdirSync(path) : []
}

afterEach(() => {
  for (const dir of created.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('sync-agents.sh', { timeout: 20_000 }, () => {
  it('installs agents and skill links for claude-code', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()

    // When
    const result = run(hub, home, ['claude-code'])

    // Then
    expect(result.status).toBe(0)
    const alpha = readFileSync(join(home, '.claude/agents/alpha.md'), 'utf8')
    expect(alpha.startsWith('---\nname: alpha\n')).toBe(true)
    expect(alpha).toContain('# Alpha')
    expect(existsSync(join(home, '.claude/agents/beta.md'))).toBe(true)
    expect(readlinkSync(join(home, '.claude/skills/skill-a'))).toBe(join(hub, '.agents/skills/cat/skill-a'))
  })

  it('writes nothing with --dry-run', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()

    // When
    const result = run(hub, home, ['--dry-run', 'claude-code'])

    // Then
    expect(result.status).toBe(0)
    expect(listDir(join(home, '.claude/agents'))).toEqual([])
    expect(listDir(join(home, '.claude/skills'))).toEqual([])
    const lines = result.stdout.split('\n').filter(line => line !== '')
    expect(lines.length).toBeGreaterThan(0)
    for (const line of lines) {
      expect(line.startsWith('[dry-run]')).toBe(true)
    }
  })

  it('does not replace an existing real skill folder', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()
    mkdirSync(join(home, '.claude/skills/skill-a'), { recursive: true })

    // When
    const result = run(hub, home, ['claude-code'])

    // Then
    expect(lstatSync(join(home, '.claude/skills/skill-a')).isSymbolicLink()).toBe(false)
    expect(result.stderr).toContain("n'est pas un lien : ignoré")
  })

  it('installs antigravity and codex agents', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()

    // When
    const antigravity = run(hub, home, ['antigravity'])
    const codex = run(hub, home, ['codex'])

    // Then
    expect(antigravity.status).toBe(0)
    expect(existsSync(join(home, '.gemini/config/agents/alpha/agent.md'))).toBe(true)
    expect(codex.status).toBe(0)
    expect(readFileSync(join(home, '.codex/agents/alpha.toml'), 'utf8')).toContain("developer_instructions = '''")
  })

  it('installs cursor rules and skill links in the project', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()
    const project = makeTempDir('sync-project-')

    // When
    const result = run(hub, home, ['cursor', project])

    // Then
    expect(result.status).toBe(0)
    expect(existsSync(join(project, '.cursor/rules/alpha.mdc'))).toBe(true)
    expect(lstatSync(join(project, '.agents/skills/skill-a')).isSymbolicLink()).toBe(true)
  })

  it('rejects an unknown tool', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()

    // When
    const result = run(hub, home, ['../x'])

    // Then
    expect(result.status).toBe(1)
  })

  it('rejects an option placed after the tool', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()

    // When
    const result = run(hub, home, ['claude-code', '--dry-run'])

    // Then
    expect(result.status).toBe(1)
    expect(result.stderr).toContain("Option placée après l'outil")
    expect(listDir(join(home, '.claude/agents'))).toEqual([])
  })

  it('rejects a project argument for a tool other than cursor', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()

    // When
    const result = run(hub, home, ['claude-code', tmpdir()])

    // Then
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('Argument en trop')
  })

  it('rejects more than two arguments', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()
    const project = makeTempDir('sync-project-')

    // When
    const result = run(hub, home, ['cursor', project, 'extra'])

    // Then
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('Arguments en trop')
  })

  it('records the installed agents in a manifest', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()

    // When
    run(hub, home, ['claude-code'])

    // Then
    const manifest = readFileSync(manifestPath(home, 'claude-code'), 'utf8')
    expect(manifest).toContain(`root=${hub}`)
    expect(manifest).toMatch(/^agent=\d+ alpha\.md$/m)
    expect(manifest).toMatch(/^agent=\d+ beta\.md$/m)
  })

  it('keeps an agent removed from the hub in the manifest without --prune', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()
    run(hub, home, ['claude-code'])
    removeAgentFromHub(hub, 'beta')

    // When
    run(hub, home, ['claude-code'])

    // Then
    const manifest = readFileSync(manifestPath(home, 'claude-code'), 'utf8')
    expect(manifest).toMatch(/^agent=\d+ beta\.md$/m)
  })

  it('writes one manifest per cursor project', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()
    const first = makeTempDir('sync-project-')
    const second = makeTempDir('sync-project-')

    // When
    run(hub, home, ['cursor', first])
    run(hub, home, ['cursor', second])

    // Then
    const manifests = readdirSync(join(home, '.local/state/ai-agent-hub')).filter(file =>
      /^cursor-.*\.manifest$/.test(file),
    )
    expect(manifests).toHaveLength(2)
    const contents = manifests.map(file => readFileSync(join(home, '.local/state/ai-agent-hub', file), 'utf8'))
    expect(contents.some(content => content.includes(`project=${first}`))).toBe(true)
    expect(contents.some(content => content.includes(`project=${second}`))).toBe(true)
  })

  it('writes no manifest with --dry-run', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()

    // When
    run(hub, home, ['--dry-run', 'claude-code'])

    // Then
    expect(existsSync(join(home, '.local/state'))).toBe(false)
  })

  it('prunes an agent removed from the hub and keeps the others', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()
    run(hub, home, ['claude-code'])
    removeAgentFromHub(hub, 'beta')

    // When
    const result = run(hub, home, ['--prune', 'claude-code'])

    // Then
    expect(result.status).toBe(0)
    expect(existsSync(join(home, '.claude/agents/beta.md'))).toBe(false)
    expect(existsSync(join(home, '.claude/agents/alpha.md'))).toBe(true)
    expect(readFileSync(manifestPath(home, 'claude-code'), 'utf8')).not.toContain('beta.md')
  })

  it('prunes the broken link of a renamed skill', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()
    run(hub, home, ['claude-code'])
    renameSync(join(hub, '.agents/skills/cat/skill-b'), join(hub, '.agents/skills/cat/skill-c'))

    // When
    const result = run(hub, home, ['--prune', 'claude-code'])

    // Then
    expect(result.status).toBe(0)
    expect(listDir(join(home, '.claude/skills')).sort()).toEqual(['skill-a', 'skill-c'])
  })

  it('never touches what the sync did not install', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()
    const elsewhere = makeTempDir('sync-elsewhere-')
    run(hub, home, ['claude-code'])
    mkdirSync(join(home, '.claude/skills/fc-commit'))
    symlinkSync(elsewhere, join(home, '.claude/skills/ext'))
    writeFileSync(join(home, '.claude/skills/notes'), 'notes')
    writeFileSync(join(home, '.claude/agents/perso.md'), 'perso')

    // When
    const result = run(hub, home, ['--prune', 'claude-code'])

    // Then
    expect(result.status).toBe(0)
    expect(existsSync(join(home, '.claude/skills/fc-commit'))).toBe(true)
    expect(lstatSync(join(home, '.claude/skills/ext')).isSymbolicLink()).toBe(true)
    expect(existsSync(join(home, '.claude/skills/notes'))).toBe(true)
    expect(readFileSync(join(home, '.claude/agents/perso.md'), 'utf8')).toBe('perso')
  })

  it('removes nothing with --dry-run --prune', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()
    run(hub, home, ['claude-code'])
    rmSync(join(hub, '.agents/skills/cat/skill-b'), { recursive: true })
    const before = readFileSync(manifestPath(home, 'claude-code'), 'utf8')

    // When
    const result = run(hub, home, ['--dry-run', '--prune', 'claude-code'])

    // Then
    expect(lstatSync(join(home, '.claude/skills/skill-b')).isSymbolicLink()).toBe(true)
    expect(result.stdout).toContain('[dry-run] supprimé skill')
    expect(readFileSync(manifestPath(home, 'claude-code'), 'utf8')).toBe(before)
  })

  it('warns about obsolete items without --prune', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()
    run(hub, home, ['claude-code'])
    rmSync(join(hub, '.agents/skills/cat/skill-b'), { recursive: true })

    // When
    const result = run(hub, home, ['claude-code'])

    // Then
    expect(result.stderr).toContain('relancer avec --prune')
    expect(lstatSync(join(home, '.claude/skills/skill-b')).isSymbolicLink()).toBe(true)
  })

  it('prunes an antigravity agent folder', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()
    run(hub, home, ['antigravity'])
    removeAgentFromHub(hub, 'beta')

    // When
    const result = run(hub, home, ['--prune', 'antigravity'])

    // Then
    expect(result.status).toBe(0)
    expect(existsSync(join(home, '.gemini/config/agents/beta'))).toBe(false)
    expect(existsSync(join(home, '.gemini/config/agents/alpha/agent.md'))).toBe(true)
  })

  it('ignores a tampered manifest entry', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()
    run(hub, home, ['claude-code'])
    writeFileSync(join(home, 'evil.md'), 'evil')
    const manifest = manifestPath(home, 'claude-code')
    writeFileSync(manifest, `${readFileSync(manifest, 'utf8')}agent=1 ../../evil.md\n`)

    // When
    const result = run(hub, home, ['--prune', 'claude-code'])

    // Then
    expect(result.status).toBe(0)
    expect(readFileSync(join(home, 'evil.md'), 'utf8')).toBe('evil')
  })

  it('prunes a link of a moved hub through the root kept in the manifest', () => {
    // Given
    const hubA = makeHub()
    const hubB = makeTempDir('sync-hub-')
    const home = makeHome()
    run(hubA, home, ['claude-code'])
    cpSync(hubA, hubB, { recursive: true })
    rmSync(join(hubB, '.agents/skills/cat/skill-b'), { recursive: true })

    // When
    run(hubB, home, ['claude-code'])
    const kept = readFileSync(manifestPath(home, 'claude-code'), 'utf8')
    const result = run(hubB, home, ['--prune', 'claude-code'])

    // Then
    expect(kept).toContain(`root=${hubA}`)
    expect(result.status).toBe(0)
    expect(listDir(join(home, '.claude/skills'))).toEqual(['skill-a'])
  })

  it('keeps an agent modified since the install', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()
    run(hub, home, ['claude-code'])
    writeFileSync(
      join(home, '.claude/agents/beta.md'),
      `${readFileSync(join(home, '.claude/agents/beta.md'), 'utf8')}\nperso\n`,
    )
    removeAgentFromHub(hub, 'beta')

    // When
    const result = run(hub, home, ['--prune', 'claude-code'])

    // Then
    expect(existsSync(join(home, '.claude/agents/beta.md'))).toBe(true)
    expect(result.stderr).toContain("modifié depuis l'installation : conservé")
  })

  it('refuses the roots of the manifest that are too broad', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()
    run(hub, home, ['claude-code'])
    write(join(home, '.agents/skills/cat/x/SKILL.md'), 'x')
    symlinkSync(join(home, '.agents/skills/cat/x'), join(home, '.claude/skills/x'))
    const manifest = manifestPath(home, 'claude-code')
    writeFileSync(manifest, `${readFileSync(manifest, 'utf8')}root=${home}\nroot=/\nroot=relatif\n`)

    // When
    const result = run(hub, home, ['--prune', 'claude-code'])

    // Then
    expect(result.status).toBe(0)
    expect(lstatSync(join(home, '.claude/skills/x')).isSymbolicLink()).toBe(true)
  })

  it('prunes only the cursor project that is targeted', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()
    const first = makeTempDir('sync-project-')
    const second = makeTempDir('sync-project-')
    run(hub, home, ['cursor', first])
    run(hub, home, ['cursor', second])
    removeAgentFromHub(hub, 'beta')

    // When
    const result = run(hub, home, ['--prune', 'cursor', second])

    // Then
    expect(result.status).toBe(0)
    expect(existsSync(join(second, '.cursor/rules/beta.mdc'))).toBe(false)
    expect(existsSync(join(first, '.cursor/rules/beta.mdc'))).toBe(true)
  })

  it('refuses to prune when the hub has no skill', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()
    run(hub, home, ['claude-code'])
    rmSync(join(hub, '.agents/skills/cat'), { recursive: true })

    // When
    const result = run(hub, home, ['--prune', 'claude-code'])

    // Then
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('dépôt vide ou incomplet')
    expect(listDir(join(home, '.claude/skills')).sort()).toEqual(['skill-a', 'skill-b'])
  })

  it('prunes a shared skill link for codex and opencode', () => {
    // Given
    const hub = makeHub()
    const home = makeHome()
    run(hub, home, ['codex'])
    run(hub, home, ['opencode'])
    rmSync(join(hub, '.agents/skills/cat/skill-b'), { recursive: true })

    // When
    const result = run(hub, home, ['--prune', 'codex'])

    // Then
    expect(result.status).toBe(0)
    expect(listDir(join(home, '.agents/skills'))).toEqual(['skill-a'])
  })
})
