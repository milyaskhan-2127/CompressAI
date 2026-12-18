import { agentIds, type AgentId, type EventRow } from './domain'

export type AgentPhase = 'idle' | 'waiting' | 'working' | 'completed' | 'failed' | 'retrying'
export type AgentState = {
  phase: AgentPhase
  activity: string
  calls: number
  latestTool?: EventRow
  latestResult?: EventRow
}
const initial: AgentState = { phase: 'idle', activity: 'Awaiting execution', calls: 0 }

function validAgent(value: unknown): value is AgentId {
  return typeof value === 'string' && agentIds.includes(value as AgentId)
}

export function communication(event: EventRow) {
  const { sender, receiver } = event.payload
  if (!['MESSAGE_SENT', 'MESSAGE_RECEIVED'].includes(event.type) || !validAgent(sender) || !validAgent(receiver) || sender === receiver) return null
  return { sender, receiver, id: `${sender}-${receiver}` }
}

export function agentStates(events: EventRow[]): Record<AgentId, AgentState> {
  const states = Object.fromEntries(agentIds.map(agent => [agent, { ...initial }])) as Record<AgentId, AgentState>
  const failures = new Map<AgentId, string>()
  for (const event of events) {
    const message = communication(event)
    if (message && event.type === 'MESSAGE_SENT') {
      if (!['working', 'retrying'].includes(states[message.receiver].phase)) {
        states[message.receiver].phase = 'waiting'
        states[message.receiver].activity = 'Message queued'
      }
      if (['execution_request', 'candidate', 'quality_report', 'reflection_request', 'reflection'].includes(String(event.payload.message_type))) {
        states[message.sender].phase = 'waiting'
        states[message.sender].activity = event.summary
      }
    } else if (message && event.type === 'MESSAGE_RECEIVED') {
      states[message.receiver].phase = 'working'
      states[message.receiver].activity = event.summary
    }
    if (['SESSION_COMPLETED', 'SESSION_UNMET', 'SESSION_CANCELLED', 'SESSION_FAILED'].includes(event.type)) {
      for (const id of agentIds) {
        if (['working', 'waiting', 'retrying'].includes(states[id].phase)) {
          states[id].phase = 'completed'
          if (event.type === 'SESSION_CANCELLED') states[id].activity = 'Session cancelled'
        }
      }
    }
    if (!event.agent_id) continue
    const state = states[event.agent_id]
    if (event.type === 'AGENT_STATUS') {
      const value = String(event.payload.status)
      const phases: Record<string, AgentPhase> = {
        active: 'working', working: 'working', ready: 'waiting', waiting: 'waiting', idle: 'idle',
        inactive: 'idle', done: 'completed', completed: 'completed', failed: 'failed', retrying: 'retrying',
      }
      state.phase = phases[value] ?? state.phase
      state.activity = event.summary
    } else if (event.type === 'TOOL_STARTED') {
      state.phase = failures.get(event.agent_id) === event.payload.tool ? 'retrying' : 'working'
      state.latestTool = event
      state.calls++
      state.activity = state.phase === 'retrying' ? `Retrying ${String(event.payload.tool).replaceAll('_', ' ')}` : event.summary
    } else if (event.type === 'TOOL_FAILED') {
      state.phase = 'failed'
      state.activity = event.summary
      state.latestResult = event
      failures.set(event.agent_id, String(event.payload.tool))
    } else if (event.type === 'TOOL_COMPLETED') {
      state.phase = 'working'
      state.activity = event.summary
      state.latestResult = event
      failures.delete(event.agent_id)
    } else if (['OBSERVATION', 'QUALITY_MEASURED', 'DECISION_SUMMARY', 'REFLECTION_CREATED'].includes(event.type)) {
      state.latestResult = event
      state.activity = event.summary
    }
  }
  return states
}
