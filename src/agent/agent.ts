import { callLLM }   from './llm.js'
import { ALL_TOOLS } from './tools.js'
import type { AgentEvent } from '../core/types.js'

export async function* runAgent(task: string, workspace: string): AsyncGenerator<AgentEvent> {
  const messages: unknown[] = [{ role: 'user', content: task }]
  const MAX_STEPS = 40

  yield { type: 'thinking', text: 'reading task…' }

  for (let step = 0; step < MAX_STEPS; step++) {
    let turn: Awaited<ReturnType<typeof callLLM>>

    try {
      turn = await callLLM(messages)
    } catch (err: any) {
      yield { type: 'error', message: err.message }
      return
    }

    // surface any text as thinking
    if (turn.text.trim()) {
      yield { type: 'thinking', text: turn.text.slice(0, 80) }
    }

    if (turn.toolCalls.length === 0) {
      // no tools = final answer
      if (turn.text.trim()) yield { type: 'content', content: turn.text }
      yield { type: 'agent_complete' }
      return
    }

    // append assistant turn
    messages.push({ role: 'assistant', content: turn.rawContent })

    // execute tools
    const results: unknown[] = []

    for (const call of turn.toolCalls) {
      const target =
        (call.input.path    as string) ||
        (call.input.command as string) ||
        (call.input.pattern as string) || ''

      yield { type: 'tool_call', name: call.name, target, status: 'running' }

      if (call.name === 'attempt_completion') {
        const result = (call.input.result as string) || 'Done.'
        yield { type: 'content', content: result }
        yield { type: 'agent_complete' }
        return
      }

      const fn = ALL_TOOLS[call.name as keyof typeof ALL_TOOLS]
      let output: string
      let isError = false

      if (!fn) {
        output  = `Unknown tool: ${call.name}`
        isError = true
      } else {
        try {
          output = await fn(call.input as any, workspace)
        } catch (e: any) {
          output  = String(e.message)
          isError = true
        }
      }

      yield {
        type: 'tool_call',
        name: call.name,
        target,
        status:  isError ? 'error' : 'done',
        result:  output.slice(0, 300),
      }

      results.push({
        type:        'tool_result',
        tool_use_id: call.id,
        content:     output,
        ...(isError ? { is_error: true } : {}),
      })
    }

    messages.push({ role: 'user', content: results })
  }

  yield { type: 'content', content: 'Reached step limit.' }
  yield { type: 'agent_complete' }
}
