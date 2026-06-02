export type AgentEvent =
  | { type: 'thinking';       text: string }
  | { type: 'tool_call';      name: string; target: string; status: 'running' | 'done' | 'error'; result?: string }
  | { type: 'content';        content: string }
  | { type: 'error';          message: string }
  | { type: 'agent_complete' }
