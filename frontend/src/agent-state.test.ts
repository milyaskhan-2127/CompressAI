import { describe, expect, it } from 'vitest'
import { agentStates, communication } from './agent-state'
import type { EventRow } from './domain'

function event(sequence: number, type: string, agent_id: EventRow['agent_id'], payload: EventRow['payload']): EventRow {
  return { id: String(sequence), sequence, type, agent_id, payload, timestamp: new Date().toISOString(),
    session_id: 'fixture', iteration: 1, correlation_id: null, source: 'automated_fixture', summary: type }
}

describe('agent execution state', () => {
  it('maintains concurrent statuses for separate executed tools and identifies retries', () => {
    const trace = [
      event(1, 'TOOL_STARTED', 'analysis', { tool: 'inspect_image' }),
      event(2, 'TOOL_STARTED', 'quality', { tool: 'measure_quality' }),
      event(3, 'TOOL_FAILED', 'analysis', { tool: 'inspect_image' }),
      event(4, 'TOOL_STARTED', 'analysis', { tool: 'inspect_image' }),
    ]
    expect(agentStates(trace).quality.phase).toBe('working')
    expect(agentStates(trace).analysis.phase).toBe('retrying')
    expect(agentStates(trace).analysis.calls).toBe(2)
  })
  it('uses only actual directed messages for communication effects', () => {
    expect(communication(event(1, 'TOOL_STARTED', 'analysis', { sender: 'analysis', receiver: 'optimization' }))).toBe(null)
    expect(communication(event(2, 'MESSAGE_RECEIVED', 'optimization', { sender: 'analysis', receiver: 'optimization' })))
      .toEqual({ sender: 'analysis', receiver: 'optimization', id: 'analysis-optimization' })
  })
})
