import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Controls, Handle, MarkerType, Position, ReactFlow, type Edge, type Node, type NodeProps } from '@xyflow/react'
import { Layers3 } from 'lucide-react'
import { agentStates, communication, type AgentState } from './agent-state'
import type { MessagePacket } from './api'
import { agentIds, agents, titleCase, type AgentId, type EventRow } from './domain'
import { agentIcons } from './ui'

const positions: Record<AgentId, { x: number; y: number }> = {
  analysis: { x: 155, y: 0 }, reflection: { x: 0, y: 77 }, compression: { x: 310, y: 77 },
  optimization: { x: 28, y: 172 }, quality: { x: 281, y: 172 },
}
const routes: [AgentId, AgentId][] = [
  ['analysis', 'optimization'], ['optimization', 'compression'], ['compression', 'quality'],
  ['quality', 'optimization'], ['optimization', 'reflection'], ['reflection', 'optimization'],
]
const sides = [
  ['top', Position.Top, 81, 0], ['right', Position.Right, 161, 29],
  ['bottom', Position.Bottom, 81, 58], ['left', Position.Left, 0, 29],
] as const
type AgentNode = Node<{ agent: AgentId; state: AgentState; inspect: () => void }, 'agent'>
const connectorPositions: NonNullable<AgentNode['handles']> = sides.flatMap(([name, position, x, y]) => [
  { id: `out-${name}`, type: 'source', position, x, y, width: 1, height: 1 },
  { id: `in-${name}`, type: 'target', position, x, y, width: 1, height: 1 },
])

function AgentCard({ data, selected }: NodeProps<AgentNode>) {
  const Icon = agentIcons[data.agent]
  const { state } = data
  return <div className="ocean-node-wrap">
    {sides.map(([id, position]) => <Handle key={`out-${id}`} type="source" position={position} id={`out-${id}`}/>)}
    {sides.map(([id, position]) => <Handle key={`in-${id}`} type="target" position={position} id={`in-${id}`}/>)}
    <button type="button" aria-label={`Inspect ${agents[data.agent].name}`} aria-pressed={selected}
      className={`ocean-node nodrag nopan ${state.phase} ${selected ? 'selected' : ''}`}
      style={{ '--agent': agents[data.agent].color } as CSSProperties}
      onClick={event => { event.stopPropagation(); data.inspect() }}>
      <span className="ocean-node-icon"><Icon size={19}/></span>
      <span className="ocean-node-content"><b>{agents[data.agent].short}</b><small title={state.activity}>{state.activity}</small>
        <em><i/>{titleCase(state.phase)} · {state.calls} tool {state.calls === 1 ? 'call' : 'calls'}</em></span>
    </button>
  </div>
}

function Hub() {
  return <div className="network-hub" aria-hidden="true"><Layers3 size={30} strokeWidth={1.5}/></div>
}

const nodeTypes = { agent: AgentCard, hub: Hub }
type Pulse = { key: string; until: number }
function handles(from: AgentId, to: AgentId) {
  const dx = positions[to].x - positions[from].x
  const dy = positions[to].y - positions[from].y
  if (Math.abs(dx) > Math.abs(dy) * 1.45) return dx > 0 ? ['out-right', 'in-left'] : ['out-left', 'in-right']
  return dy > 0 ? ['out-bottom', 'in-top'] : ['out-top', 'in-bottom']
}

export function AgentGraph({ events, selected, onSelect, packets, replay = false, compact = false }: {
  events: EventRow[]; selected: AgentId; onSelect: (id: AgentId) => void; packets?: MessagePacket[];
  replay?: boolean; compact?: boolean
}) {
  const [replayPulses, setReplayPulses] = useState<Pulse[]>([])
  const [expiredAt, setExpiredAt] = useState(0)
  const position = useRef(0)
  const inspector = useRef(onSelect)
  useEffect(() => { inspector.current = onSelect }, [onSelect])
  const states = useMemo(() => agentStates(events), [events])
  useEffect(() => {
    const last = events.at(-1)?.sequence ?? 0
    if (last < position.current) position.current = last
    const fresh = events.filter(event => event.sequence > position.current)
    position.current = last
    if (!replay) { setReplayPulses(old => old.length ? [] : old); return }
    const now = Date.now()
    const messages = fresh.flatMap(event => {
      const route = communication(event)
      return route ? [{ key: route.id, until: now + 1150 }] : []
    })
    if (messages.length) setReplayPulses(previous => [...previous.filter(item => item.until > now), ...messages])
  }, [events, replay])
  const pulses = useMemo(() => [
    ...(replay ? replayPulses : []),
    ...(packets ?? []).flatMap(packet => {
      const route = communication(packet.event)
      return route ? [{ key: route.id, until: packet.receivedAt + 1250 }] : []
    }),
  ].filter(pulse => pulse.until > expiredAt && pulse.until > Date.now()), [expiredAt, packets, replay, replayPulses])
  useEffect(() => {
    if (!pulses.length) return
    const next = Math.min(...pulses.map(pulse => pulse.until))
    const timer = setTimeout(() => setExpiredAt(Date.now()), Math.max(12, next - Date.now() + 4))
    return () => clearTimeout(timer)
  }, [pulses])
  const nodes = useMemo<Node[]>(() => [
    ...agentIds.map<AgentNode>(agent => ({
      id: agent, type: 'agent', position: positions[agent], selected: selected === agent, draggable: false,
      width: 162, height: 59, handles: connectorPositions,
      ariaLabel: `${agents[agent].name}. ${titleCase(states[agent].phase)}. ${states[agent].activity}`,
      data: { agent, state: states[agent], inspect: () => inspector.current(agent) },
    })),
    { id: 'hub', type: 'hub', position: { x: 205, y: 90 }, width: 62, height: 62, data: {}, selectable: false, focusable: false, draggable: false },
  ], [selected, states])
  const connections = useMemo<Edge[]>(() => {
    const knownRoutes = new Map(routes.map(([source, target]) => [`${source}-${target}`, { source, target }]))
    events.forEach(event => {
      const route = communication(event)
      if (route) knownRoutes.set(route.id, { source: route.sender, target: route.receiver })
    })
    return [...knownRoutes].map(([id, { source, target }]) => {
      const active = pulses.some(pulse => pulse.key === id)
      const color = agents[source].color
      const [sourceHandle, targetHandle] = handles(source, target)
      return {
        id, source, target, sourceHandle, targetHandle, type: 'default',
        animated: active,
        markerEnd: { type: MarkerType.ArrowClosed, color, width: 15, height: 15 },
        style: { stroke: color, strokeWidth: active ? 3 : 1.45, opacity: active ? 1 : .42 },
      }
    })
  }, [events, pulses])
  return <div className={`ocean-network ${compact ? 'compact-network' : 'large-network'}`}>
    <ReactFlow nodes={nodes} edges={connections} nodeTypes={nodeTypes} fitView fitViewOptions={{ padding: compact ? .065 : .16 }}
      nodesConnectable={false} nodesDraggable={false} onNodeClick={(_, node) => { if (node.id !== 'hub') onSelect(node.id as AgentId) }}
      zoomOnScroll={false} panOnDrag={!compact} minZoom={.34} maxZoom={1.65}>
      {!compact && <Controls showInteractive={false}/>}
    </ReactFlow>
    {compact && <div className="mobile-agent-access">{agentIds.map(id =>
      <button key={id} className="quiet" aria-pressed={id === selected} onClick={() => onSelect(id)}>{agents[id].short}</button>)}</div>}
  </div>
}
