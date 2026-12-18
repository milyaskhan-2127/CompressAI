import { useId, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity, ArrowDownToLine, ArrowRight, ChevronDown, CircleHelp, CircleX, Focus, Image, Layers3,
  LoaderCircle, Minimize2, Radio, RotateCcw, ScanLine, ShieldCheck, SlidersHorizontal, Waves, type LucideIcon,
} from 'lucide-react'
import { imageUrl } from './api'
import { agents, date, formatBytes, labels, methods, titleCase, type AgentId, type Session } from './domain'

export const agentIcons: Record<AgentId, LucideIcon> = {
  analysis: ScanLine, compression: Minimize2, quality: ShieldCheck, optimization: SlidersHorizontal, reflection: RotateCcw,
}
export function Mark() {
  return <span className="brand-mark" aria-hidden="true"><Layers3 size={25} strokeWidth={1.85}/></span>
}
export function PageHeading({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return <header className="page-heading"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{action}</header>
}
export function ButtonLink({ to, children, primary = false }: { to: string; children: ReactNode; primary?: boolean }) {
  return <Link to={to} className={`btn ${primary ? 'primary' : ''}`}>{children}</Link>
}
export function Panel({ title, detail, action, children, className = '' }: { title?: string; detail?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`glass panel ${className}`}>{(title || action) &&
    <div className="panel-heading"><div>{title && <h2>{title}</h2>}{detail && <p>{detail}</p>}</div>{action}</div>}
    {children}</section>
}
export function Status({ value }: { value: string }) {
  const tone = ['SUCCEEDED', 'COMPLETED', 'Demonstrated', 'Live', 'Configured'].includes(value) ? 'good'
    : ['FAILED', 'UNMET_CONSTRAINTS', 'INTERRUPTED', 'Reconnecting'].includes(value) ? 'warn' : ''
  return <span className={`status ${tone}`}><i/>{labels[value] || value}</span>
}
export function Empty({ title, message, action, icon: Icon = Waves }: { title: string; message?: string; action?: ReactNode; icon?: LucideIcon }) {
  return <div className="empty"><span className="empty-icon"><Icon size={23} strokeWidth={1.6}/></span><h3>{title}</h3>{message && <p>{message}</p>}{action}</div>
}
export function ErrorBox({ message }: { message?: string | null }) {
  return message ? <div className="notice error" role="alert"><CircleX size={17}/><span>{message}</span></div> : null
}
export function Notice({ children }: { children: ReactNode }) {
  return <div className="notice"><CircleHelp size={17}/><div>{children}</div></div>
}
export function Loading({ label = 'Loading' }: { label?: string }) {
  return <div className="loading" role="status"><LoaderCircle size={20} className="rotate"/>{label}…</div>
}
export function Stat({ label, value, icon: Icon, help }: { label: string; value: ReactNode; icon?: LucideIcon; help?: string }) {
  return <div className="glass stat"><div className="stat-label">{Icon && <Icon size={16}/>} {label}</div><strong>{value}</strong>{help && <small>{help}</small>}</div>
}
export function AgentLabel({ id, compact = false }: { id: AgentId; compact?: boolean }) {
  const Icon = agentIcons[id]
  return <span className="agent-label" style={{ '--agent': agents[id].color } as CSSProperties}>
    <i><Icon size={15}/></i>{compact ? agents[id].short : agents[id].name}</span>
}
export function Details({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  return <details className="details"><summary>{summary}<ChevronDown size={15}/></summary><div>{children}</div></details>
}
export function Json({ data }: { data: unknown }) {
  return <pre className="json">{JSON.stringify(data, null, 2)}</pre>
}
export function Segmented<T extends string>({ options, value, onChange, label }: { options: readonly T[]; value: T; onChange: (v: T) => void; label: string }) {
  return <div className="segmented" aria-label={label}>{options.map(option =>
    <button type="button" aria-pressed={option === value} key={option} onClick={() => onChange(option)}>{option}</button>)}</div>
}
export function Toggle({ label, checked, onChange, supporting }: { label: string; checked: boolean; onChange: (value: boolean) => void; supporting?: string }) {
  const id = useId()
  return <label htmlFor={id} className="toggle"><span>{label}{supporting && <small>{supporting}</small>}</span>
    <input id={id} type="checkbox" role="switch" checked={checked} onChange={event => onChange(event.currentTarget.checked)} />
    <i aria-hidden="true"/></label>
}
export function SessionTable({ items, compact = false }: { items: Session[]; compact?: boolean }) {
  return <div className="table-scroll"><table><thead><tr><th>Image</th><th>Method</th><th>Status</th>{!compact && <th>Created</th>}<th aria-label="Open session"/></tr></thead>
    <tbody>{items.map(item => {
      const original = item.images.find(image => image.role === 'original')
      return <tr key={item.id}><td><span className="table-image">{original ? <img src={imageUrl(original.id)} alt=""/> : <Image size={18}/>}
        <span><b>{original?.profile.name ?? 'Unstarted session'}</b><small>{original ? formatBytes(original.profile.bytes) : item.id.slice(0, 8)}</small></span></span></td>
        <td>{item.objective ? methods[item.objective.method][0] : '—'}</td><td><Status value={item.status}/></td>{!compact && <td>{date(item.created_at)}</td>}
        <td><Link className="icon-btn" aria-label={`Open ${original?.profile.name ?? 'session'}`} to={`/observatory/${item.id}`}><ArrowRight size={17}/></Link></td></tr>
    })}</tbody></table></div>
}
export function Download({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} className="btn" download><ArrowDownToLine size={16}/>{children}</a>
}
export function InspectorValue({ label, value }: { label: string; value: ReactNode }) {
  return <div className="inspect-row"><span>{label}</span><b>{value}</b></div>
}
export function ConfirmButton({ children, message, onConfirm, disabled }: { children: ReactNode; message: string; onConfirm: () => void; disabled?: boolean }) {
  const [confirming, setConfirming] = useState(false)
  return confirming ? <div className="confirm" role="group" aria-label={message}><span>{message}</span>
    <button className="btn danger" onClick={() => { setConfirming(false); onConfirm() }}>Confirm</button>
    <button className="btn quiet" onClick={() => setConfirming(false)}>Keep</button></div>
    : <button className="btn danger" disabled={disabled} onClick={() => setConfirming(true)}>{children}</button>
}
export function Source({ source }: { source?: string }) {
  const Icon = source === 'live_nvidia' ? Radio : Activity
  return <span className="source"><Icon size={14}/>{source === 'live_nvidia' ? 'NVIDIA execution' : source ? titleCase(source) : 'Local workspace'}</span>
}
export function SkipLink() { return <a className="skip" href="#app-main"><Focus size={16}/> Skip to content</a> }
