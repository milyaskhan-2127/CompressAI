import { lazy, Suspense, useEffect } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import {
  Aperture, Beaker, BookOpenCheck, BrainCircuit, ChartNoAxesCombined, Database, History, House,
  Network, Plus, Settings as SettingsIcon,
} from 'lucide-react'
import { MotionConfig, motion } from 'motion/react'
import { useApi } from './api'
import type { Settings as Preferences } from './domain'
import { ButtonLink, Loading, Mark, SkipLink } from './ui'
import { Studio } from './pages/studio'

const Overview = lazy(() => import('./pages/overview').then(page => ({ default: page.Overview })))
const Observatory = lazy(() => import('./pages/observatory').then(page => ({ default: page.Observatory })))
const ObservatoryLanding = lazy(() => import('./pages/observatory').then(page => ({ default: page.ObservatoryLanding })))
const ReasoningLab = lazy(() => import('./pages/observatory').then(page => ({ default: page.ReasoningLab })))
const Results = lazy(() => import('./pages/records').then(page => ({ default: page.Results })))
const ResultsLanding = lazy(() => import('./pages/records').then(page => ({ default: page.ResultsLanding })))
const HistoryPage = lazy(() => import('./pages/records').then(page => ({ default: page.HistoryPage })))
const MemoryPage = lazy(() => import('./pages/records').then(page => ({ default: page.MemoryPage })))
const EvaluationPage = lazy(() => import('./pages/evaluation').then(page => ({ default: page.EvaluationPage })))
const CoveragePage = lazy(() => import('./pages/evaluation').then(page => ({ default: page.CoveragePage })))
const SettingsPage = lazy(() => import('./pages/evaluation').then(page => ({ default: page.SettingsPage })))

const destinations = [
  { path: '/', name: 'Overview', icon: House },
  { path: '/studio', name: 'Studio', icon: Aperture },
  { path: '/observatory', name: 'Agents', icon: Network },
  { path: '/results', name: 'Results', icon: ChartNoAxesCombined },
  { path: '/reasoning', name: 'Reasoning', icon: BrainCircuit },
  { path: '/memory', name: 'Memory', icon: Database },
  { path: '/evaluation', name: 'Evaluation', icon: Beaker },
  { path: '/history', name: 'History', icon: History },
  { path: '/coverage', name: 'Coverage', icon: BookOpenCheck },
  { path: '/settings', name: 'Settings', icon: SettingsIcon },
]

export function App() {
  const location = useLocation()
  const current = destinations.find(item => item.path ===
    (location.pathname === '/' ? '/' : `/${location.pathname.split('/')[1]}`))
  const settings = useApi<Preferences>('/settings')
  const reducedMotion = settings.data?.reduced_motion
  useEffect(() => { document.title = `${current?.name ?? 'Workspace'} | CompressAI` }, [current])
  return <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
    <div className="ocean-app" data-reduced={reducedMotion || undefined}>
      <div className="ocean-backdrop" aria-hidden="true"><i/><i/><i/></div>
      <SkipLink/>
      <header className="app-mast">
        <Link to="/" className="app-brand" aria-label="CompressAI overview"><Mark/><strong>Compress<span>AI</span></strong></Link>
        <ButtonLink to="/studio" primary><Plus size={17}/> New session</ButtonLink>
      </header>
      <motion.main id="app-main" className={`workspace ${location.pathname === '/' ? 'operational-workspace' : ''}`}
        key={location.pathname} initial={{ opacity: .83, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .18 }}>
        <Suspense fallback={<Loading label="Loading page"/>}><Routes>
          <Route path="/" element={<Overview/>}/>
          <Route path="/studio" element={<Studio/>}/>
          <Route path="/observatory" element={<ObservatoryLanding/>}/>
          <Route path="/observatory/:sessionId" element={<Observatory/>}/>
          <Route path="/reasoning" element={<ReasoningLab/>}/>
          <Route path="/results" element={<ResultsLanding/>}/>
          <Route path="/results/:sessionId" element={<Results/>}/>
          <Route path="/memory" element={<MemoryPage/>}/>
          <Route path="/evaluation" element={<EvaluationPage/>}/>
          <Route path="/history" element={<HistoryPage/>}/>
          <Route path="/coverage" element={<CoveragePage/>}/>
          <Route path="/settings" element={<SettingsPage/>}/>
          <Route path="*" element={<Navigate to="/" replace/>}/>
        </Routes></Suspense>
      </motion.main>
      <nav className="floating-dock" aria-label="Main navigation">
        {destinations.map(({ path, name, icon: Icon }) =>
          <NavLink key={path} end={path === '/'} to={path} title={name} className="dock-item">
            {({ isActive }) => <>{isActive && <motion.span layoutId="dock-indicator" className="dock-indicator" transition={{ type: 'spring', stiffness: 440, damping: 36 }}/>}
              <Icon className="dock-icon" size={25} strokeWidth={1.8}/><span className="dock-label">{name}</span>
            </>}
          </NavLink>)}
      </nav>
    </div>
  </MotionConfig>
}
