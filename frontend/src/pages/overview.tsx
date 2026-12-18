import { useRef, useState, type DragEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Activity, ArrowDownToLine, ArrowLeftRight, ArrowRight, Beaker, BookOpenCheck, BrainCircuit, Check,
  Clock3, FileImage, Images, Maximize, MessageSquareText, Network, ScanLine, Upload, X,
} from 'lucide-react'
import { AgentGraph } from '../agent-network'
import { api, downloadUrl, imageUrl, post, useApi, useSession, useTimeline } from '../api'
import {
  agents, clock, compactNumber, errorText, formatBytes, methods, percent, running, titleCase,
  type AgentId, type Attempt, type EventRow, type Evaluation, type Experience, type Session,
} from '../domain'
import { AgentLabel, ErrorBox, Json, Panel, Segmented, Status } from '../ui'
import { Inspector } from './observatory'

const tabs = ['Conversation', 'Tools', 'Memory', 'Shared state'] as const
type ActivityTab = typeof tabs[number]

function inTab(event: EventRow, tab: ActivityTab) {
  if (tab === 'Conversation') return event.type === 'MESSAGE_RECEIVED'
  if (tab === 'Tools') return event.type.startsWith('TOOL_')
  if (tab === 'Memory') return event.type.startsWith('MEMORY_')
  return event.type.startsWith('SHARED_STATE_') || event.type === 'OBSERVATION'
}

function AgentActivity({ trace, tab }: { trace: EventRow[]; tab: ActivityTab }) {
  const rows = trace.filter(item => inTab(item, tab)).slice(-6).reverse()
  return <div className="orchestration-feed" aria-label={tab}>
    {rows.length ? rows.map(item => {
      const owner = (item.payload.sender || item.agent_id) as AgentId | undefined
      return <details className="feed-message" key={item.id}><summary>
        {owner ? <AgentLabel id={owner} compact/> : <span className="muted">System</span>}
        <span>{item.summary}</span><time dateTime={item.timestamp}>{clock(item.timestamp)}</time>
      </summary><Json data={item.payload}/></details>
    }) : <div className="feed-empty"><MessageSquareText size={18}/><span>{tab === 'Conversation' ? 'Messages appear when agents exchange them.' : 'No recorded activity in this view.'}</span></div>}
  </div>
}

function PhotoPair({ original, candidate, fallback }: {
  original: Session['images'][number]; candidate?: Attempt | null; fallback?: React.ReactNode
}) {
  const [compare, setCompare] = useState(false)
  const [split, setSplit] = useState(50)
  const [zoom, setZoom] = useState(1)
  const [full, setFull] = useState(false)
  const fullDialog = useRef<HTMLDialogElement>(null)
  const originalSrc = imageUrl(original.id)
  const optimizedSrc = candidate ? imageUrl(candidate.image_id) : undefined
  const resolution = (width: number, height: number) => `${width} × ${height}`
  async function openPreview() {
    setFull(true)
    await new Promise(requestAnimationFrame)
    fullDialog.current?.showModal()
  }
  return <>
    <div className={`workbench-photos ${compare && optimizedSrc ? 'workbench-wipe' : ''}`}>
      {compare && optimizedSrc ? <div className="workbench-wipe-view">
        <img src={originalSrc} alt="Original image" style={{ transform: `scale(${zoom})` }}/>
        <div className="wipe-layer" style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
          <img src={optimizedSrc} alt="Optimized result" style={{ transform: `scale(${zoom})` }}/>
        </div>
        <i style={{ left: `${split}%` }} aria-hidden="true"><ArrowLeftRight size={17}/></i>
        <span className="photo-label">Original</span><span className="photo-label after">Optimized</span>
        <input className="wipe-range" type="range" min={0} max={100} value={split} onChange={event => setSplit(event.currentTarget.valueAsNumber)} aria-label="Before and after comparison position"/>
      </div> : <>
        <figure className="workbench-image">
          <img src={originalSrc} alt="Original image" style={{ transform: `scale(${zoom})` }}/>
          <figcaption className="photo-label">Original</figcaption>
          <span className="photo-file"><FileImage size={14}/>{formatBytes(original.profile.bytes)} · {resolution(original.profile.width, original.profile.height)}</span>
        </figure>
        {candidate && optimizedSrc ? <figure className="workbench-image">
          <img src={optimizedSrc} alt="Optimized image" style={{ transform: `scale(${zoom})` }}/>
          <figcaption className="photo-label after">Optimized</figcaption>
          <span className="photo-file"><FileImage size={14}/>{formatBytes(candidate.metrics.bytes)} · {resolution(candidate.metrics.width, candidate.metrics.height)}</span>
        </figure> : <div className="workbench-pending">{fallback || <><ScanLine size={26}/><strong>No measured output yet</strong></>}</div>}
      </>}
      {candidate && <button type="button" className="photo-switch" aria-label={compare ? 'Show side by side' : 'Compare with slider'} onClick={() => setCompare(!compare)}><ArrowLeftRight size={18}/></button>}
    </div>
    <div className="photo-tools">
      {candidate && <button className="btn quiet" onClick={() => setCompare(!compare)}><ArrowLeftRight size={15}/>{compare ? 'Side by side' : 'Comparison slider'}</button>}
      <label>Zoom <input type="range" min="1" max="2.25" step=".05" value={zoom} onChange={event => setZoom(event.target.valueAsNumber)} aria-label="Preview zoom"/></label>
      <button className="icon-btn" aria-label="Open full-size preview" onClick={() => void openPreview()}><Maximize size={15}/></button>
    </div>
    {full && <dialog className="glass preview-dialog" ref={fullDialog} aria-label="Full-size image comparison" onCancel={() => setFull(false)}>
      <div><h2>Image preview</h2><button className="btn" onClick={() => { fullDialog.current?.close(); setFull(false) }}><X size={16}/> Close</button></div>
      <div className="fullscreen-pair"><img src={originalSrc} alt="Full-size original"/>{optimizedSrc && <img src={optimizedSrc} alt="Full-size optimized image"/>}</div>
    </dialog>}
  </>
}

function Metrics({ attempt }: { attempt: Attempt }) {
  const result = attempt.metrics
  const metrics = [
    ['Size reduction', percent(result.reduction_pct)], ['SSIM', compactNumber(result.ssim, 3)],
    ['PSNR', result.psnr_infinite ? '∞ dB' : `${compactNumber(result.psnr)} dB`], ['Format', result.format],
  ]
  return <div className="ocean-metrics">
    <dl>{metrics.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    {result.valid ? <a className="btn primary" href={downloadUrl(attempt.image_id)} download><ArrowDownToLine size={17}/> Download</a>
      : <span className="muted">Review the unmet constraints in Results.</span>}
  </div>
}

function ProgressTimeline({ events, session }: { events: EventRow[]; session?: Session }) {
  const entries = events.filter(item => item.type === 'ITERATION_COMPLETED')
  const current = events.findLast(item => item.type === 'ITERATION_STARTED')?.iteration
  const slots = session?.objective?.budget.max_attempts ?? 5
  return <div className="overview-steps" aria-label="Iterations">
    {Array.from({ length: slots }, (_, index) => {
      const step = index + 1
      const record = entries.find(item => item.iteration === step)
      const status = record ? 'completed' : current === step ? 'working' : 'idle'
      return <div key={step} className={status}><span>{record ? <Check size={15}/> : step}</span>
        <small>{record ? 'Measured' : current === step ? 'Running' : `Attempt ${step}`}</small>
      </div>
    })}
  </div>
}

export function Overview() {
  const navigate = useNavigate()
  const [parameters, setParameters] = useSearchParams()
  const history = useApi<Session[]>('/sessions')
  const experiments = useApi<Evaluation[]>('/evaluation/runs')
  const memory = useApi<Experience[]>('/memory/experiences')
  const coverage = useApi<{ status: string }[]>('/coverage')
  const records = history.data ?? []
  const ids = parameters.get('session') ?? records.find(item => running.has(item.status))?.id
    ?? records.find(item => item.result?.candidate)?.id ?? records.find(item => item.images.length)?.id
  const session = useSession(ids)
  const current = session.data
  const trace = useTimeline(ids, current?.status)
  const selectedImage = current?.images.find(image => image.role === 'original')
  const candidate = current?.result?.candidate ?? (trace.events.findLast(item => item.type === 'QUALITY_MEASURED')?.payload as unknown as Attempt | undefined)
  const [selected, setSelected] = useState<AgentId>('optimization')
  const [inspect, setInspect] = useState(false)
  const [tab, setTab] = useState<ActivityTab>('Conversation')
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const active = Boolean(current && running.has(current.status))
  const latest = experiments.data?.find(item => item.status === 'RUNNING' || item.status === 'COMPLETED')
  const verified = coverage.data?.filter(item => item.status === 'Demonstrated').length
  async function upload(image?: File) {
    if (!image || uploading) return
    setError('')
    if (!/\.(jpe?g|png|webp)$/i.test(image.name)) { setError('Choose a JPG, JPEG, PNG or WebP image.'); return }
    setUploading(true)
    try {
      const draft = await post<{ id: string }>('/sessions')
      const body = new FormData()
      body.append('file', image)
      await api(`/sessions/${draft.id}/image`, { method: 'POST', body })
      navigate(`/studio?session=${draft.id}`)
    } catch (failure) { setError(errorText(failure)) }
    finally { setUploading(false) }
  }
  function drop(event: DragEvent<HTMLElement>) {
    event.preventDefault(); setDragging(false)
    void upload(event.dataTransfer.files[0])
  }
  return <div className="operations">
    <div className="workbench-column">
      <Panel className={`workbench-panel ${dragging ? 'workbench-dragging' : ''}`}>
        <div onDragOver={event => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={drop}>
          <header className="workbench-heading"><div className="workspace-title"><span><Images size={24}/></span><div><h1>Optimization Studio</h1>
            {current?.objective && <p>{selectedImage?.profile.name} · {methods[current.objective.method][0]}</p>}</div></div>
            <button className="btn primary" disabled={uploading} onClick={() => file.current?.click()}><Upload size={17}/> {uploading ? 'Uploading…' : 'Upload image'}</button>
          </header>
          <input ref={file} type="file" className="sr-only" accept=".jpg,.jpeg,.png,.webp" aria-label="Upload image from Overview" onChange={event => void upload(event.currentTarget.files?.[0])}/>
          <ErrorBox message={error || current?.result?.error}/>
          {selectedImage ? <PhotoPair key={selectedImage.id} original={selectedImage} candidate={candidate}
            fallback={active ? <><Activity size={24}/><strong>Waiting for the first measured candidate</strong></> : undefined}/>
            : <button className="ocean-upload" onClick={() => file.current?.click()} disabled={uploading}>
              <span><Upload size={33} strokeWidth={1.5}/></span><strong>Drop an image to begin</strong>
              <small>JPG, JPEG, PNG or WebP · up to 25 MB</small><span className="ocean-choose">Browse files</span>
            </button>}
          {candidate ? <Metrics attempt={candidate}/> : <div className="workbench-footer"><span className="muted">{selectedImage ? 'Measurements appear after encoding.' : 'Use Studio to choose the objective and reasoning method.'}</span>
            <Link className="text-link" to={ids && current?.status === 'READY' ? `/studio?session=${ids}` : '/studio'}>Open Studio <ArrowRight size={15}/></Link></div>}
        </div>
      </Panel>
      <div className="workbench-lower">
        <Panel title="Recent sessions" className="recent-panel" action={<Link className="text-link" to="/history">View all <ArrowRight size={14}/></Link>}>
          {records.length ? <div className="recent-rows">{records.filter(item => item.images.length).slice(0, 3).map(item => {
            const original = item.images.find(image => image.role === 'original')
            return <button key={item.id} className="recent-row" aria-pressed={item.id === ids} onClick={() => setParameters({ session: item.id })}>
              {original && <img src={imageUrl(original.id)} alt=""/>}<span><b>{original?.profile.name || 'Session'}</b>
                <small>{formatBytes(original?.profile.bytes)}{item.result?.candidate ? ` → ${formatBytes(item.result.candidate.metrics.bytes)}` : ''}</small></span>
              <span className={`recent-state ${item.status.toLowerCase()}`} title={titleCase(item.status)}>{item.status === 'SUCCEEDED' ? <Check size={14}/> : <Activity size={13}/>}</span>
            </button>
          })}</div> : <p className="muted">Sessions will appear after you upload an image.</p>}
        </Panel>
        <Panel title="Iteration timeline" className="timeline-panel" action={ids && <Link className="icon-btn" aria-label="Open iteration timeline" to={`/observatory/${ids}`}><Clock3 size={16}/></Link>}>
          <ProgressTimeline events={trace.events} session={current}/>
        </Panel>
      </div>
    </div>
    <Panel className="orchestration-panel">
      <header className="workbench-heading"><div className="workspace-title"><span><Network size={24}/></span>
        <div><h2>Agent Orchestration</h2><p>{current ? (active ? 'Live execution' : current.result ? 'Recorded execution' : 'Awaiting execution') : 'Awaiting a session'}</p></div></div>
        <Status value={active ? trace.connection : current ? current.status : 'Idle'}/>
      </header>
      <AgentGraph events={trace.events} selected={selected} compact packets={trace.messages}
        onSelect={agent => { setSelected(agent); setInspect(true) }}/>
      <section className="orchestration-log">
        <div className="orchestration-log-head"><MessageSquareText size={17}/><Segmented options={tabs} value={tab} onChange={setTab} label="Orchestration details"/></div>
        <AgentActivity trace={trace.events} tab={tab}/>
      </section>
      <Link className="text-link orchestration-link" to={ids ? `/observatory/${ids}` : '/observatory'}>Open Observatory <ArrowRight size={15}/></Link>
      {inspect && <div className="floating-inspector"><header><strong>{agents[selected].name}</strong><button className="icon-btn" aria-label="Close agent inspector" onClick={() => setInspect(false)}><X size={16}/></button></header>
        <Inspector selected={selected} events={trace.events}/></div>}
    </Panel>
    <section className="operations-links glass" aria-label="Project evidence">
      <Link to={latest ? `/evaluation?run=${latest.id}` : '/evaluation'}><Beaker size={19}/><span><b>Evaluation and analysis</b><small>{latest ? titleCase(latest.status) : 'Compare reasoning methods'}</small></span><ArrowRight size={16}/></Link>
      <Link to="/memory"><BrainCircuit size={19}/><span><b>Memory</b><small>{memory.data?.length ?? 0} reusable experiences</small></span><ArrowRight size={16}/></Link>
      <Link to="/coverage"><BookOpenCheck size={19}/><span><b>Assignment coverage</b><small>{verified === undefined ? 'Execution evidence' : `${verified} of 13 demonstrated`}</small></span><ArrowRight size={16}/></Link>
    </section>
  </div>
}
