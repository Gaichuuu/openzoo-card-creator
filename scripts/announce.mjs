#!/usr/bin/env node

import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const STATE_FILE = join(ROOT, '.deploy-announced.json')
const SITE_URL = 'https://openzootcg.com'
const MAX_DESCRIPTION = 4000
const FALLBACK_COMMITS = 15

const TARGETS = {
  site: {
    title: (v) => `OpenZoo website v${v}`,
    author: 'Website updated',
    url: `${SITE_URL}/`,
    version: () => JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version,
    repo: () => ROOT,
  },
  play: {
    title: (v) => `OpenZoo Play alpha v${v}`,
    author: 'Play client updated',
    url: `${SITE_URL}/play/`,
    version: (buildDir) => {
      const html = readFileSync(join(buildDir, 'index.html'), 'utf8')
      const m = html.match(/GAME_VERSION\s*=\s*"([^"]+)"/)
      if (!m) throw new Error(`No GAME_VERSION in ${buildDir}/index.html`)
      return m[1]
    },
    repo: (buildDir) => git(buildDir, 'rev-parse', '--show-toplevel'),
  },
}

function git(cwd, ...args) {
  return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8' }).trim()
}

function readState() {
  return existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, 'utf8')) : {}
}

function draftPath(target) {
  return join(ROOT, `.deploy-announce-${target}.md`)
}

const VERSION_ONLY = /^v?\d+\.\d+\.\d+(:.*the version number.*)?$/i

function commitSubjects(repo, sinceCommit) {
  const range = sinceCommit ? [`${sinceCommit}..HEAD`] : ['-n', String(FALLBACK_COMMITS)]
  return git(repo, 'log', '--no-merges', '--format=%s', ...range)
    .split('\n')
    .filter((s) => s && !VERSION_ONLY.test(s))
}

function header(target, version, reviewed) {
  return `# openzoo-announce ${target} ${version} reviewed=${reviewed ? 'yes' : 'no'}`
}

function readDraft(target, version) {
  const path = draftPath(target)
  if (!existsSync(path)) return null
  const text = readFileSync(path, 'utf8')
  const first = text.split('\n', 1)[0]
  const m = first.match(/^# openzoo-announce (\S+) (\S+) reviewed=(yes|no)$/)
  if (!m || m[1] !== target || m[2] !== version) return null
  const body = text
    .split('\n')
    .filter((l) => !l.startsWith('#'))
    .join('\n')
    .trim()
  return { reviewed: m[3] === 'yes', body, text }
}

function editorCommand() {
  const configured = process.env.ANNOUNCE_EDITOR || process.env.VISUAL || process.env.EDITOR
  if (configured && configured !== 'true') return configured
  const hasCode = spawnSync('sh', ['-c', 'command -v code'], { stdio: 'ignore' }).status === 0
  return hasCode ? 'code --wait' : 'nano'
}

function context(target, buildDir) {
  const t = TARGETS[target]
  if (!t) throw new Error(`Unknown target "${target}" (site or play)`)
  const version = t.version(buildDir)
  const last = readState()[target]
  return { t, version, last, isNew: !last || last.version !== version, repo: t.repo(buildDir) }
}

function prepare(target, buildDir) {
  const { t, version, last, isNew, repo } = context(target, buildDir)
  if (!isNew) {
    console.log(`==> Discord: ${target} v${version} was already announced, no post.`)
    return
  }
  const path = draftPath(target)
  const existing = readDraft(target, version)
  if (!existing) {
    const subjects = commitSubjects(repo, last?.commit)
    const lines = [
      header(target, version, false),
      `# Discord post for ${t.title(version)} (${t.url})${last ? `, previously v${last.version}` : ''}.`,
      '# Edit the change list below; lines starting with # are ignored.',
      '# Save it empty to skip the post for this version.',
      '',
      ...subjects.map((s) => `- ${s}`),
      '',
    ]
    writeFileSync(path, lines.join('\n'))
  }
  if (!process.stdin.isTTY) {
    console.log(`==> Discord: no terminal to review the post. Edit ${path},`)
    console.log(`    then run: node scripts/announce.mjs now ${target}${buildDir ? ` "${buildDir}"` : ''}`)
    return
  }
  const editor = editorCommand()
  console.log(`==> Discord: review the v${version} change list (${editor}), save and close to continue...`)
  const r = spawnSync('sh', ['-c', `${editor} "$1"`, 'sh', path], { stdio: 'inherit' })
  if (r.status !== 0) throw new Error(`Editor exited with ${r.status}`)
  const draft = readFileSync(path, 'utf8').split('\n')
  draft[0] = header(target, version, true)
  writeFileSync(path, draft.join('\n'))
}

function webhookUrl() {
  if (process.env.DISCORD_WEBHOOK_URL) return process.env.DISCORD_WEBHOOK_URL
  const config = join(ROOT, 'api', 'config.php')
  if (!existsSync(config)) return ''
  const m = readFileSync(config, 'utf8').match(/'discord_webhook_url'\s*=>\s*'([^']+)'/)
  return m ? m[1] : ''
}

function markAnnounced(target, version, repo) {
  const state = readState()
  state[target] = { version, commit: git(repo, 'rev-parse', 'HEAD') }
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + '\n')
  const path = draftPath(target)
  if (existsSync(path)) unlinkSync(path)
}

async function post(target, buildDir) {
  const { t, version, last, isNew, repo } = context(target, buildDir)
  if (!isNew) return
  const draft = readDraft(target, version)
  if (!draft || !draft.reviewed) {
    console.log(`==> Discord: v${version} post not reviewed yet, skipped.`)
    console.log(`    Run: node scripts/announce.mjs now ${target}${buildDir ? ` "${buildDir}"` : ''}`)
    return
  }
  if (!draft.body) {
    console.log(`==> Discord: empty change list, v${version} marked announced without a post.`)
    markAnnounced(target, version, repo)
    return
  }
  const url = webhookUrl()
  if (!url) throw new Error('No webhook: set DISCORD_WEBHOOK_URL or add api/config.php')

  let description = draft.body
  if (description.length > MAX_DESCRIPTION) description = description.slice(0, MAX_DESCRIPTION - 3) + '...'
  const embed = {
    author: { name: t.author },
    title: t.title(version),
    url: t.url,
    description,
    color: 0xdaaa00,
    footer: { text: last ? `OpenZoo TCG · previously v${last.version}` : 'OpenZoo TCG' },
    timestamp: new Date().toISOString(),
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ embeds: [embed] }),
  })
  if (!res.ok) throw new Error(`Discord answered ${res.status}: ${await res.text()}`)
  markAnnounced(target, version, repo)
  console.log(`==> Discord: announced ${t.title(version)}.`)
}

const [cmd, target, buildDir = ''] = process.argv.slice(2)
try {
  if (cmd === 'prepare') prepare(target, buildDir)
  else if (cmd === 'post') await post(target, buildDir)
  else if (cmd === 'now') {
    prepare(target, buildDir)
    await post(target, buildDir)
  } else {
    console.error('Usage: node scripts/announce.mjs <prepare|post|now> <site|play> [buildDir]')
    process.exit(2)
  }
} catch (err) {
  console.error(`==> Discord announcement failed: ${err.message}`)
  process.exit(0)
}
