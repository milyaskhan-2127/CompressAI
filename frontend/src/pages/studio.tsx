import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ArrowRight, Check, FileImage, ImagePlus, ShieldCheck, SlidersHorizontal, X } from 'lucide-react'
import { api, imageUrl, post, sampleUrl, useApi, useSession } from '../api'
import { defaults, errorText, formatBytes, methods, type Budget, type Dataset, type Method, type Objective, type Profile, type Settings } from '../domain'
import { ButtonLink, Details, ErrorBox, InspectorValue, Notice, PageHeading, Panel, Toggle } from '../ui'

const allowedFile = z.object({
  name: z.string().regex(/\.(?:jpe?g|png|webp)$/i),
  size: z.number().min(1),
})
const budgetLabels: { key: keyof Budget; label: string; max: number; min: number }[] = [
  { key: 'max_attempts', label: 'Compression attempts', min: 1, max: 5 },
  { key: 'max_llm_calls', label: 'Model requests', min: 1, max: 12 },
  { key: 'max_tools', label: 'Tool executions', min: 4, max: 40 },
  { key: 'timeout_seconds', label: 'Timeout in seconds', min: 10, max: 180 },
]

export function BudgetFields({ budget, onChange }: { budget: Budget; onChange: (budget: Budget) => void }) {
  return <div className="field-grid">{budgetLabels.map(item => <label key={item.key}>{item.label}
    <input type="number" min={item.min} max={item.max} value={budget[item.key]} required
      onChange={event => onChange({ ...budget, [item.key]: event.target.valueAsNumber })}/></label>)}</div>
}

export function Studio() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [parameters, setParameters] = useSearchParams()
  const existing = parameters.get('session')
  const requestedSample = parameters.get('sample')
  const requestedMethod = parameters.get('method') as Method | null
  const validMethod = requestedMethod && requestedMethod in methods ? requestedMethod : null
  const session = useSession(existing ?? undefined)
  const settings = useApi<Settings>('/settings')
  const cases = useApi<Dataset[]>('/datasets/cases')
  const [sample, setSample] = useState(requestedSample ?? '')
  const [upload, setUpload] = useState<File>()
  const [localPreview, setLocalPreview] = useState<string>()
  const [previewDimensions, setPreviewDimensions] = useState<{ width: number; height: number }>()
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [stored, setStored] = useState<{ id: string; image: { id: string; profile: Profile } }>()
  const input = useRef<HTMLInputElement>(null)
  const usedDefaults = useRef(false)
  const form = useForm<Objective>({ defaultValues: { ...defaults, method: validMethod ?? defaults.method } })
  const value = form.watch()
  const currentSample = cases.data?.find(item => item.id === sample)
  const uploadedImage = stored?.image ?? session.data?.images.find(item => item.role === 'original')
  const profile = uploadedImage?.profile ?? currentSample?.profile
  const preview = uploadedImage ? imageUrl(uploadedImage.id) : localPreview || (sample ? sampleUrl(sample) : '')
  const formDisabled = busy || Boolean(session.data && session.data.status !== 'READY')
  useEffect(() => {
    if (session.data?.objective) {
      form.reset({ ...session.data.objective, method: validMethod ?? session.data.objective.method })
    } else if (settings.data && !usedDefaults.current && !requestedSample) {
      usedDefaults.current = true
      form.reset({ ...defaults, method: validMethod ?? defaults.method, episodic_memory: settings.data.memory_enabled,
        minimum_ssim: settings.data.default_ssim, budget: settings.data.default_budget })
    }
  }, [session.data, settings.data, validMethod, requestedSample, form])
  useEffect(() => {
    setPreviewDimensions(undefined)
    if (!upload) { setLocalPreview(undefined); return }
    const url = URL.createObjectURL(upload)
    setLocalPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [upload])
  function choose(file?: File) {
    if (!file) return
    if (!allowedFile.safeParse(file).success) { setError('Choose a JPG, JPEG, PNG or WebP image.'); return }
    if (file.size > 25 * 1024 ** 2) { setError('This image exceeds the 25 MB upload limit.'); return }
    setError(''); setStored(undefined); setSample(''); setUpload(file)
    if (existing || requestedSample) setParameters({})
  }
  function selectSample(id: string) {
    setSample(id); setUpload(undefined); setStored(undefined); setError('')
    const selected = cases.data?.find(item => item.id === id)
    if (selected) form.reset({ ...selected.objective, method: validMethod ?? value.method })
    if (existing) setParameters({})
  }
  useEffect(() => {
    if (requestedSample && currentSample && !usedDefaults.current) {
      usedDefaults.current = true
      form.reset({ ...currentSample.objective, method: validMethod ?? currentSample.objective.method })
    }
  }, [currentSample, requestedSample, form, validMethod])
  function drop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault(); setDragging(false)
    if (!formDisabled) choose(event.dataTransfer.files[0])
  }
  async function start(event: FormEvent) {
    event.preventDefault()
    if (!upload && !sample && !existing && !stored) { setError('Choose an image before starting.'); return }
    setBusy(true); setError('')
    try {
      let id = stored?.id ?? existing
      if (!id && sample) id = (await post<{ id: string }>(`/datasets/${sample}/session?method=${value.method}&memory=${value.episodic_memory}`)).id
      if (!id && upload) {
        const draft = await post<{ id: string }>('/sessions')
        const body = new FormData()
        body.append('file', upload)
        const received = await api<{ id: string } & Profile>(`/sessions/${draft.id}/image`, { method: 'POST', body })
        id = draft.id
        setStored({ id, image: { id: received.id, profile: received } })
      }
      if (!id) throw new Error('The session could not be prepared.')
      if (!existing) setParameters({ session: id }, { replace: true })
      const objective = currentSample?.split === 'evaluation' ? { ...value, episodic_memory: false } : value
      await api(`/sessions/${id}/objective`, { method: 'PUT', body: JSON.stringify(objective) })
      await post(`/sessions/${id}/start`)
      void queryClient.invalidateQueries({ queryKey: [`/sessions/${id}`] })
      void queryClient.invalidateQueries({ queryKey: ['/sessions'] })
      navigate(`/observatory/${id}`)
    } catch (problem) { setError(errorText(problem)) }
    finally { setBusy(false) }
  }
  const numeric = (key: 'target_bytes' | 'minimum_ssim', number: number) =>
    form.setValue(key, Number.isNaN(number) ? (key === 'target_bytes' ? null : 0.90) : number)
  return <>
    <PageHeading title="Optimization Studio" sub="Choose one image, set its constraints, and select how the agents will work."/>
    {settings.data && !settings.data.model && <Notice>Finish <Link className="text-link" to="/settings">NVIDIA provider setup</Link> to run live sessions.</Notice>}
    <form onSubmit={start} className="studio-form">
      <div className="columns two studio-grid">
        <div className="stack">
          <Panel title="Original image" detail="JPG, JPEG, PNG or WebP">
            <input ref={input} className="sr-only" type="file" accept=".jpg,.jpeg,.png,.webp" aria-label="Upload image"
              onChange={event => choose(event.target.files?.[0])}/>
            {preview ? <div className="upload-preview"><img src={preview} alt="Selected original" onLoad={event =>
              setPreviewDimensions({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}/>
              <button type="button" disabled={formDisabled} aria-label="Remove selected image" className="icon-btn"
                onClick={() => { setUpload(undefined); setSample(''); setStored(undefined); setParameters({}); if (input.current) input.current.value = '' }}><X size={18}/></button>
            </div> : <button type="button" className={`drop-zone ${dragging ? 'dragging' : ''}`} onClick={() => input.current?.click()}
              onDragOver={event => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={drop}>
              <span className="empty-icon"><ImagePlus size={24}/></span><strong>Drop an image here</strong><span>or browse files · up to 25 MB</span>
            </button>}
            <label className="sample-select"><FileImage size={17}/><span>Try a sample</span>
              <select aria-label="Try a sample" value={sample} disabled={formDisabled} onChange={event => selectSample(event.target.value)}>
                <option value="">Select image</option>{cases.data?.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select></label>
          </Panel>
          <Panel title="Image properties">
            {profile ? <><InspectorValue label="File" value={profile.name}/><InspectorValue label="Format" value={profile.format}/>
              <InspectorValue label="Dimensions" value={`${profile.width} × ${profile.height}`}/><InspectorValue label="Size" value={formatBytes(profile.bytes)}/>
              <InspectorValue label="Transparency" value={profile.transparent ? 'Present' : 'Opaque'}/></>
              : upload ? <><InspectorValue label="File" value={upload.name}/><InspectorValue label="Size" value={formatBytes(upload.size)}/>
                {previewDimensions && <InspectorValue label="Preview dimensions" value={`${previewDimensions.width} × ${previewDimensions.height}`}/>}
                <p className="form-note">The server verifies format, dimensions and transparency on submission.</p></>
                : <p className="muted">Image properties appear when you select an image.</p>}
          </Panel>
        </div>
        <div className="stack">
          <Panel title="Optimization objective">
            <div className="field-grid">
              <label className="field-wide">Objective<select {...form.register('goal')}><option value="max_quality">Maximize quality within a size limit</option>
                <option value="min_size">Minimize size above a quality threshold</option></select></label>
              <label>Target size in bytes<input aria-label="Target size in bytes" type="number" min="1"
                placeholder={value.goal === 'max_quality' ? '60% of original' : 'Optional'}
                value={value.target_bytes ?? ''} onChange={event => numeric('target_bytes', event.target.valueAsNumber)}/></label>
              <label>Minimum SSIM<input aria-label="Minimum SSIM" type="number" min="0" max="1" step="0.001" value={value.minimum_ssim}
                onChange={event => numeric('minimum_ssim', event.target.valueAsNumber)}/></label>
              <label className="field-wide">Output format<select {...form.register('output_format')}>
                <option value="AUTO">Automatic</option><option value="JPEG">JPEG</option><option value="PNG">PNG</option><option value="WEBP">WebP</option></select></label>
            </div>
            <Toggle label="Preserve resolution" checked={value.preserve_resolution} onChange={next => form.setValue('preserve_resolution', next)}/>
            <Toggle label="Preserve transparency" checked={value.preserve_transparency} onChange={next => form.setValue('preserve_transparency', next)}/>
          </Panel>
          <Panel title="Reasoning configuration">
            <label>Method<select aria-label="Reasoning method" {...form.register('method')}>{Object.entries(methods).map(([key, info]) => <option key={key} value={key}>{info[0]}</option>)}</select></label>
            <p className="form-note">{methods[value.method][1]}</p>
            <Toggle label="Episodic memory" supporting={currentSample?.split === 'evaluation' ? 'Disabled for held-out cases.' : 'Allow eligible past experiences to inform iterative plans.'}
              checked={currentSample?.split !== 'evaluation' && value.episodic_memory} onChange={next => { if (currentSample?.split !== 'evaluation') form.setValue('episodic_memory', next) }}/>
            <Details summary={<><SlidersHorizontal size={16}/> Execution limits</>}><BudgetFields budget={value.budget} onChange={next => form.setValue('budget', next)}/></Details>
            <Link className="text-link" to="/reasoning">Explore reasoning methods <ArrowRight size={15}/></Link>
          </Panel>
        </div>
      </div>
      <ErrorBox message={error || session.error?.message}/>
      <div className="glass studio-footer"><span><ShieldCheck size={18}/>{value.goal === 'max_quality' ? 'Quality within target size' : 'Minimum size above quality floor'}
        <span className="footer-divider">·</span> SSIM ≥ {value.minimum_ssim.toFixed(2)}<span className="footer-divider">·</span> {methods[value.method][0]}</span>
        {formDisabled && existing && session.data?.status !== 'READY' ?
          <ButtonLink to={`/observatory/${existing}`} primary>Open session <ArrowRight size={16}/></ButtonLink> :
          <button type="submit" className="btn primary" disabled={busy}><Check size={17}/>{busy ? 'Preparing session…' : 'Start optimization'}</button>}
      </div>
    </form>
  </>
}
