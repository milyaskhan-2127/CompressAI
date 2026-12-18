import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  Background, Controls, MarkerType, ReactFlow, type Edge, type Node,
} from '@xyflow/react'
import {
  Activity, ArrowRight, CircleStop, Clock3, GitBranch, History, Image as ImageIcon, ListFilter,
  Network, Pause, Play, Radio, Search, SlidersHorizontal, Workflow, Wrench,
} from 'lucide-react'
import { AgentGraph } from '../agent-network'
import { agentStates } from '../agent-state'
import { imageUrl, post, useApi, useSession, useTimeline } from '../api'
import {
  agentIds, agents, clock, compactNumber, errorText, formatBytes, methods, percent, running, terminal, titleCase,
  type AgentId, type Attempt, type EventRow, type Method, type Session, type Strategy,
} from '../domain'
import {
  AgentLabel, ButtonLink, Details, Empty, ErrorBox, InspectorValue, Json, Loading, PageHeading, Panel,
  Segmented, Source, Status,
} from '../ui'

const logTabs = ['Conversation', 'Tools', 'State', 'Memory', 'All events'] as const
type LogTab = typeof logTabs[number]
function belongs(event: EventRow, tab: LogTab) {
  if (tab === 'All events') return true
  if (tab === 'Conversation') return event.type.startsWith('MESSAGE_')
  if (tab === 'Tools') return event.type.startsWith('TOOL_')
  if (tab === 'State') return event.type.startsWith('SHARED_STATE_') || event.type === 'OBSERVATION'
  return event.type.startsWith('MEMORY_')
}

export function EventList({ events, empty = 'No events match these filters.' }: { events: EventRow[]; empty?: string }) {
  return events.length ? <div className="event-list">{[...events].reverse().map(event => {
    const sender = event.payload.sender as AgentId | undefined
    const receiver = event.payload.receiver as AgentId | undefined
    return <Details key={event.id} summary={<span className="event-summary">
      <span className="event-identity">{sender && receiver ? <><AgentLabel id={sender} compact/><ArrowRight size={13}/><AgentLabel id={receiver} compact/></>
        : event.agent_id ? <AgentLabel id={event.agent_id} compact/> : <span className="event-system"><Activity size={14}/> System</span>}</span>
      <b>{event.summary}</b><span className="event-time">{clock(event.timestamp)} · {event.iteration ? `Attempt ${event.iteration}` : titleCase(event.type)}</span>
    </span>}><div className="event-meta"><span>#{event.sequence} · {titleCase(event.type)}</span>
      {typeof event.payload.delivery_status === 'string' && <Status value={titleCase(event.payload.delivery_status)}/>}
      {event.correlation_id && <span title={event.correlation_id}>Correlation {event.correlation_id.slice(0, 8)}</span>}</div>
      {event.type === 'SHARED_STATE_UPDATED' && <StateDiff diff={event.payload.diff}/>}
      <Json data={event.payload}/></Details>
  })}</div> : <Empty icon={ListFilter} title={empty}/>
}
function StateDiff({ diff }: { diff: unknown }) {
  if (!diff || typeof diff !== 'object') return null
  return <div className="state-diff">{Object.entries(diff as Record<string, { previous: unknown; value: unknown }>).map(([key, changes]) =>
    <div key={key}><h4>{titleCase(key)}</h4><div className="columns two"><div><small>Previous</small><Json data={changes.previous}/></div>
      <div><small>Updated</small><Json data={changes.value}/></div></div></div>)}</div>
}

export function Inspector({ selected, events }: { selected: AgentId; events: EventRow[] }) {
  const related = events.filter(event => event.agent_id === selected)
  const state = agentStates(events)[selected]
  const decision = related.findLast(event => event.type === 'DECISION_SUMMARY')
  const observation = related.findLast(event => ['OBSERVATION', 'QUALITY_MEASURED', 'REFLECTION_CREATED'].includes(event.type))
  const stateChanges = related.filter(event => event.type.startsWith('SHARED_STATE_'))
  const feedback = related.filter(event => ['REFLECTION_CREATED', 'STRATEGY_REVISED', 'ADAPTATION_MEASURED', 'QUALITY_MEASURED'].includes(event.type))
  const errors = related.filter(event => event.type === 'TOOL_FAILED')
  return <Panel title="Agent inspector" className="agent-inspector">
    <AgentLabel id={selected}/><p className="support-copy">{agents[selected].role}</p>
    <InspectorValue label="State" value={titleCase(state.phase)}/>
    <InspectorValue label="Current activity" value={state.activity}/>
    <InspectorValue label="Tools executed" value={related.filter(event => event.type === 'TOOL_STARTED').length}/>
    <div className="inspector-section"><h3>Available tools</h3><ul className="tool-list">{agents[selected].tools.map(tool => <li key={tool}><Wrench size={13}/>{tool}</li>)}</ul></div>
    {decision && <Details summary="Latest decision"><p>{decision.summary}</p><Json data={decision.payload}/></Details>}
    {observation && <Details summary="Latest observation"><p>{observation.summary}</p><Json data={observation.payload}/></Details>}
    {related.some(event => event.type === 'MESSAGE_RECEIVED') && <Details summary="Received messages">
      <EventList events={related.filter(event => event.type === 'MESSAGE_RECEIVED').slice(-10)}/></Details>}
    {related.some(event => event.type === 'MESSAGE_SENT') && <Details summary="Sent messages">
      <EventList events={related.filter(event => event.type === 'MESSAGE_SENT').slice(-10)}/></Details>}
    {related.some(event => event.type.startsWith('MEMORY_')) && <Details summary="Memory activity">
      <EventList events={related.filter(event => event.type.startsWith('MEMORY_')).slice(-7)}/></Details>}
    {state.latestTool && <Details summary="Latest tool input"><Json data={state.latestTool.payload}/></Details>}
    {state.latestResult && <Details summary="Latest recorded output"><p>{state.latestResult.summary}</p><Json data={state.latestResult.payload}/></Details>}
    {stateChanges.length > 0 && <Details summary="Shared-state access"><EventList events={stateChanges.slice(-7)}/></Details>}
    {feedback.length > 0 && <Details summary="Feedback and revisions"><EventList events={feedback.slice(-7)}/></Details>}
    {errors.length > 0 && <Details summary={`Tool failures (${errors.length})`}><EventList events={errors}/></Details>}
  </Panel>
}

export function SessionChooser({ title, sub, actionPath, icon = History }: { title: string; sub: string; actionPath: 'observatory' | 'results'; icon?: typeof History }) {
  const history = useApi<Session[]>('/sessions')
  const rows = history.data?.filter(item => actionPath !== 'results' || terminal.has(item.status))
  return <><PageHeading title={title} sub={sub} action={<ButtonLink to="/studio"><ImageIcon size={17}/> Open studio</ButtonLink>}/>
    <Panel title="Sessions">{history.isPending ? <Loading/> : history.error ? <ErrorBox message={history.error.message}/>
      : !rows?.length ? <Empty title="No sessions to inspect" icon={icon} message="Start an optimization to generate an execution record."/>
        : <div className="link-list">{rows.map(item => <Link key={item.id} to={`/${actionPath}/${item.id}`}>
          <div><strong>{item.images.find(image => image.role === 'original')?.profile.name ?? 'Unstarted session'}</strong>
            <span>{item.objective ? methods[item.objective.method][0] : 'Draft session'}</span></div><Status value={item.status}/><ArrowRight size={17}/>
        </Link>)}</div>}</Panel></>
}

export function ObservatoryLanding() {
  const [selected, setSelected] = useState<AgentId>('analysis')
  return <><SessionChooser title="Agent Observatory" sub="Watch live communication, inspect tools, or replay a recorded run." actionPath="observatory" icon={Network}/>
    <div className="columns main-side"><Panel title="Agent network" detail="Select an agent to inspect its role."><AgentGraph events={[]} selected={selected} onSelect={setSelected}/></Panel>
      <Inspector selected={selected} events={[]}/></div></>
}

const iterationEvents = ['QUALITY_MEASURED', 'REFLECTION_CREATED', 'STRATEGY_REVISED', 'ADAPTATION_MEASURED']
export function Iterations({ events }: { events: EventRow[] }) {
  const list = events.filter(item => item.type === 'ITERATION_STARTED')
  if (!list.length) return <Empty title="No attempts yet" icon={Activity}/>
  return <div className="attempt-list">{list.map(event => {
    const attempt = events.find(item => item.iteration === event.iteration && item.type === 'QUALITY_MEASURED')
    const result = attempt?.payload as unknown as Attempt | undefined
    const strategy = event.payload.strategy as Strategy
    return <Details key={event.id} summary={<span className="attempt-heading"><b>Attempt {event.iteration}</b>
      <span>{strategy.format} · {strategy.lossless ? 'Lossless' : `Quality ${strategy.quality}`}</span>
      {result && <><span>{formatBytes(result.metrics.bytes)}</span><span>SSIM {compactNumber(result.metrics.ssim, 3)}</span>
        <Status value={result.metrics.valid ? 'Succeeded' : 'Objective unmet'}/></>}</span>}>
      <div className="attempt-body">
        {result && <img src={imageUrl(result.image_id)} alt={`Candidate from attempt ${event.iteration}`}/>}
        <div><InspectorValue label="Scale" value={`${strategy.scale_percent}%`}/>
          {result && <><InspectorValue label="PSNR" value={result.metrics.psnr_infinite ? '∞ dB' : `${compactNumber(result.metrics.psnr)} dB`}/>
            <InspectorValue label="Size reduction" value={percent(result.metrics.reduction_pct)}/>
            <InspectorValue label="Failed constraints" value={result.metrics.failed_constraints.map(titleCase).join(', ') || 'None'}/></>}</div>
      </div>
      <EventList events={events.filter(item => item.iteration === event.iteration && iterationEvents.includes(item.type))}/>
    </Details>
  })}</div>
}

export function Observatory() {
  const { sessionId } = useParams()
  const query = useSession(sessionId)
  const session = query.data
  const timeline = useTimeline(sessionId, session?.status)
  const [selected, setSelected] = useState<AgentId>('optimization')
  const [tab, setTab] = useState<LogTab>('Conversation')
  const [search, setSearch] = useState('')
  const [agentFilter, setAgentFilter] = useState('')
  const [iteration, setIteration] = useState('')
  const [problem, setProblem] = useState('')
  const [replay, setReplay] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const events = replay === null ? timeline.events : timeline.events.slice(0, replay)
  const isLive = Boolean(session && running.has(session.status))
  const isFinished = Boolean(session && terminal.has(session.status))
  const cancelling = isLive && events.some(event => event.type === 'CANCEL_REQUESTED')
  useEffect(() => {
    if (!playing || replay === null) return
    if (replay >= timeline.events.length) { setPlaying(false); return }
    const last = timeline.events[replay - 1]
    const next = timeline.events[replay]
    const spacing = last ? Math.min(2000, Math.max(100, Date.parse(next.timestamp) - Date.parse(last.timestamp))) : 120
    const timer = setTimeout(() => setReplay(replay + 1), spacing / speed)
    return () => clearTimeout(timer)
  }, [playing, replay, speed, timeline.events])
  if (query.isPending) return <Loading label="Loading session"/>
  if (!session) return <><PageHeading title="Agent Observatory"/><ErrorBox message={query.error?.message ?? 'Session unavailable.'}/></>
  const original = session.images.find(item => item.role === 'original')
  const max = session.objective?.budget.max_attempts ?? 5
  const attempt = events.findLast(event => event.type === 'ITERATION_STARTED')?.iteration ?? 0
  const visible = events.filter(event => belongs(event, tab)
    && (!agentFilter || event.agent_id === agentFilter || event.payload.receiver === agentFilter)
    && (!iteration || event.iteration === Number(iteration))
    && (!search || `${event.summary} ${event.type} ${JSON.stringify(event.payload)}`.toLowerCase().includes(search.toLowerCase())))
  const finished = events.findLast(event => event.type.startsWith('SESSION_') &&
    ['SESSION_COMPLETED', 'SESSION_FAILED', 'SESSION_CANCELLED', 'SESSION_UNMET'].includes(event.type))
  const reason = finished && typeof finished.payload.reason === 'string' ? titleCase(finished.payload.reason) : ''
  return <>
    <PageHeading title="Agent Observatory" sub={original?.profile.name || 'Optimization session'}
      action={<div className="actions"><Source source={session.source}/>
        {isLive && <button className="btn" disabled={cancelling} onClick={() => post(`/sessions/${sessionId}/cancel`).catch(error => setProblem(errorText(error)))}>
          <CircleStop size={17}/>{cancelling ? 'Cancelling…' : 'Cancel run'}</button>}
        {session.status === 'READY' && <ButtonLink to={`/studio?session=${sessionId}`} primary>Configure session <ArrowRight size={17}/></ButtonLink>}
        {isFinished && <ButtonLink to={`/results/${sessionId}`} primary>Image results <ArrowRight size={17}/></ButtonLink>}</div>}/>
    <ErrorBox message={problem || session.result?.error}/>
    <div className="glass run-bar">
      <div><Radio size={17}/><Status value={replay === null ? timeline.connection : 'Recorded session'}/></div>
      <div><Workflow size={16}/><b>{session.objective ? methods[session.objective.method][0] : 'Configure a method'}</b></div>
      <div><Activity size={16}/> Attempt <b>{attempt} / {max}</b></div>
      <div><Wrench size={16}/> Tools <b>{events.filter(item => item.type === 'TOOL_STARTED').length}</b></div>
      {reason && <div><Clock3 size={16}/>{reason}</div>}
    </div>
    {isFinished && <div className="glass replay-bar">
      <button className="btn" onClick={() => { if (replay === null || replay >= timeline.events.length) setReplay(0); setPlaying(!playing) }}>
        {playing ? <Pause size={16}/> : <Play size={16}/>} {playing ? 'Pause' : 'Replay'}</button>
      <label className="sr-only" htmlFor="playback">Replay position</label>
      <input id="playback" type="range" min="0" max={timeline.events.length} value={replay ?? timeline.events.length}
        onChange={event => { setPlaying(false); setReplay(event.target.valueAsNumber) }}/>
      <span className="muted">{replay ?? timeline.events.length} / {timeline.events.length}</span>
      <label className="sr-only" htmlFor="speed">Playback speed</label><select id="speed" value={speed} onChange={event => setSpeed(Number(event.target.value))}>
        {[.5, 1, 2, 4].map(item => <option key={item} value={item}>{item}×</option>)}</select>
      <button className="btn quiet" onClick={() => { setReplay(null); setPlaying(false) }}>Latest</button>
    </div>}
    <div className="columns main-side observatory-grid">
      <Panel title="Agent network" detail="Connections highlight actual message delivery." action={<Network size={19}/>}>
        <AgentGraph events={events} selected={selected} onSelect={setSelected} packets={replay === null ? timeline.messages : undefined} replay={playing}/>
        <div className="agent-pills">{agentIds.map(id => <button key={id} aria-pressed={selected === id} onClick={() => setSelected(id)}><AgentLabel id={id} compact/></button>)}</div>
      </Panel>
      <Inspector selected={selected} events={events}/>
    </div>
    <Panel title="Execution log" detail="Inspect the evidence behind each action." action={<Link className="text-link" to={`/reasoning?session=${sessionId}`}>Reasoning trace <ArrowRight size={15}/></Link>}>
      <div className="log-controls"><Segmented options={logTabs} value={tab} onChange={setTab} label="Event category"/>
        <div className="event-filters"><label className="search-field"><Search size={16}/><input aria-label="Search execution events" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search events"/></label>
          <select aria-label="Filter by agent" value={agentFilter} onChange={event => setAgentFilter(event.target.value)}><option value="">All agents</option>
            {agentIds.map(id => <option key={id} value={id}>{agents[id].name}</option>)}</select>
          <select aria-label="Filter by iteration" value={iteration} onChange={event => setIteration(event.target.value)}><option value="">All attempts</option>
            {Array.from({ length: attempt }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}</select></div>
      </div><EventList events={visible}/>
    </Panel>
    <Panel title="Iteration timeline"><Iterations events={events}/></Panel>
  </>
}

function Tree({ events }: { events: EventRow[] }) {
  const created = events.filter(item => item.type === 'BRANCH_CREATED')
  const chosen = events.findLast(item => item.type === 'BRANCH_SELECTED')?.payload.image_id
  const base: Node[] = [{ id: 'root', position: { x: 255, y: 10 }, data: { label: 'Optimization objective' }, className: 'tree-root' }]
  const treeEdges: Edge[] = []
  const rows = [0, 0, 0]
  created.forEach(event => {
    const id = String(event.payload.node_id)
    const depth = Number(event.payload.depth)
    const index = rows[depth]++
    const evaluated = events.findLast(row => row.payload.node_id === id && row.type !== 'BRANCH_CREATED')
    const result = evaluated?.payload.result as Attempt | undefined
    const strategy = event.payload.strategy as Strategy
    const chosenNode = chosen && result?.image_id === chosen
    base.push({ id, position: { x: index * 230 + (depth === 2 ? 100 : 0), y: depth * 110 }, className: chosenNode ? 'tree-chosen' : evaluated?.type === 'BRANCH_PRUNED' ? 'tree-pruned' : '',
      data: { label: <span><b>{strategy.format} · {strategy.quality}</b><br/>{chosenNode ? 'Selected · ' : ''}{result ? `SSIM ${compactNumber(result.metrics.ssim, 3)} · ${formatBytes(result.metrics.bytes)}` : evaluated ? 'Pruned' : 'Proposed'}</span> } })
    treeEdges.push({ id, source: String(event.payload.parent_id ?? 'root'), target: id, markerEnd: { type: MarkerType.ArrowClosed } })
  })
  const [node, setNode] = useState('root')
  return <>
    <div className="network tree"><ReactFlow nodes={base} edges={treeEdges} nodesDraggable={false} nodesConnectable={false}
      onNodeClick={(_, item) => setNode(item.id)} fitView zoomOnScroll={false}>
      <Background gap={20} color="#9EB5C9"/><Controls showInteractive={false}/></ReactFlow></div>
    <EventList events={events.filter(event => node === 'root' ? event.type.startsWith('BRANCH_') : event.payload.node_id === node)}/>
  </>
}

const methodEventTypes: Record<Method, string[]> = {
  input_output: ['OBSERVATION', 'DECISION_SUMMARY', 'TOOL_COMPLETED', 'QUALITY_MEASURED'],
  cot: ['DECISION_SUMMARY', 'QUALITY_MEASURED'],
  few_shot: ['FEW_SHOT_SELECTED', 'DECISION_SUMMARY', 'QUALITY_MEASURED'],
  self_consistency: ['PROPOSAL_CREATED', 'AGGREGATION', 'QUALITY_MEASURED'],
  tree_of_thought: ['BRANCH_CREATED', 'BRANCH_EVALUATED', 'BRANCH_PRUNED', 'BRANCH_SELECTED'],
  react: ['REACT_REASON', 'ITERATION_STARTED', 'REACT_OBSERVE', 'ADAPTATION_MEASURED'],
  react_reflection: ['REACT_REASON', 'ITERATION_STARTED', 'REACT_OBSERVE', 'REFLECTION_CREATED', 'STRATEGY_REVISED', 'ADAPTATION_MEASURED'],
}

export function ReasoningLab() {
  const [parameters, setParameters] = useSearchParams()
  const selectedSession = parameters.get('session') ?? undefined
  const session = useSession(selectedSession)
  const trace = useTimeline(selectedSession, session.data?.status)
  const history = useApi<Session[]>('/sessions')
  const navigate = useNavigate()
  const [method, setMethod] = useState<Method>('react_reflection')
  const active = session.data?.objective?.method ?? method
  const info = methods[active]
  const entries = trace.events.filter(event => methodEventTypes[active].includes(event.type))
  return <><PageHeading title="Reasoning Lab" sub="Explore how each method selects and tests compression strategies."/>
    <div className="columns main-side reasoning-layout">
      <Panel title={info[0]} detail={info[1]} action={<ButtonLink to={`/studio?method=${active}`} primary><Play size={16}/> Use method</ButtonLink>}>
        <label>Inspect a session<select value={selectedSession ?? ''} onChange={event => event.target.value ? setParameters({ session: event.target.value }) : setParameters({})}>
          <option value="">Select a recorded or active session</option>{history.data?.filter(item => item.objective).map(item =>
            <option value={item.id} key={item.id}>{item.images[0]?.profile.name} · {methods[item.objective!.method][0]}</option>)}
          {selectedSession && !history.data?.some(item => item.id === selectedSession) && <option value={selectedSession}>{selectedSession.slice(0, 8)}</option>}
        </select></label>
        <ErrorBox message={session.error?.message}/>
        {!entries.length ? <Empty icon={GitBranch} title="Select a session to see its reasoning trace."/>
          : active === 'tree_of_thought' ? <Tree events={trace.events}/>
            : <ReasoningTrace method={active} events={entries}/>}
        {active === 'few_shot' && <Link className="text-link" to="/evaluation">Compare few-shot and zero-shot results <ArrowRight size={15}/></Link>}
      </Panel>
      <Panel title="Methods"><div className="method-list">{Object.entries(methods).map(([id, item]) =>
        <button className={id === active ? 'selected' : ''} key={id} onClick={() => { setMethod(id as Method); navigate('/reasoning') }}>
          <SlidersHorizontal size={16}/><span><b>{item[0]}</b><small>{item[1]}</small></span></button>)}</div></Panel>
    </div></>
}

function ReasoningTrace({ method, events }: { method: Method; events: EventRow[] }) {
  const proposals = events.filter(item => item.type === 'PROPOSAL_CREATED')
  const decisions = events.filter(item => item.type === 'DECISION_SUMMARY')
  return <>
    {method === 'self_consistency' && proposals.length > 0 && <div className="columns three">
      {proposals.map(item => { const strategy = item.payload.strategy as Strategy; return <article className="inset" key={item.id}>
        <h3>{item.summary}</h3><p>{strategy.format} · {strategy.lossless ? 'Lossless' : `Quality ${strategy.quality}`}</p>
        <small>Scale {strategy.scale_percent}%</small></article> })}</div>}
    {(method === 'cot' || method === 'few_shot') && decisions.length > 0 && <div className="decision-steps">
      {((decisions[0].payload.stages ?? []) as { name: string; summary: string }[]).map(stage => <div className="inset" key={stage.name}><h3>{stage.name}</h3><p>{stage.summary}</p></div>)}</div>}
    {(method === 'react' || method === 'react_reflection') && <div className="flow-labels">
      <span>Reason</span><ArrowRight size={16}/><span>Act</span><ArrowRight size={16}/><span>Observe</span>
      {method === 'react_reflection' && <><ArrowRight size={16}/><span>Reflect</span></>}
    </div>}
    <EventList events={events}/>
  </>
}
