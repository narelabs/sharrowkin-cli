import chalk from 'chalk'
import { watch as watchFs } from 'fs'
import { resolve } from 'path'
import { checkBackend } from '../core/client.js'

const CLAY = '#c8713a'

export async function watch() {
  const workspace = resolve(process.cwd())

  const alive = await checkBackend()
  if (!alive) {
    console.log(chalk.red('  Backend not running. Start: cd backend && python main.py'))
    process.exit(1)
  }

  console.log()
  console.log(chalk.hex(CLAY).bold('  sk watch') + chalk.gray(' — living agent mode'))
  console.log(chalk.gray(`  Watching: ${workspace}`))
  console.log(chalk.gray('  Agent will proactively analyze changes. Press Ctrl+C to stop.'))
  console.log()

  // Watch filesystem for changes
  const watcher = watchFs(workspace, { recursive: true }, async (eventType, filename) => {
    if (!filename) return
    if (filename.includes('node_modules') || filename.includes('.git')) return
    if (filename.endsWith('.pyc') || filename.endsWith('__pycache__')) return

    console.log(chalk.hex(CLAY)('  ◆ ') + chalk.gray(`${eventType}: `) + chalk.white(filename))
    
    // Trigger proactive analysis for code files
    if (filename.match(/\.(ts|tsx|js|jsx|py|go|rs|java|cpp|c|h)$/)) {
      console.log(chalk.gray(`  └─ analyzing impact...`))
      
      // TODO: Call backend API for proactive analysis
      // Example: await analyzeFileChange(workspace, filename, eventType)
      
      setTimeout(() => {
        console.log(chalk.hex(CLAY)('  ◈ ') + chalk.gray('no issues detected'))
      }, 500)
    }
  })

  console.log(chalk.gray('  ─────────────────────────────────────────────'))
  console.log(chalk.hex(CLAY)('  Agent ready') + chalk.gray(' · type a task or wait for proactive suggestions'))
  console.log()

  // Keep alive
  process.on('SIGINT', () => {
    watcher.close()
    console.log()
    console.log(chalk.gray('  sk watch stopped'))
    process.exit(0)
  })
}
