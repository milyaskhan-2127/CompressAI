import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowRight, Beaker, BookOpenCheck, Check, CircleStop, Database, KeyRound, Play, RefreshCw, Save, ShieldCheck } from 'lucide-react'
import { api, post, prefix, useApi } from '../api'
import {
  compactNumber, date, defaultBudget, duration, errorText, formatBytes, methods, percent, titleCase,
  type Dataset, type Evaluation, type Method, type Settings,
} from '../domain'
import {
  ButtonLink, Details, Download, Empty, ErrorBox, InspectorValue, Loading, Notice, PageHeading, Panel, Stat, Status, Toggle,
} from '../ui'
import { BudgetFields } from './studio'

const methodIds = Object.keys(methods) as Method[]
const shortLabels: Record<Method, string> = {
  input_output: 'I/O', cot: 'CoT', few_shot: 'Few-shot', self_consistency: 'Consistency',
  tree_of_thought: 'Tree', react: 'ReAct', react_reflection: 'Reflection',
}

export function EvaluationPage() {
  const [parameters, setParameters] = useSearchParams()
  const selected = parameters.get('run')
  const cases = useApi<Dataset[]>('/evaluation/cases')
  const history = useApi<Evaluation[]>('/evaluation/runs')
  const active = useApi<Evaluation>(`/evaluation/runs/${selected}`, Boolean(selected))
  const query = useQueryClient()
  const [excluded, setExcluded] = useState<string[]>([])
  const [enabled, setEnabled] = useState<Method[]>(methodIds)
  const [count, setCount] = useState(3)
  const [name, setName] = useState('Comparative evaluation')
  const [budget, setBudget] = useState(defaultBudget)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const included = cases.data?.filter(item => !excluded.includes(item.id)).map(item => item.id) ?? []
  const report = active.data
  const measuring = report?.status === 'RUNNING'
  useEffect(() => {
    if (!selected || !measuring) return
    const scheme = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const socket = new WebSocket(`${scheme}//${location.host}/ws/v1/evaluations/${selected}`)
    socket.onmessage = () => { void query.invalidateQueries({ queryKey: [`/evaluation/runs/${selected}`] }) }
    const timer = setInterval(() => { void query.invalidateQueries({ queryKey: [`/evaluation/runs/${selected}`] }) }, 3000)
    return () => { socket.close(); clearInterval(timer) }
  }, [measuring, query, selected])
  async function action(kind: 'start' | 'cancel' | 'resume') {
    setError(''); setBusy(true)
    try {
      if (kind === 'start') {
        const run = await post<{ id: string }>('/evaluation/runs', {
          name, case_ids: included, methods: enabled, repetitions: count, budget,
        })
        setParameters({ run: run.id })
      } else await post(`/evaluation/runs/${selected}/${kind}`)
      await query.invalidateQueries({ predicate: item => String(item.queryKey[0]).startsWith('/evaluation/runs') })
    } catch (failure) { setError(errorText(failure)) }
    finally { setBusy(false) }
  }
  return <><PageHeading title="Evaluation Laboratory" sub="Compare reasoning methods under the same constraints, tools, and model settings."/>
    <div className="columns main-side">
      <Panel title="Configure comparison" action={<Beaker size={20}/>}>
        <form className="stack compact" onSubmit={event => { event.preventDefault(); void action('start') }}>
          <div className="field-grid"><label>Experiment name<input value={name} onChange={event => setName(event.target.value)} maxLength={100} required/></label>
            <label>Repetitions per case<input type="number" value={count || ''} min={1} max={5} required onChange={event => setCount(event.target.valueAsNumber)}/></label></div>
          <div className="columns two">
            <fieldset><legend>Held-out test cases</legend>{cases.data?.map(item => <label className="inline-check" key={item.id}>
              <input type="checkbox" checked={!excluded.includes(item.id)} onChange={event => setExcluded(event.target.checked
                ? excluded.filter(id => id !== item.id) : [...excluded, item.id])}/>{item.label}</label>)}</fieldset>
            <fieldset><legend>Reasoning methods</legend>{methodIds.map(id => <label className="inline-check" key={id}>
              <input type="checkbox" checked={enabled.includes(id)} onChange={event => setEnabled(event.target.checked
                ? [...enabled, id] : enabled.filter(method => method !== id))}/>{methods[id][0]}</label>)}</fieldset>
          </div>
          <Details summary="Execution budgets"><BudgetFields budget={budget} onChange={setBudget}/></Details>
          <div className="actions wrap"><button className="btn primary" type="submit" disabled={busy || measuring || !included.length || !enabled.length}>
            <Play size={16}/> Run comparison</button><span className="muted">{included.length * enabled.length * (count || 0)} planned executions</span></div>
        </form>
        <ErrorBox message={error || cases.error?.message}/>
      </Panel>
      <Panel title="Experiments" detail="Resume interrupted batches or inspect completed records.">
        {history.data?.length ? <div className="link-list">{history.data.map(item =>
          <Link key={item.id} to={`/evaluation?run=${item.id}`} aria-current={selected === item.id ? 'page' : undefined}>
            <div><b>{item.config.name}</b><span>{date(item.created_at)}</span></div><Status value={item.status}/></Link>)}</div>
          : <Empty title="No experiment records" icon={Database}/>}
      </Panel>
    </div>
    {report && <><Panel title={report.config.name} detail={`${report.config.model} · ${report.config.repetitions} repetitions per method and case`}
      action={<div className="actions"><Status value={report.status}/>
        {measuring && <button className="btn" onClick={() => void action('cancel')} disabled={busy}><CircleStop size={16}/> Stop</button>}
        {(report.status === 'INTERRUPTED' || report.status === 'CANCELLED') && <button className="btn" onClick={() => void action('resume')} disabled={busy}><RefreshCw size={16}/> Resume</button>}</div>}>
      <progress className="progress" value={report.finished} max={report.total || 1} aria-label="Evaluation progress"/>
      <div className="spread"><p>{report.finished} of {report.total} executions recorded</p>
        <div className="actions"><Download href={`${prefix}/evaluation/runs/${selected}/export`}>CSV</Download>
          <Download href={`${prefix}/evaluation/runs/${selected}/export?format=json`}>JSON</Download></div></div>
      {report.config.source !== 'live_nvidia' && <Notice>{titleCase(report.config.source)} execution.</Notice>}
      {report.status !== 'COMPLETED' && <p className="muted">The displayed comparison uses the recorded subset. Final conclusions require a completed batch.</p>}
    </Panel><Panel title="Method comparison">{report.comparison.length ? <div className="table-scroll">
      <table><thead><tr><th>Reasoning method</th><th>Runs</th><th>Correctness</th><th>Consistency</th><th>Mean runtime</th><th>Decision steps</th></tr></thead>
        <tbody>{report.comparison.map(item => <tr key={item.method}><th scope="row">{item.label}</th><td>{item.runs}</td>
          <td>{percent(item.correctness === null ? null : item.correctness * 100)}</td><td>{percent(item.consistency === null ? null : item.consistency * 100)}</td>
          <td>{duration(item.duration_ms)}</td><td>{compactNumber(item.reasoning_steps, 1)}</td></tr>)}</tbody></table>
    </div> : <Empty title="Waiting for recorded runs"/>}
      {report.comparison.length > 0 && <Details summary="Resource usage and repeatability"><div className="table-scroll">
        <table><thead><tr><th>Method</th><th>Model calls</th><th>Tokens</th><th>Tools</th><th>Attempts</th><th>Proposals</th><th>Branches</th><th>Reflections</th><th>Adaptations</th><th>Size SD</th><th>SSIM SD</th></tr></thead>
          <tbody>{report.comparison.map(item => <tr key={item.method}><th scope="row">{item.label}</th>
            {[item.llm_calls, item.total_tokens, item.tool_calls, item.attempt_count, item.candidate_count, item.branch_count,
              item.reflection_count, item.adaptation_count, item.size_sd, item.ssim_sd].map((value, index) => <td key={index}>{compactNumber(value, index === 9 ? 4 : 1)}</td>)}</tr>)}</tbody></table>
      </div></Details>}
    </Panel>
    {report.comparison.length > 0 && <div className="columns two">
      <Panel title="Execution time by method" detail="Mean time in seconds">
        <div className="chart"><ResponsiveContainer minWidth={0} width="100%" height={230}>
          <BarChart data={report.comparison.map(item => ({ method: shortLabels[item.method], seconds: item.duration_ms === null ? null : item.duration_ms / 1000 }))}>
            <CartesianGrid vertical={false} stroke="#B1C4D5"/><XAxis dataKey="method" tick={{ fontSize: 11, fill: '#38556F' }}/>
            <YAxis tick={{ fontSize: 11, fill: '#38556F' }}/><Tooltip contentStyle={{ background: '#D6E1EB' }}/><Bar dataKey="seconds" fill="#326DA3" radius={[5, 5, 0, 0]}/>
          </BarChart></ResponsiveContainer></div>
      </Panel>
      <Panel title="Quality and size trade-off" detail="Each point represents a measured candidate.">
        <div className="chart"><ResponsiveContainer minWidth={0} width="100%" height={230}>
          <ScatterChart><CartesianGrid stroke="#B1C4D5"/><XAxis type="number" dataKey="reduction" name="Reduction" unit="%" tick={{ fontSize: 11 }}/>
            <YAxis type="number" dataKey="ssim" name="SSIM" domain={['auto', 1]} tick={{ fontSize: 11 }}/>
            <Tooltip contentStyle={{ background: '#D6E1EB' }}/><Scatter fill="#367C78" data={report.trials.flatMap(item => {
              const candidate = item.result?.candidate
              return candidate ? [{ reduction: candidate.metrics.reduction_pct, ssim: candidate.metrics.ssim }] : []
            })}/></ScatterChart></ResponsiveContainer></div>
      </Panel>
    </div>}
    <Panel title="Individual executions"><div className="table-scroll"><table><thead><tr><th>Case</th><th>Method</th><th>Repetition</th><th>Status</th><th>SSIM</th><th>Trace</th></tr></thead>
      <tbody>{report.trials.map(item => <tr key={item.id}><td>{cases.data?.find(candidate => candidate.id === item.case_id)?.label ?? item.case_id}</td>
        <td>{methods[item.method][0]}</td><td>{item.repetition}</td><td>{item.result ? <Status value={item.result.status}/> : 'Pending'}</td>
        <td>{compactNumber(item.result?.candidate?.metrics.ssim, 3)}</td><td>{item.session_id && <Link className="text-link" to={`/observatory/${item.session_id}`}>Inspect <ArrowRight size={14}/></Link>}</td></tr>)}</tbody></table></div></Panel>
    </>}
  </>
}

const assessment = [
  ['Architecture, communication and observation', 15], ['Adaptation and memory', 15], ['Prompting and exploration techniques', 25],
  ['ReAct and iterative execution', 15], ['Reflection and improvement', 10], ['Comparative evaluation', 10], ['Code, documentation and demonstration', 10],
] as const
type Requirement = { id: string; label: string; implementation: string; view: string; scenario: string; evidence: string | null; status: string }
const submission = ['Executable source code', 'Architecture diagrams', 'Technical report', 'Screenshots and execution logs', 'Comparison and interpretation', 'Live demonstration']
const scenarios = [
  ['A', 'Successful optimization', '/studio?sample=demo-photo&method=input_output'],
  ['B', 'Failure followed by improvement', '/studio?sample=demo-photo&method=react_reflection'],
  ['C', 'Short-term memory', '/memory'],
  ['D', 'Episodic memory', '/memory'],
  ['E', 'Self-consistency', '/studio?sample=demo-photo&method=self_consistency'],
  ['F', 'Tree of Thought', '/studio?sample=demo-photo&method=tree_of_thought'],
  ['G', 'ReAct loop', '/studio?sample=demo-photo&method=react'],
  ['H', 'ReAct with reflection', '/reasoning'],
  ['I', 'Infeasible constraints', '/studio?sample=demo-infeasible&method=react_reflection'],
  ['J', 'Comparative evaluation', '/evaluation'],
] as const

export function CoveragePage() {
  const query = useApi<Requirement[]>('/coverage')
  const requirements = query.data ?? []
  const verified = requirements.filter(item => item.evidence).length
  return <><PageHeading title="Assignment Coverage" sub="Trace the thirteen assignment requirements to tests and genuine execution evidence."/>
    <div className="stats-grid coverage-stats"><Stat label="Requirements demonstrated" value={query.isPending ? '—' : `${verified} / 13`} icon={Check}/>
      <Stat label="Reasoning configurations" value="7" icon={Beaker}/><Stat label="Submission deliverables" value="6" icon={BookOpenCheck}/></div>
    <div className="columns main-side">
      <Panel title="Requirement traceability">{query.isPending ? <Loading/> : query.error ? <ErrorBox message={query.error.message}/>
        : requirements.map(item => <Details key={item.id} summary={<span className="coverage-row"><small>{item.id}</small><b>{item.label}</b><Status value={item.status}/></span>}>
          <InspectorValue label="Implementation" value={item.implementation}/><InspectorValue label="Demonstration scenario" value={item.scenario}/>
          <div className="actions wrap"><ButtonLink to={item.view}>Open application view <ArrowRight size={15}/></ButtonLink>
            {item.evidence && <ButtonLink to={item.id === 'ABM-13' ? `/evaluation?run=${item.evidence}` : `/observatory/${item.evidence}`} primary>Inspect evidence <ArrowRight size={15}/></ButtonLink>}</div>
        </Details>)}</Panel>
      <div className="stack">
        <Panel title="Assessment weights">{assessment.map(([label, weight]) => <InspectorValue key={label} label={label} value={`${weight}%`}/>)}</Panel>
        <Panel title="Submission package"><ul className="tool-list">{submission.map(item => <li key={item}><BookOpenCheck size={15}/>{item}</li>)}</ul></Panel>
      </div>
    </div>
    <Panel title="Demonstration scenarios" detail="Open a reproducible starting point or its evidence view.">
      <div className="columns two link-list">{scenarios.map(([id, label, path]) => <Link key={id} to={path}>
        <div><b>{label}</b><span>Scenario {id}</span></div><ArrowRight size={16}/></Link>)}</div>
    </Panel>
  </>
}

export function SettingsPage() {
  const data = useApi<Settings>('/settings')
  const [settings, setSettings] = useState<Settings>()
  const [modelIds, setModelIds] = useState<string[]>([])
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const query = useQueryClient()
  useEffect(() => { if (data.data) setSettings(data.data) }, [data.data])
  if (!settings) return <><PageHeading title="Settings"/>{data.error ? <ErrorBox message={data.error.message}/> : <Loading/>}</>
  const preferences = settings
  async function handle(action: 'save' | 'test' | 'discover') {
    setBusy(true); setError(''); setStatus('')
    try {
      if (action === 'save') {
        const { model, default_ssim, memory_enabled, reduced_motion, default_budget } = preferences
        const saved = await api<Settings>('/settings', { method: 'PATCH', body: JSON.stringify({
          model: model || undefined, default_ssim, memory_enabled, reduced_motion, default_budget,
        }) })
        query.setQueryData(['/settings'], saved)
        setStatus('Preferences saved.')
      } else if (action === 'discover') {
        const result = await api<{ models: string[] }>('/providers/nvidia/models')
        setModelIds(result.models); setStatus(`NVIDIA returned ${result.models.length} models for this account.`)
      } else {
        const result = await post<{ model: string }>('/providers/nvidia/test')
        setStatus(`Structured test succeeded with ${result.model}.`)
      }
    } catch (failure) { setError(errorText(failure)) }
    finally { setBusy(false) }
  }
  return <><PageHeading title="Settings" sub="Configure the NVIDIA provider, defaults, accessibility, and local data."
    action={<button className="btn primary" disabled={busy} onClick={() => void handle('save')}><Save size={17}/> Save preferences</button>}/>
    <ErrorBox message={error}/>{status && <Notice>{status}</Notice>}
    <div className="columns two">
      <Panel title="NVIDIA provider" action={<KeyRound size={19}/>}>
        <InspectorValue label="Local credential" value={<Status value={preferences.configured ? 'Configured' : 'Setup required'}/>}/>
        <label>Model identifier<input value={preferences.model} list="nvidia-models" placeholder="provider/model"
          onChange={event => setSettings({ ...preferences, model: event.target.value })}/></label>
        <datalist id="nvidia-models">{modelIds.map(model => <option key={model} value={model}/>)}</datalist>
        <p className="form-note">Save the model selection before testing. The API key is configured in the local .env file.</p>
        <div className="actions wrap"><button className="btn" onClick={() => void handle('discover')} disabled={busy}>Discover models</button>
          <button className="btn" onClick={() => void handle('test')} disabled={busy}><ShieldCheck size={16}/> Test connection</button></div>
      </Panel>
      <Panel title="Workspace preferences">
        <label>Default minimum SSIM<input type="number" min="0" max="1" step=".01" value={preferences.default_ssim}
          onChange={event => setSettings({ ...preferences, default_ssim: event.target.valueAsNumber })}/></label>
        <Toggle label="Episodic memory by default" checked={preferences.memory_enabled} onChange={next => setSettings({ ...preferences, memory_enabled: next })}/>
        <Toggle label="Reduce motion" supporting="Use static activity indicators and minimize transitions."
          checked={preferences.reduced_motion} onChange={next => setSettings({ ...preferences, reduced_motion: next })}/>
        <InspectorValue label="Appearance" value="Soft Ocean Glass"/>
      </Panel>
    </div>
    <div className="columns two"><Panel title="Default execution limits"><BudgetFields budget={preferences.default_budget} onChange={next => setSettings({ ...preferences, default_budget: next })}/></Panel>
      <Panel title="Local storage" action={<Database size={19}/>}><InspectorValue label="Workspace size" value={formatBytes(preferences.storage_bytes)}/>
        <p className="muted">Originals, candidates, and the event database are stored on this device.</p>
        <div className="actions wrap"><ButtonLink to="/history">Manage sessions <ArrowRight size={15}/></ButtonLink><ButtonLink to="/memory">Manage experiences <ArrowRight size={15}/></ButtonLink></div></Panel></div>
  </>
}
