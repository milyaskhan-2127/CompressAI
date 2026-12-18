import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeftRight, ArrowRight, BrainCircuit, Check, History, Image as ImageIcon, Search, Trash2, ZoomIn } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { api, downloadUrl, imageUrl, post, prefix, useApi, useSession } from '../api'
import {
  compactNumber, date, errorText, formatBytes, methods, percent, running, titleCase,
  type Attempt, type EventRow, type Experience, type Session,
} from '../domain'
import {
  ButtonLink, ConfirmButton, Details, Download, Empty, ErrorBox, InspectorValue, Json, Loading,
  Notice, PageHeading, Panel, Segmented, Source, Stat, Status,
} from '../ui'
import { EventList, SessionChooser } from './observatory'

export function ResultsLanding() {
  return <SessionChooser title="Image Results" sub="Compare originals and measured output candidates." actionPath="results" icon={ImageIcon}/>
}

export function Results() {
  const { sessionId } = useParams()
  const session = useSession(sessionId)
  const query = useApi<Attempt[]>(`/sessions/${sessionId}/attempts`, Boolean(sessionId))
  const [candidateId, setCandidate] = useState('')
  const [split, setSplit] = useState(52)
  const [zoom, setZoom] = useState(1)
  const [showFull, setShowFull] = useState(false)
  const fullPreview = useRef<HTMLDialogElement>(null)
  const [acknowledged, setAcknowledged] = useState(false)
  useEffect(() => {
    if (showFull && !fullPreview.current?.open) fullPreview.current?.showModal()
  }, [showFull])
  const chosen = query.data?.find(item => item.image_id === candidateId) ?? session.data?.result?.candidate
  const original = session.data?.images.find(item => item.role === 'original')
  if (session.isPending) return <Loading label="Loading result"/>
  if (!session.data) return <><PageHeading title="Image Results"/><ErrorBox message={session.error?.message}/></>
  const result = session.data.result
  const metrics = chosen?.metrics
  return <><PageHeading title="Image Results" sub={original?.profile.name ?? 'Optimization session'}
    action={<div className="actions"><Status value={session.data.status}/>
      <ButtonLink to={`/observatory/${sessionId}`}><History size={16}/> Execution trace</ButtonLink></div>}/>
    <ErrorBox message={result?.error}/>
    {!metrics || !original || !chosen ? <Panel><Empty icon={ImageIcon} title="No selected output"
      message={result ? titleCase(result.reason) : 'Open the Observatory to follow the current run.'}/></Panel> : <>
      {!metrics.valid && <Notice>This candidate missed {metrics.failed_constraints.map(titleCase).join(', ')}. The session retained it for inspection.</Notice>}
      <div className="stats-grid">
        <Stat label="Output size" value={formatBytes(metrics.bytes)} help={`Original ${formatBytes(original.profile.bytes)}`}/>
        <Stat label="Size reduction" value={percent(metrics.reduction_pct)} help={`${compactNumber(metrics.ratio)}:1 compression ratio`}/>
        <Stat label="SSIM" value={compactNumber(metrics.ssim, 4)} help="Structural similarity"/>
        <Stat label="PSNR" value={metrics.psnr_infinite ? '∞ dB' : `${compactNumber(metrics.psnr)} dB`} help={metrics.psnr_infinite ? 'Equivalent measured pixels' : 'Peak signal-to-noise ratio'}/>
      </div>
      <div className="columns main-side">
        <Panel title="Before and after" action={<button className="btn" onClick={() => setShowFull(true)}><ZoomIn size={16}/> Full-size preview</button>}>
          <div className="comparison checker">
            <div>
              <img alt="Original image" src={imageUrl(original.id)} style={{ transform: `scale(${zoom})` }}/>
              <div className="wipe-layer" style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
                <img alt="Optimized image" src={imageUrl(chosen.image_id)} style={{ transform: `scale(${zoom})` }}/>
              </div>
            </div>
            <div className="compare-label original">Original</div><div className="compare-label optimized">Optimized</div>
            <div className="comparison-divider" style={{ left: `${split}%` }}><span><ArrowLeftRight size={17}/></span></div>
            <input type="range" min="0" max="100" value={split} onChange={event => setSplit(event.target.valueAsNumber)} aria-label="Before and after comparison position"/>
          </div>
          <div className="compare-tools"><label><ZoomIn size={16}/> Zoom <input type="range" min="1" max="2.5" step=".1" value={zoom}
            onChange={event => setZoom(event.target.valueAsNumber)} aria-label="Image zoom"/></label><span>{Math.round(zoom * 100)}%</span></div>
        </Panel>
        <Panel title="Output details">
          <InspectorValue label="Format" value={metrics.format}/><InspectorValue label="Resolution" value={`${metrics.width} × ${metrics.height}`}/>
          <InspectorValue label="Transparency" value={original.profile.transparent ? (metrics.alpha_preserved ? 'Preserved' : 'Changed') : 'Original is opaque'}/>
          <InspectorValue label="Selected attempt" value={chosen.iteration}/><InspectorValue label="Termination" value={result ? titleCase(result.reason) : 'Running'}/>
          <h3 className="constraint-heading">Constraint checks</h3>
          <ul className="checks">{Object.entries(metrics.checks).map(([key, ok]) => <li key={key}><Check size={16} className={ok ? 'good-icon' : 'warn-icon'}/>{titleCase(key)}<strong>{ok ? 'Passed' : 'Missed'}</strong></li>)}</ul>
          {metrics.safe && !metrics.valid && <label className="inline-check"><input type="checkbox" checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)}/> I accept the unmet constraints.</label>}
          <div className="actions wrap">
            {metrics.safe && (metrics.valid || acknowledged) && <Download href={downloadUrl(chosen.image_id, acknowledged)}>Download image</Download>}
            <Download href={`${prefix}/sessions/${sessionId}/report`}>PDF report</Download>
            <Download href={`${prefix}/sessions/${sessionId}/report?format=json`}>JSON trace</Download>
          </div>
        </Panel>
      </div>
      {showFull && <dialog ref={fullPreview} className="preview-dialog glass" aria-label="Full-size result"
        onCancel={() => setShowFull(false)}>
        <div><h2>Full-size preview</h2><button className="btn" autoFocus onClick={() => setShowFull(false)}>Close</button></div>
        <img src={imageUrl(chosen.image_id)} alt="Selected optimized image at full size"/></dialog>}
    </>}
    <Panel title="Measured candidates" action={<ButtonLink to="/studio">New optimization <ArrowRight size={16}/></ButtonLink>}>
      {query.data?.length ? <div className="candidate-grid">{query.data.map(item =>
        <button className={`inset candidate ${chosen?.image_id === item.image_id ? 'selected' : ''}`} key={item.image_id}
          aria-pressed={chosen?.image_id === item.image_id} onClick={() => { setCandidate(item.image_id); setAcknowledged(false) }}>
          <img src={imageUrl(item.image_id)} alt=""/><b>Attempt {item.iteration} · {item.metrics.format}</b>
          <span>{formatBytes(item.metrics.bytes)} · SSIM {compactNumber(item.metrics.ssim, 3)}</span>
        </button>)}</div> : <Empty title="No candidate has been measured."/>}
    </Panel>
  </>
}

export function HistoryPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [method, setMethod] = useState('')
  const [offset, setOffset] = useState(0)
  const [selected, setSelected] = useState('')
  const [error, setError] = useState('')
  const queryClient = useQueryClient()
  const query = useApi<Session[]>(`/sessions?search=${encodeURIComponent(search)}&status=${status}&method=${method}&limit=30&offset=${offset}`)
  const records = query.data ?? []
  async function remove() {
    try {
      await api(`/sessions/${selected}?confirm=true`, { method: 'DELETE' })
      setSelected('')
      await queryClient.invalidateQueries({ predicate: item => String(item.queryKey[0]).startsWith('/sessions') })
    } catch (failure) { setError(errorText(failure)) }
  }
  return <><PageHeading title="Session History" sub="Inspect, replay, or manage sessions stored on this device." action={<ButtonLink to="/studio" primary>New optimization <ArrowRight size={16}/></ButtonLink>}/>
    <Panel title="Local sessions">
      <div className="event-filters"><label className="search-field"><Search size={16}/><input aria-label="Search sessions" placeholder="Image name or session ID" value={search}
        onChange={event => { setSearch(event.target.value); setOffset(0) }}/></label>
        <select aria-label="Session status" value={status} onChange={event => { setStatus(event.target.value); setOffset(0) }}>
          <option value="">Any status</option>{['SUCCEEDED', 'UNMET_CONSTRAINTS', 'CANCELLED', 'FAILED', 'RUNNING', 'READY'].map(item =>
            <option key={item} value={item}>{titleCase(item)}</option>)}</select>
        <select aria-label="Session method" value={method} onChange={event => { setMethod(event.target.value); setOffset(0) }}>
          <option value="">Any method</option>{Object.entries(methods).map(([key, value]) => <option key={key} value={key}>{value[0]}</option>)}</select></div>
      <ErrorBox message={error || query.error?.message}/>
      {query.isPending ? <Loading/> : records.length ? <div className="history-timeline">{records.map(item => {
        const original = item.images.find(image => image.role === 'original')
        return <article key={item.id} className="history-entry">
          <time dateTime={item.created_at}>{date(item.created_at)}</time>
          <div className="history-entry-body">
            {original ? <img src={imageUrl(original.id)} alt=""/> : <ImageIcon size={22}/>}
            <div><h3>{original?.profile.name ?? 'Unstarted session'}</h3>
              <p>{item.objective ? methods[item.objective.method][0] : 'Draft session'}
                {item.result?.candidate && ` · ${formatBytes(original?.profile.bytes)} → ${formatBytes(item.result.candidate.metrics.bytes)}`}</p></div>
            <Status value={item.status}/>
            <Link className="text-link" to={`/observatory/${item.id}`}>{running.has(item.status) ? 'Open live' : 'Inspect'} <ArrowRight size={14}/></Link>
          </div>
        </article>
      })}</div> : <Empty icon={History} title="No matching sessions"/>}
      {(offset > 0 || records.length === 30) && <div className="actions panel-footer"><button className="btn" disabled={!offset} onClick={() => setOffset(Math.max(0, offset - 30))}>Previous</button>
        <button className="btn" disabled={records.length < 30} onClick={() => setOffset(offset + 30)}>Next</button></div>}
    </Panel>
    <Panel title="Manage local history"><div className="actions wrap"><select aria-label="Session to remove" value={selected} onChange={event => setSelected(event.target.value)}>
      <option value="">Select a session to remove</option>{records.filter(item => !running.has(item.status)).map(item => <option value={item.id} key={item.id}>
        {item.images[0]?.profile.name || item.id.slice(0, 8)} · {date(item.created_at)}</option>)}</select>
      <ConfirmButton disabled={!selected} message="Remove this session and its local image files?" onConfirm={() => void remove()}><Trash2 size={16}/> Remove session</ConfirmButton></div></Panel>
  </>
}

export function MemoryPage() {
  const tabs = ['Episodic experiences', 'Short-term memory', 'Retrieval and influence'] as const
  const [tab, setTab] = useState<typeof tabs[number]>(tabs[0])
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState('')
  const [selected, setSelected] = useState('')
  const [enabled, setEnabled] = useState('')
  const [disabled, setDisabled] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const experiences = useApi<Experience[]>(`/memory/experiences?search=${encodeURIComponent(search)}`)
  const retrievals = useApi<EventRow[]>('/memory/retrievals')
  const history = useApi<Session[]>('/sessions')
  const events = useApi<EventRow[]>(`/sessions/${selected}/events`, Boolean(selected))
  const onRun = useSession(enabled || undefined)
  const offRun = useSession(disabled || undefined)
  const items = useMemo(() => (experiences.data ?? []).filter(item => !kind || String(item.data.successful) === kind), [experiences.data, kind])
  async function clear() {
    try { await api('/memory/experiences?confirm=true', { method: 'DELETE' }); await queryClient.invalidateQueries({ predicate: item => String(item.queryKey[0]).startsWith('/memory') }) }
    catch (failure) { setError(errorText(failure)) }
  }
  async function makeDraft(id: string, memory: boolean) {
    try { const draft = await post<{ id: string }>(`/datasets/${id}/session?memory=${memory}`); navigate(`/studio?session=${draft.id}`) }
    catch (failure) { setError(errorText(failure)) }
  }
  return <><PageHeading title="Memory Explorer" sub="Inspect what was retained, retrieved, and applied to a later decision."/>
    <ErrorBox message={error}/>
    <Panel title="Memory records" action={<BrainCircuit size={20}/>}>
      <Segmented options={tabs} value={tab} onChange={setTab} label="Memory view"/>
      {tab === 'Episodic experiences' && <><div className="event-filters">
        <label className="search-field"><Search size={16}/><input value={search} aria-label="Search experiences" placeholder="Search experiences" onChange={event => setSearch(event.target.value)}/></label>
        <select aria-label="Experience outcome" value={kind} onChange={event => setKind(event.target.value)}><option value="">All outcomes</option><option value="true">Successful</option><option value="false">Unsuccessful</option></select>
        <ConfirmButton disabled={!items.length} message="Clear all reusable experiences?" onConfirm={() => void clear()}><Trash2 size={15}/> Clear memory</ConfirmButton></div>
        {experiences.isPending ? <Loading/> : items.length ? <div className="experience-grid">{items.map(item => <div className="inset" key={item.id}>
          <h3>{item.data.profile.category ?? item.data.profile.name}</h3><p>{item.data.lesson}</p>
          <div className="actions"><Status value={item.data.successful ? 'Succeeded' : 'Objective unmet'}/><small>{date(item.created_at)}</small></div>
          <InspectorValue label="Measured quality" value={compactNumber(item.data.measurements.ssim, 3)}/>
          <InspectorValue label="Strategy" value={`${item.data.strategy.format} · quality ${item.data.strategy.quality}`}/>
          {item.session_id && <Link className="text-link" to={`/observatory/${item.session_id}`}>Source session <ArrowRight size={15}/></Link>}
          <Details summary="Stored evidence"><Json data={item.data}/></Details>
        </div>)}</div> : <Empty icon={BrainCircuit} title="No reusable experiences" message="A measured run can save a useful result or a documented failure lesson."/>}</>}
      {tab === 'Short-term memory' && <><label className="top-space">Session<select value={selected} onChange={event => setSelected(event.target.value)}>
        <option value="">Choose a recorded session</option>{history.data?.map(item => <option value={item.id} key={item.id}>{item.images[0]?.profile.name || item.id.slice(0, 8)}</option>)}</select></label>
        <EventList events={(events.data ?? []).filter(event => ['MEMORY_CREATED', 'MEMORY_READ', 'MEMORY_UPDATED', 'MEMORY_CLOSED'].includes(event.type)
          || event.payload.kind === 'duplicate_avoidance')}/></>}
      {tab === 'Retrieval and influence' && <>
        <div className="memory-relationships">{(retrievals.data ?? []).filter(event => typeof event.payload.experience_id === 'string').slice(0, 6).map(event => {
          const experience = (experiences.data ?? []).find(item => item.id === event.payload.experience_id)
          const link = (id: string, label: string) => <Link className="text-link" to={`/observatory/${id}`}>{label}</Link>
          return <div className="inset memory-relationship" key={event.id}>
            {experience?.session_id ? link(experience.session_id, 'Source session') : <span>Stored experience</span>}
            <ArrowRight size={15}/><span>{experience?.data.lesson ?? event.summary}</span><ArrowRight size={15}/>
            {link(event.session_id, 'Applied session')}
          </div>
        })}</div>
        <EventList events={retrievals.data ?? []}/>
      </>}
    </Panel>
    <Panel title="Controlled memory comparison" detail="Run the same target image with memory enabled and disabled.">
      <div className="actions wrap"><button className="btn" onClick={() => void makeDraft('memory-source', true)}>Build an experience</button>
        <button className="btn" onClick={() => void makeDraft('memory-target', false)}>Target with memory off</button>
        <button className="btn primary" onClick={() => void makeDraft('memory-target', true)}>Target with memory on</button></div>
      <div className="columns two top-space">{[{ name: 'Memory off', id: disabled, set: setDisabled, run: offRun.data },
        { name: 'Memory on', id: enabled, set: setEnabled, run: onRun.data }].map(item =>
        <div className="inset" key={item.name}><label>{item.name}<select value={item.id} onChange={event => item.set(event.target.value)}>
          <option value="">Select a session</option>{history.data?.filter(entry => entry.result && entry.objective?.episodic_memory === (item.name === 'Memory on'))
            .map(entry => <option value={entry.id} key={entry.id}>{entry.images[0]?.profile.name} · {entry.id.slice(0, 8)}</option>)}</select></label>
          {item.run?.result && <><Source source={item.run.source}/><InspectorValue label="Attempts" value={item.run.result.attempt_count}/>
            <InspectorValue label="Quality" value={compactNumber(item.run.result.candidate?.metrics.ssim, 3)}/>
            <InspectorValue label="Strategy" value={item.run.result.candidate ? `${item.run.result.candidate.strategy.format} · ${item.run.result.candidate.strategy.quality}` : 'No candidate'}/>
            <Link className="text-link" to={`/observatory/${item.id}`}>Inspect trace <ArrowRight size={15}/></Link></>}
        </div>)}</div>
      {onRun.data && offRun.data && onRun.data.images[0]?.profile.sha256 !== offRun.data.images[0]?.profile.sha256 &&
        <Notice>The selected sessions use different input images. Select two executions of the same target for comparison.</Notice>}
    </Panel>
  </>
}
