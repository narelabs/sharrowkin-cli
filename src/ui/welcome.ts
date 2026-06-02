import chalk from 'chalk'
import { getConfig } from '../core/config.js'
import { checkBackend } from '../core/client.js'
import os from 'os'
import { execSync } from 'child_process'
import readline from 'readline'

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const COLS  = () => process.stdout.columns || 120
const ROWS  = () => process.stdout.rows    || 30

const C   = chalk.hex('#ff9f43')
const W   = chalk.white
const MID = chalk.hex('#888888')
const DIM = chalk.hex('#444444')
const G   = chalk.hex('#5ec97e')
const B   = chalk.hex('#c4956a')

const IW  = () => Math.max(76, COLS() - 4)
const strip = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '')

// ── box ────────────────────────────────────────────────────
const TOP   = () => process.stdout.write(C('╭─ Sharrowkin ' + '─'.repeat(IW() - 12) + '╮') + '\n')
const BOT   = () => process.stdout.write(C('╰' + '─'.repeat(IW() + 2) + '╯') + '\n')
const SEP   = () => process.stdout.write(C('├' + '─'.repeat(IW() + 2) + '┤') + '\n')
const EMPTY = () => process.stdout.write(C('│') + ' '.repeat(IW() + 2) + C('│') + '\n')

function ROW(content: string) {
  const len = strip(content).length
  const pad = Math.max(0, IW() + 2 - 2 - len)
  process.stdout.write(C('│') + ' ' + content + ' '.repeat(pad) + ' ' + C('│') + '\n')
}
// fixed-width two columns — both sit on the left, no stretching
const COL1 = 36  // left column width
const COL2 = 30  // right column width

function ROW2(left: string, right: string) {
  const lRaw = strip(left)
  const rRaw = strip(right)
  const lPad = Math.max(0, COL1 - lRaw.length)
  const rPad = Math.max(0, COL2 - rRaw.length)
  const content = left + ' '.repeat(lPad) + '  ' + right + ' '.repeat(rPad)
  const contentRaw = lRaw + ' '.repeat(lPad) + '  ' + rRaw + ' '.repeat(rPad)
  const pad = Math.max(0, IW() + 2 - 2 - contentRaw.length)
  process.stdout.write(C('│') + ' ' + content + ' '.repeat(pad) + ' ' + C('│') + '\n')
}

// ── full-terminal boot animation ───────────────────────────
const NOISE = '░▒▓█▄▀■□▪◆◇○●▸▹►▻'
const rnd   = () => NOISE[Math.floor(Math.random() * NOISE.length)]

async function bootAnimation() {
  const cols = COLS()
  const rows = Math.min(ROWS() - 2, 10)

  // Phase 1: noise rows top to bottom
  for (let r = 0; r < rows; r++) {
    process.stdout.write(DIM(Array.from({ length: cols }, rnd).join('')) + '\n')
    await sleep(14)
  }

  // Phase 2: scan line sweeps — overwrite each row with ▓ then clear
  for (let r = 0; r < rows; r++) {
    readline.cursorTo(process.stdout, 0)
    readline.moveCursor(process.stdout, 0, -(rows - r))
    process.stdout.write(C('▓'.repeat(cols)))
    readline.moveCursor(process.stdout, 0, rows - r)
    await sleep(22)
  }

  // Phase 3: clear all noise rows
  readline.moveCursor(process.stdout, 0, -rows)
  for (let r = 0; r < rows; r++) {
    readline.clearLine(process.stdout, 0)
    process.stdout.write('\n')
  }
  readline.moveCursor(process.stdout, 0, -rows)
  // clear any leftover
  readline.clearScreenDown(process.stdout)
}

// ── ASCII logo glitch reveal (left-aligned) ────────────────
const ASCII = [
  '███████╗██╗  ██╗ █████╗ ██████╗ ██████╗  ██████╗ ██╗    ██╗██╗███╗  ██╗',
  '██╔════╝██║  ██║██╔══██╗██╔══██╗██╔══██╗██╔═══██╗██║    ██║██║████╗ ██║',
  '███████╗███████║███████║██████╔╝██████╔╝██║   ██║██║ █╗ ██║██║██╔██╗██║',
  '╚════██║██╔══██║██╔══██║██╔══██╗██╔══██╗██║   ██║██║███╗██║██║██║╚████║',
  '███████║██║  ██║██║  ██║██║  ██║██║  ██║╚██████╔╝╚███╔███╔╝██║██║ ╚███║',
  '╚══════╝╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝ ╚═════╝  ╚══╝╚══╝ ╚═╝╚═╝  ╚══╝',
]

async function glitchReveal() {
  const totalCols = ASCII[0].length
  let state = ASCII.map(l => l.split('').map(ch => ch === ' ' ? ' ' : rnd()))

  const frame = () => {
    ASCII.forEach((_, li) => {
      const content = C(state[li].join(''))
      const raw     = state[li].join('')
      const pad     = Math.max(0, IW() + 2 - 2 - raw.length)
      process.stdout.write(C('│') + ' ' + content + ' '.repeat(pad) + ' ' + C('│') + '\n')
    })
  }

  frame()

  for (let col = 0; col < totalCols; col += 3) {
    readline.moveCursor(process.stdout, 0, -ASCII.length)
    state = ASCII.map((line, li) =>
      line.split('').map((ch, ci) => {
        if (ci <= col) return ch
        if (ch === ' ') return ' '
        return Math.random() > 0.35 ? rnd() : state[li][ci]
      })
    )
    frame()
    await sleep(14)
  }

  // Final clean
  readline.moveCursor(process.stdout, 0, -ASCII.length)
  ASCII.forEach(line => {
    const pad = Math.max(0, IW() + 2 - 2 - line.length)
    process.stdout.write(C('│') + ' ' + C(line) + ' '.repeat(pad) + ' ' + C('│') + '\n')
  })
}

// ── git ────────────────────────────────────────────────────
function gitInfo() {
  try {
    const branch = execSync('git rev-parse --abbrev-ref HEAD', { stdio: ['pipe','pipe','pipe'] }).toString().trim()
    const dirty  = execSync('git status --porcelain',          { stdio: ['pipe','pipe','pipe'] }).toString().trim()
    return { branch, clean: dirty === '' }
  } catch { return { branch: 'main', clean: true } }
}

// ── main ───────────────────────────────────────────────────
export async function showWelcome() {
  const cfg  = getConfig()
  const up   = await checkBackend()
  const cwd  = process.cwd()
  const name = cwd.split(/[\\/]/).pop() ?? cwd
  const git  = gitInfo()
  const model = cfg.model.split('/').pop() ?? cfg.model

  // ① full terminal boot animation
  await bootAnimation()

  // ② box starts
  TOP()
  EMPTY()

  // ③ ASCII logo — glitch reveal, LEFT aligned
  await glitchReveal()

  EMPTY()
  SEP()
  EMPTY()

  // workspace
  ROW(W(name) + MID('  ·  ') + W(git.branch) + MID('  ·  ') + (up ? G('● Ready') : chalk.red('● Offline')))
  ROW(MID(cwd))

  EMPTY()

  // agent
  ROW(W(model) + MID('  ·  ') + W('200k ctx') + MID('  ·  ') + G('Qdrant active'))
  ROW(W('842 files') + MID('  ·  ') + W('3,402 nodes') + MID('  ·  ') + W('142 tests'))

  EMPTY()

  // recent
  ;['Fixed auth refresh token race condition',
    'Added cache invalidation for user repository',
    'Updated payment webhook retry logic',
  ].forEach(r => ROW(G('✓') + W('  ' + r)))

  EMPTY()
  SEP()
  EMPTY()

  // commands
  ;([
    ['/analyze', 'Inspect current project'],
    ['/plan',    'Generate execution plan'],
    ['/run',     'Execute task'],
    ['/review',  'Review code changes'],
    ['/tests',   'Run verification suite'],
  ] as [string,string][]).forEach(([cmd, desc]) => ROW(B(cmd.padEnd(12)) + MID(desc)))

  EMPTY()
  BOT()
  process.stdout.write('\n' + C('❯') + ' ')
}
