import { execSync, exec } from 'child_process'
import { promisify } from 'util'
import fs from 'fs'
import path from 'path'

const execAsync = promisify(exec)

const IGNORE = new Set(['.git','node_modules','__pycache__','.venv','dist','.next'])

function clip(s: string, n = 8000) {
  return s.length > n ? s.slice(0, n) + `\n… [truncated ${s.length - n} chars]` : s
}

export async function readFile(filePath: string, workspace: string): Promise<string> {
  const abs = path.resolve(workspace, filePath)
  if (!fs.existsSync(abs)) return `File not found: ${filePath}`
  const lines = fs.readFileSync(abs, 'utf-8').split('\n')
  return lines.map((l, i) => `${String(i+1).padStart(4)}  ${l}`).slice(0, 500).join('\n')
}

export async function writeFile(filePath: string, content: string, workspace: string): Promise<string> {
  const abs = path.resolve(workspace, filePath)
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(abs, content, 'utf-8')
  return `Written ${content.split('\n').length} lines to ${filePath}`
}

export async function strReplace(filePath: string, oldStr: string, newStr: string, workspace: string): Promise<string> {
  const abs = path.resolve(workspace, filePath)
  if (!fs.existsSync(abs)) return `File not found: ${filePath}`
  const content = fs.readFileSync(abs, 'utf-8')
  if (!content.includes(oldStr)) return `Pattern not found in ${filePath}`
  fs.writeFileSync(abs, content.replace(oldStr, newStr), 'utf-8')
  return `Replaced 1 occurrence in ${filePath}`
}

export async function listFiles(dirPath: string = '.', workspace: string): Promise<string> {
  const abs = path.resolve(workspace, dirPath)
  if (!fs.existsSync(abs)) return `Directory not found: ${dirPath}`
  const items = fs.readdirSync(abs).filter(n => !IGNORE.has(n))
  return items.map(n => {
    const stat = fs.statSync(path.join(abs, n))
    return stat.isDirectory() ? `📁 ${n}/` : `📄 ${n} (${stat.size.toLocaleString()} bytes)`
  }).join('\n') || '(empty)'
}

export async function runCommand(command: string, workspace: string, timeout = 30): Promise<string> {
  try {
    const { stdout, stderr } = await execAsync(command, {
      cwd:     workspace,
      timeout: timeout * 1000,
    })
    const out = (stdout + stderr).trim()
    return `$ ${command}\n[OK]\n${clip(out)}`
  } catch (err: any) {
    const out = (err.stdout || '') + (err.stderr || '')
    if (err.killed) return `$ ${command}\n[TIMEOUT after ${timeout}s]`
    return `$ ${command}\n[FAILED exit ${err.code}]\n${clip(out)}`
  }
}

export async function searchFiles(pattern: string, workspace: string, glob = '**/*.py'): Promise<string> {
  const results: string[] = []
  function walk(dir: string) {
    for (const name of fs.readdirSync(dir)) {
      if (IGNORE.has(name)) continue
      const full = path.join(dir, name)
      const stat = fs.statSync(full)
      if (stat.isDirectory()) { walk(full); continue }
      try {
        const content = fs.readFileSync(full, 'utf-8')
        const rel = path.relative(workspace, full)
        content.split('\n').forEach((line, i) => {
          if (line.toLowerCase().includes(pattern.toLowerCase())) {
            results.push(`${rel}:${i+1}  ${line.trim()}`)
          }
        })
      } catch {}
    }
  }
  walk(workspace)
  return results.slice(0, 50).join('\n') || `No matches for "${pattern}"`
}

export const ALL_TOOLS = {
  read_file:          (a: any, ws: string) => readFile(a.path, ws),
  write_file:         (a: any, ws: string) => writeFile(a.path, a.content, ws),
  str_replace:        (a: any, ws: string) => strReplace(a.path, a.old, a.new, ws),
  list_files:         (a: any, ws: string) => listFiles(a.path || '.', ws),
  run_command:        (a: any, ws: string) => runCommand(a.command, ws, a.timeout),
  search_files:       (a: any, ws: string) => searchFiles(a.pattern, ws, a.file_glob),
  attempt_completion: (a: any, _: string) => Promise.resolve(a.result || 'Done.'),
}
