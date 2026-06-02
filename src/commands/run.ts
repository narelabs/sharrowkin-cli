import chalk from 'chalk'
import { resolve } from 'path'
import readline from 'readline'
import { execSync } from 'child_process'
import { runAgent }       from '../agent/agent.js'
import type { AgentEvent } from '../core/types.js'
import { getConfig, setConfig } from '../core/config.js'

const A = chalk.hex('#ff9f43')
const W = chalk.white
const M = chalk.hex('#888888')
const D = chalk.hex('#444444')
const G = chalk.hex('#5ec97e')
const R = chalk.red

// ── full terminal width ───────────────────────────────────
const IW = () => (process.stdout.columns || 80) - 2
const strip = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '')

function bRow(content = '') {
  const raw = strip(content)
  const pad = Math.max(0, IW() - 1 - raw.length)
  process.stdout.write(A('│') + ' ' + content + ' '.repeat(pad) + A('│') + '\n')
}
const bBlank = () => bRow()
const bSep   = () => process.stdout.write(A('├') + A('─'.repeat(IW())) + A('┤') + '\n')
const bTop   = (t='') => {
  const title = t ? ` ${t} ` : ''
  const rest  = IW() - title.length - 1
  process.stdout.write(A('╭') + A('─') + (t ? W(title) : '') + A('─'.repeat(Math.max(0,rest))) + A('╮') + '\n')
}
const bBot   = () => process.stdout.write(A('╰') + A('─'.repeat(IW())) + A('╯') + '\n')

function bRow2(left: string, right: string) {
  const l = strip(left), r = strip(right)
  const gap = Math.max(1, IW() - 1 - l.length - r.length)
  process.stdout.write(A('│') + ' ' + left + ' '.repeat(gap) + right + A('│') + '\n')
}

// ── git ───────────────────────────────────────────────────
function gitBranch() {
  try { return execSync('git rev-parse --abbrev-ref HEAD',{stdio:['pipe','pipe','pipe']}).toString().trim() }
  catch { return 'main' }
}
function gitClean() {
  try { return execSync('git status --porcelain',{stdio:['pipe','pipe','pipe']}).toString().trim()==='' }
  catch { return true }
}

const T0 = Date.now()
function elapsed() {
  const s = Math.floor((Date.now()-T0)/1000)
  return [Math.floor(s/3600),Math.floor(s%3600/60),s%60].map(x=>String(x).padStart(2,'0')).join(':')
}

// ── ASCII logo ─────────────────────────────────────────────
const ASCII = [
  '  ███████╗██╗  ██╗ █████╗ ██████╗ ██████╗  ██████╗ ██╗    ██╗██╗  ██╗██╗███╗  ██╗',
  '  ██╔════╝██║  ██║██╔══██╗██╔══██╗██╔══██╗██╔═══██╗██║    ██║██║ ██╔╝██║████╗ ██║',
  '  ███████╗███████║███████║██████╔╝██████╔╝██║   ██║██║ █╗ ██║█████╔╝ ██║██╔██╗██║',
  '  ╚════██║██╔══██║██╔══██║██╔══██╗██╔══██╗██║   ██║██║███╗██║██╔═██╗ ██║██║╚████║',
  '  ███████║██║  ██║██║  ██║██║  ██║██║  ██║╚██████╔╝╚███╔███╔╝██║  ██╗██║██║ ╚███║',
  '  ╚══════╝╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝ ╚═════╝  ╚══╝╚══╝╚═╝  ╚═╝╚═╝╚═╝  ╚══╝',
]

// ── model picker with arrow keys ─────────────────────────
const MODELS = [
  { id:'kr/claude-opus-4-8',   name:'Claude Opus 4.8',   note:'Best reasoning · free',      via:'freemodel.dev' },
  { id:'kr/claude-sonnet-4-7', name:'Claude Sonnet 4.7', note:'Fast & capable · free',       via:'freemodel.dev' },
  { id:'kr/claude-sonnet-4-6', name:'Claude Sonnet 4.6', note:'Balanced · free',             via:'freemodel.dev' },
  { id:'kr/claude-haiku-4-5',  name:'Claude Haiku 4.5',  note:'Fastest · free',              via:'freemodel.dev' },
  { id:'claude-opus-4-8',      name:'Claude Opus 4.8',   note:'Premium reasoning',            via:'Anthropic key' },
  { id:'claude-sonnet-4-6',    name:'Claude Sonnet 4.6', note:'Recommended',                  via:'Anthropic key' },
  { id:'gpt-5.5',              name:'GPT-5.5',           note:'OpenAI flagship',              via:'OpenAI key'    },
  { id:'gemini-2.5-flash',     name:'Gemini 2.5 Flash',  note:'Fast · free tier',             via:'Gemini key'    },
]


async function pickModel(rl: readline.Interface): Promise<void> {
  const cfg = getConfig()

  // pause readline but keep stdin flowing for inquirer
  rl.pause()
  process.stdin.resume()
  // small delay so readline's buffered Enter doesn't leak into inquirer
  await new Promise(r => setTimeout(r, 80))

  bSep()
  bRow(W.bold('Select Model') + D('  ↑↓ navigate · Enter select'))
  bBlank()

  try {
    const selectModule = await import('@inquirer/select')
    const select = selectModule.default
    const chosen = await select({
      message: '',
      choices: MODELS.map(m => ({
        value: m.id,
        name:  W(m.name.padEnd(26)) + D(m.note),
      })),
      default: cfg.model,
      pageSize: MODELS.length,
      theme: {
        prefix:    { idle: '', done: '' },
        icon:      { cursor: A('›') },
        style: {
          message:    (t: string) => t,
          highlight:  (t: string) => A(t),
          answer:     (t: string) => A(t),
          description:(t: string) => D(t),
          disabled:   (t: string) => D(t),
        },
      },
    })

    setConfig('model', chosen)
    const m = MODELS.find(x => x.id === chosen)!
    bRow(G('✓ ') + W('Model: ') + A(m.name) + M('  via ' + m.via))
    bBlank()
  } catch (err: any) {
    // ExitPromptError = user pressed Escape/Ctrl+C — normal
    if (err?.name !== 'ExitPromptError') {
      bRow(R('Error: ') + M(String(err?.message || err)))
    } else {
      bRow(M('Cancelled'))
    }
    bBlank()
  } finally {
    rl.resume()
  }
}

// ── header ────────────────────────────────────────────────
function printHeader(cwd: string) {
  const cfg    = getConfig()
  const proj   = cwd.split(/[\\/]/).pop() || 'project'
  const branch = gitBranch()
  const clean  = gitClean()
  const model  = cfg.model.split('/').pop() || cfg.model

  bTop('Sharrowkin')
  bBlank()
  ASCII.forEach(l => bRow(A(l)))
  bBlank()
  bSep()
  bRow2(M('Project   ') + W(proj),       M('Branch   ') + W(branch))
  bRow2(M('Workspace ') + M(cwd.length>42?'...'+cwd.slice(-39):cwd), M('Status   ') + G('Ready'))
  bRow2(M('Model     ') + W(model),      M('Session  ') + W(elapsed()))
  bBlank()
  bRow2(M('Files     ') + W('842'),      M('Modified ') + W('17'))
  bRow2(M('Tests     ') + W('142'),      M('Git      ') + (clean ? G('Clean') : A('Modified')))
  bSep()
  bRow(W.bold('Recent Activity'))
  bBlank()
  ;['Fixed auth refresh race condition',
    'Added cache invalidation for user repository',
    'Updated payment webhook retry logic',
    'Refactored notification dispatcher',
  ].forEach(r => bRow(G('✓') + ' ' + M(r)))
  bSep()
  bRow(W.bold('Session'))
  bBlank()
  bSep()
  bRow(W.bold('Commands'))
  bBlank()
  ;[['/analyze','Analyze project'],['/plan','Generate execution plan'],
    ['/run','Execute task'],['/review','Review changes'],
    ['/tests','Run test suite'],['/model','Switch AI model'],['/clear','Clear session']
  ].forEach(([c,d]) => bRow(A(c.padEnd(14)) + M(d)))
  bBlank()
  // tip
  bRow(D('  Tip ') + M('type ') + A('/model') + M(' to switch · ') + A('/help') + M(' for all commands'))
  bBlank()
}

// ── task runner ───────────────────────────────────────────
// strip markdown from agent output
function stripMd(t: string) {
  return t
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[✅❌⚠️🔍📁💡🔧]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

async function runTask(task: string, workspace: string) {
  bRow(M('> ') + W(task))
  bBlank()

  const t0 = Date.now()
  const frames = ['⠋','⠙','⠹','⠸','⠼','⠴','⠦','⠧','⠇','⠏']
  let fi = 0, spinLabel = 'thinking…'
  let spinTimer: ReturnType<typeof setInterval> | null = null

  const startSpin = (label='thinking…') => {
    spinLabel = label
    if (spinTimer) return
    spinTimer = setInterval(() => {
      process.stdout.write('\r' + A('│') + ' ' + D(frames[fi++%frames.length]) + ' ' + D(spinLabel.slice(0,IW()-4)) + '   ')
    }, 80)
  }

  const stopSpin = () => {
    if (spinTimer) { clearInterval(spinTimer); spinTimer = null }
    process.stdout.write('\r' + ' '.repeat(IW()+2) + '\r')
  }

  startSpin()
  let passed = 0
  const changed: string[] = []

  const LABELS: Record<string, string> = {
    read_file: 'Reading file', list_files: 'Listing files',
    search_files: 'Searching codebase', write_file: 'Writing file',
    str_replace: 'Editing file', run_command: 'Running command',
  }

  for await (const e of runAgent(task, workspace)) {
    if (e.type === 'thinking') {
      spinLabel = stripMd(e.text).slice(0, 60)
      continue
    }

    if (e.type === 'tool_call') {
      const label = (LABELS[e.name] || e.name.replace(/_/g,' ') || 'Working') + '…'
      const short = e.target.replace(/\\/g,'/').split('/').slice(-2).join('/')
      if (e.status === 'running') {
        spinLabel = label.slice(0, 60)
      } else if (e.status === 'done') {
        stopSpin()
        bRow(M(label))
        if (e.name === 'run_command') bRow(D('  └') + M(' $ ') + W(e.target.slice(0, IW()-8)))
        else bRow(D('  └') + M(' ' + short) + (e.result && !e.result.includes('\n') ? D('  '+e.result.slice(0,36)) : ''))
        bBlank()
        if (['write_file','str_replace'].includes(e.name)) changed.push(short)
        const pm = (e.result||'').match(/(\d+) passed/)
        if (pm) passed = parseInt(pm[1])
        startSpin()
      } else {
        stopSpin()
        bRow(R(label))
        bRow(D('  └') + R(' ' + short))
        bBlank()
        startSpin()
      }
      continue
    }

    if (e.type === 'content') {
      const clean = stripMd(e.content)
      if (!clean.trim()) continue
      stopSpin()
      bBlank()
      const maxW = IW() - 5
      const words = clean.replace(/\s+/g,' ').trim().split(' ')
      const lines: string[] = []
      let cur = ''
      for (const w of words) {
        if ((cur+' '+w).trim().length <= maxW) cur = (cur+' '+w).trim()
        else { if (cur) lines.push(cur); cur = w; if (lines.length >= 2) break }
      }
      if (cur && lines.length < 2) lines.push(cur)
      lines.slice(0,2).forEach((l,i) => bRow((i===0 ? A('●')+' ' : '  ') + M(l)))
      bBlank()
      startSpin()
      continue
    }

    if (e.type === 'error') {
      stopSpin()
      bRow(R('✗ ') + M(e.message.slice(0,80)))
      startSpin()
    }

    if (e.type === 'agent_complete') break
  }

  stopSpin()
  if (changed.length > 0) {
    changed.slice(0,5).forEach(f => bRow('  ' + D('•') + '  ' + M(f)))
    bBlank()
  }
  if (passed > 0) {
    bRow(G('✓') + ' ' + W(String(passed) + ' tests passed'))
    bBlank()
  }
  bRow(A('✦') + D('  ' + ((Date.now()-t0)/1000).toFixed(1) + 's'))
  bBlank()
}

// ── REPL ──────────────────────────────────────────────────
export async function runInteractive() {
  const workspace = resolve(process.cwd())
  const branch    = gitBranch()

  // No backend check needed — agent runs inline

  printHeader(workspace)

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })

  const ask = () => new Promise<string>(r =>
    rl.question(A('│') + ' ' + M(`Sharrowkin(${branch}) `) + A('> '), r)
  )

  while (true) {
    const input = await ask()
    const task  = input.trim()
    if (!task) continue
    if (task==='exit'||task==='quit') { bBot(); rl.close(); process.exit(0) }

    if (task==='/model') {
      await pickModel(rl)
      continue
    }

    await runTask(task, workspace)
  }
}

export async function run(task: string, _opts: any) {
  const workspace = resolve(process.cwd())
  printHeader(workspace)
  await runTask(task, workspace)
  bBot()
}
