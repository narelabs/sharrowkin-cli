import { getConfig } from '../core/config.js'

export interface ToolCall {
  id:    string
  name:  string
  input: Record<string, unknown>
}

export interface LLMTurn {
  text:        string
  toolCalls:   ToolCall[]
  rawContent:  unknown[]
}

const TOOL_SCHEMAS = [
  {
    name: 'read_file',
    description: 'Read a file from the workspace',
    input_schema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] }
  },
  {
    name: 'write_file',
    description: 'Write content to a file',
    input_schema: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path','content'] }
  },
  {
    name: 'str_replace',
    description: 'Replace a string in a file',
    input_schema: { type: 'object', properties: { path: { type: 'string' }, old: { type: 'string' }, new: { type: 'string' } }, required: ['path','old','new'] }
  },
  {
    name: 'list_files',
    description: 'List files in a directory',
    input_schema: { type: 'object', properties: { path: { type: 'string' } } }
  },
  {
    name: 'run_command',
    description: 'Run a shell command in the workspace',
    input_schema: { type: 'object', properties: { command: { type: 'string' }, timeout: { type: 'integer' } }, required: ['command'] }
  },
  {
    name: 'search_files',
    description: 'Search for a pattern across files',
    input_schema: { type: 'object', properties: { pattern: { type: 'string' }, file_glob: { type: 'string' } }, required: ['pattern'] }
  },
  {
    name: 'attempt_completion',
    description: 'Signal task is complete with a summary',
    input_schema: { type: 'object', properties: { result: { type: 'string' } }, required: ['result'] }
  },
]

const SYSTEM = `You are Sharrowkin — an autonomous AI coding agent.

Work step by step. Read relevant files before editing. Run tests after changes.
Call attempt_completion when the task is fully done with a clear summary.
Answer in the same language the user writes in.`

export async function callLLM(messages: unknown[]): Promise<LLMTurn> {
  const cfg = getConfig()
  const url = cfg.baseUrl.replace(/\/$/, '') + '/messages'

  const res = await fetch(url, {
    method:  'POST',
    headers: {
      'Content-Type':        'application/json',
      'anthropic-version':   '2023-06-01',
      'x-api-key':           cfg.apiKey,
    },
    body: JSON.stringify({
      model:      cfg.model,
      max_tokens: 8192,
      system:     SYSTEM,
      tools:      TOOL_SCHEMAS,
      messages,
    }),
    signal: AbortSignal.timeout(120_000),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`LLM error ${res.status}: ${text.slice(0, 200)}`)
  }

  const data = await res.json() as any
  const content: any[]  = data.content ?? []
  const text            = content.filter(b => b.type === 'text').map(b => b.text).join(' ')
  const toolCalls       = content.filter(b => b.type === 'tool_use') as ToolCall[]

  return { text, toolCalls, rawContent: content }
}
