#!/usr/bin/env node
import { program } from 'commander'
import { runInteractive, run } from './commands/run.js'
import { getConfig }          from './core/config.js'

program
  .name('sk')
  .description('Sharrowkin 2.0 — AI coding agent')
  .version('2.0.0')

program
  .argument('[task]', 'Task for the agent')
  .action(async (task) => {
    if (!task) { await runInteractive(); return }
    await run(task, {})
  })

program
  .command('config')
  .description('Show current config')
  .action(() => console.log(JSON.stringify(getConfig(), null, 2)))

program.parse()
