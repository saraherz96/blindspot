import { useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  Check,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  Clock3,
  Cpu,
  FolderKanban,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  Network,
  Plus,
  RadarIcon,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import { useSystem } from '../../state/SystemContext'
import { useProject } from '../../state/ProjectContext'
import { cn } from '../../lib/format'
import { Button } from '../ui'

export const NAV = [
  { to: '/', label: 'Intelligence Overview', short: 'Overview', icon: LayoutDashboard },
  { to: '/projects', label: 'Projects', short: 'Projects', icon: FolderKanban },
  { to: '/discovery', label: 'Discovery Workspace', short: 'Discovery', icon: MessageSquareText },
  { to: '/graph', label: 'Knowledge Graph', short: 'Graph', icon: Network },
  { to: '/blindspots', label: 'BlindSpots', short: 'BlindSpots', icon: RadarIcon },
  { to: '/questions', label: 'Question Intelligence', short: 'Questions', icon: Sparkles },
  { to: '/timeline', label: 'Discovery Timeline', short: 'Timeline', icon: Clock3 },
  { to: '/privacy', label: 'Privacy Center', short: 'Privacy', icon: ShieldCheck },
  { to: '/settings', label: 'Settings', short: 'Settings', icon: Settings },
] as const

function Logo({ collapsed }: { collapsed: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary/30 to-secondary/20 ring-1 ring-primary/40">
        <div className="h-4 w-4 rounded-full border-2 border-primary-soft" />
        <div className="absolute h-1.5 w-1.5 rounded-full bg-critical" />
      </div>
      {!collapsed && (
        <div className="min-w-0 leading-tight">
          <p className="text-sm font-semibold tracking-tight text-text">BlindSpot</p>
          <p className="truncate text-[10.5px] text-faint">Private Discovery Intelligence</p>
        </div>
      )}
    </div>
  )
}

function SidebarContent({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { intel } = useProject()
  const openBlindspots = intel.blindspots ? intel.blindspots.open + intel.blindspots.blocked : null
  const openQuestions = intel.ranking?.unanswered_questions ?? null
  return (
    <nav className="flex flex-1 flex-col gap-0.5 px-2 py-3" aria-label="Main navigation">
      {NAV.map((item) => {
        const badge = item.to === '/blindspots' ? openBlindspots : item.to === '/questions' ? openQuestions : null
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={onNavigate}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] transition-colors',
                isActive ? 'bg-elevated text-text' : 'text-muted hover:bg-elevated/60 hover:text-text',
                collapsed && 'justify-center',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span layoutId="nav-active" className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-primary" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />
                )}
                <item.icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-primary-soft' : '')} aria-hidden />
                {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                {!collapsed && badge !== null && badge > 0 && (
                  <span className="rounded-md bg-elevated px-1.5 text-[10.5px] tabular-nums text-muted ring-1 ring-border">{badge}</span>
                )}
              </>
            )}
          </NavLink>
        )
      })}
    </nav>
  )
}

function LocalIndicator({ collapsed }: { collapsed: boolean }) {
  const { capabilities } = useSystem()
  return (
    <div className={cn('m-2 rounded-lg border border-border bg-bg/50 p-2.5', collapsed && 'flex justify-center p-2')}>
      {collapsed ? (
        <Cpu className="h-4 w-4 text-success" aria-label="Local processing" />
      ) : (
        <>
          <div className="flex items-center gap-2 text-xs font-medium text-text">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full rounded-full bg-success opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
            </span>
            Local processing
          </div>
          <p className="mt-1 text-[11px] leading-snug text-faint">
            {capabilities
              ? capabilities.cloud_fallback_enabled
                ? 'Cloud fallback enabled'
                : 'No cloud fallback · Ollama + Relate on this device'
              : 'Ollama + embedded Relate'}
          </p>
        </>
      )}
    </div>
  )
}

function ConnectionPill() {
  const { connection } = useSystem()
  const map = {
    checking: { label: 'Connecting', color: '#94A3B8' },
    online: { label: 'API online', color: '#34D399' },
    offline: { label: 'API offline', color: '#FB7185' },
  }[connection]
  return (
    <div className="hidden items-center gap-2 rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] text-muted md:flex" role="status">
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: map.color, boxShadow: `0 0 8px ${map.color}` }} aria-hidden />
      {map.label}
    </div>
  )
}

function ProjectSelector() {
  const { projects, project, selectProject, projectsLoading } = useProject()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex max-w-[260px] items-center gap-2 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm transition-colors hover:border-border-strong"
      >
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-primary/20 text-[10px] font-semibold text-primary-soft">
          {project ? project.name.slice(0, 2).toUpperCase() : '—'}
        </span>
        <span className="truncate text-text">{project ? project.name : projectsLoading ? 'Loading…' : 'Select project'}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-faint" aria-hidden />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12 }}
            className="absolute left-0 top-full z-40 mt-1.5 w-80 overflow-hidden rounded-xl border border-border bg-elevated shadow-2xl shadow-black/50"
          >
            <div className="max-h-72 overflow-y-auto p-1" role="listbox" aria-label="Projects">
              {projects.length === 0 && <p className="px-3 py-4 text-center text-xs text-muted">No projects yet.</p>}
              {projects.map((p) => (
                <button
                  key={p.id}
                  role="option"
                  aria-selected={p.id === project?.id}
                  onClick={() => {
                    selectProject(p.id)
                    setOpen(false)
                  }}
                  className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-surface"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-primary/15 text-[10px] font-semibold text-primary-soft">
                    {p.name.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-text">{p.name}</span>
                    <span className="block truncate text-[11px] text-faint">
                      {p.industry} · {p.id.slice(0, 8)}
                    </span>
                  </span>
                  {p.id === project?.id && <Check className="mt-1 h-3.5 w-3.5 text-primary-soft" aria-hidden />}
                </button>
              ))}
            </div>
            <div className="border-t border-border p-1">
              <button
                onClick={() => {
                  setOpen(false)
                  navigate('/projects?new=1')
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-primary-soft hover:bg-surface"
              >
                <Plus className="h-4 w-4" aria-hidden /> New project
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function AppShell() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const outlet = useOutlet()
  const { connection } = useSystem()
  const { project, intelLoading, refresh, selectedId } = useProject()
  const current = NAV.find((n) => (n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to)))

  return (
    <div className="flex h-full">
      {/* Desktop sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 64 : 248 }}
        transition={{ type: 'spring', stiffness: 400, damping: 40 }}
        className="relative hidden shrink-0 flex-col border-r border-border bg-surface/60 lg:flex"
      >
        <div className={cn('flex h-14 items-center border-b border-border px-3.5', collapsed && 'justify-center px-0')}>
          <Logo collapsed={collapsed} />
        </div>
        <SidebarContent collapsed={collapsed} />
        <LocalIndicator collapsed={collapsed} />
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="mx-2 mb-3 flex items-center justify-center gap-2 rounded-lg py-1.5 text-xs text-faint hover:bg-elevated hover:text-text"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <><ChevronsLeft className="h-4 w-4" /> Collapse</>}
        </button>
      </motion.aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div className="absolute inset-0 bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)} />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 400, damping: 40 }}
              className="absolute inset-y-0 left-0 flex w-[260px] flex-col border-r border-border bg-surface"
            >
              <div className="flex h-14 items-center justify-between border-b border-border px-3.5">
                <Logo collapsed={false} />
                <button onClick={() => setMobileOpen(false)} className="rounded p-1 text-faint hover:text-text" aria-label="Close navigation">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <SidebarContent collapsed={false} onNavigate={() => setMobileOpen(false)} />
              <LocalIndicator collapsed={false} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-border bg-bg/80 px-4 backdrop-blur-md">
          <button onClick={() => setMobileOpen(true)} className="rounded p-1.5 text-muted hover:text-text lg:hidden" aria-label="Open navigation">
            <Menu className="h-5 w-5" />
          </button>
          <ProjectSelector />
          <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-sm text-faint sm:flex">
            <span>/</span>
            <span className="truncate text-muted">Workspace</span>
            {project && (
              <>
                <span>/</span>
                <span className="max-w-[160px] truncate text-muted">{project.name}</span>
              </>
            )}
            <span>/</span>
            <span className="truncate text-text">{current?.short ?? ''}</span>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {selectedId && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void refresh()}
                loading={intelLoading}
                icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden />}
                aria-label="Refresh project intelligence"
                title="Reload graph, questions and history (does not re-run detection)"
              >
                <span className="hidden md:inline">{intelLoading ? 'Syncing' : 'Sync'}</span>
              </Button>
            )}
            <ConnectionPill />
          </div>
        </header>

        {connection === 'offline' && (
          <div role="alert" className="border-b border-critical/30 bg-critical/10 px-4 py-2 text-center text-xs text-critical">
            The BlindSpot API is unreachable. Start the backend with <code className="font-mono">uvicorn app.main:app</code> from the backend folder.
          </div>
        )}

        <main className="min-h-0 flex-1 overflow-y-auto">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="mx-auto w-full max-w-[1480px] px-4 py-6 sm:px-6 lg:px-8"
            >
              {outlet}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}

export function RequireProject({ children }: { children: ReactNode }) {
  const { selectedId, projects, projectsLoading } = useProject()
  const navigate = useNavigate()
  if (selectedId) return <>{children}</>
  return (
    <div className="panel mx-auto mt-10 max-w-xl p-10 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-elevated">
        <FolderKanban className="h-5 w-5 text-primary-soft" aria-hidden />
      </div>
      <h2 className="text-lg font-semibold">Select a project to continue</h2>
      <p className="mt-2 text-sm text-muted">
        BlindSpot keeps each engagement in its own local Relate graph.{' '}
        {projectsLoading ? 'Loading projects…' : projects.length > 0 ? 'Choose one from the project selector or create a new one.' : 'Create your first project to begin discovery.'}
      </p>
      <div className="mt-6 flex justify-center gap-2">
        <Button variant="primary" onClick={() => navigate('/projects?new=1')} icon={<Plus className="h-4 w-4" aria-hidden />}>
          New project
        </Button>
        {projects.length > 0 && (
          <Button onClick={() => navigate('/projects')}>Browse projects</Button>
        )}
      </div>
    </div>
  )
}
