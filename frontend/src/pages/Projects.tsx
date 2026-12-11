import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, Building2, Check, FolderKanban, HardDrive, Plus, Search, ShieldCheck, Target } from 'lucide-react'
import { useProject } from '../state/ProjectContext'
import { useToast } from '../state/ToastContext'
import { getErrorMessage, LIMITS } from '../lib/api'
import { cn } from '../lib/format'
import { Badge, Button, Dialog, EmptyState, ErrorBanner, PageHeader, Skeleton } from '../components/ui'

const DEMO_PROJECT = {
  name: 'NovaRetail',
  industry: 'Retail',
  goal: 'Automate customer service with an AI agent that answers product inquiries and tracks orders.',
}

function CreateProjectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { createProject } = useProject()
  const toast = useToast()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', industry: '', goal: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setForm({ name: '', industry: '', goal: '' })
      setError(null)
    }
  }, [open])

  const valid =
    form.name.trim().length >= LIMITS.projectName[0] &&
    form.industry.trim().length >= LIMITS.projectIndustry[0] &&
    form.goal.trim().length >= LIMITS.projectGoal[0]

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!valid || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const p = await createProject({ name: form.name.trim(), industry: form.industry.trim(), goal: form.goal.trim() })
      toast.success('Project created', `${p.name} has its own local Relate graph.`)
      onClose()
      navigate('/discovery')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Create project" description="Each project is stored in an isolated, embedded Relate database on this machine.">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="p-name" className="mb-1.5 block text-xs font-medium text-muted">Project name</label>
          <input id="p-name" className="input" value={form.name} maxLength={LIMITS.projectName[1]} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. NovaRetail" required />
        </div>
        <div>
          <label htmlFor="p-industry" className="mb-1.5 block text-xs font-medium text-muted">Industry</label>
          <input id="p-industry" className="input" value={form.industry} maxLength={LIMITS.projectIndustry[1]} onChange={(e) => setForm({ ...form, industry: e.target.value })} placeholder="e.g. Retail" required />
        </div>
        <div>
          <label htmlFor="p-goal" className="mb-1.5 flex justify-between text-xs font-medium text-muted">
            <span>Business objective</span>
            <span className="tabular-nums text-faint">{form.goal.length}/{LIMITS.projectGoal[1]}</span>
          </label>
          <textarea id="p-goal" className="input min-h-24 resize-y" value={form.goal} maxLength={LIMITS.projectGoal[1]} onChange={(e) => setForm({ ...form, goal: e.target.value })} placeholder="What outcome does the client want?" required />
        </div>
        {error && <ErrorBanner message={error} />}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button type="button" onClick={() => setForm(DEMO_PROJECT)} className="text-xs text-primary-soft hover:underline">
            Fill synthetic NovaRetail demo
          </button>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="primary" loading={submitting} disabled={!valid}>Create project</Button>
          </div>
        </div>
      </form>
    </Dialog>
  )
}

export default function ProjectsPage() {
  const { projects, projectsLoading, projectsError, reloadProjects, selectedId, selectProject } = useProject()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [industry, setIndustry] = useState('all')
  const navigate = useNavigate()
  const dialogOpen = params.get('new') === '1'
  const setDialogOpen = (o: boolean) => setParams(o ? { new: '1' } : {}, { replace: true })

  const industries = useMemo(() => Array.from(new Set(projects.map((p) => p.industry))).sort(), [projects])
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return projects.filter(
      (p) =>
        (industry === 'all' || p.industry === industry) &&
        (!q || p.name.toLowerCase().includes(q) || p.goal.toLowerCase().includes(q) || p.id.startsWith(q)),
    )
  }, [projects, query, industry])

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="Projects"
        description="Every client engagement is an isolated, persistent knowledge graph stored locally."
        actions={
          <Button variant="primary" onClick={() => setDialogOpen(true)} icon={<Plus className="h-4 w-4" aria-hidden />}>
            New project
          </Button>
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
          <input className="input pl-9" placeholder="Search by name, objective or ID…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search projects" />
        </div>
        <select className="input sm:w-48" value={industry} onChange={(e) => setIndustry(e.target.value)} aria-label="Filter by industry">
          <option value="all">All industries</option>
          {industries.map((i) => (
            <option key={i} value={i}>{i}</option>
          ))}
        </select>
      </div>

      {projectsError && <div className="mb-4"><ErrorBanner message={projectsError} onRetry={reloadProjects} /></div>}

      {projectsLoading && projects.length === 0 ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-48" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={<FolderKanban className="h-5 w-5" />}
            title={projects.length === 0 ? 'No projects yet' : 'No projects match your filters'}
            description={projects.length === 0 ? 'Create a project to start a private discovery engagement.' : 'Try a different search term or industry.'}
            action={projects.length === 0 && <Button variant="primary" onClick={() => setDialogOpen(true)} icon={<Plus className="h-4 w-4" aria-hidden />}>Create project</Button>}
          />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p, i) => {
            const active = p.id === selectedId
            return (
              <motion.article
                key={p.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.03, 0.3) }}
                className={cn('panel group flex flex-col p-5 transition-colors', active ? 'border-primary/60 ring-1 ring-primary/30' : 'hover:border-border-strong')}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary/25 to-secondary/10 text-sm font-semibold text-primary-soft ring-1 ring-primary/30">
                      {p.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate font-medium text-text">{p.name}</h3>
                      <p className="font-mono text-[11px] text-faint">{p.id.slice(0, 8)}…{p.id.slice(-4)}</p>
                    </div>
                  </div>
                  {active && <Badge color="#A78BFA"><Check className="h-3 w-3" aria-hidden /> Active</Badge>}
                </div>
                <p className="mt-4 line-clamp-3 flex-1 text-sm leading-relaxed text-muted">
                  <Target className="mr-1.5 inline h-3.5 w-3.5 text-faint" aria-hidden />
                  {p.goal}
                </p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  <Badge><Building2 className="h-3 w-3" aria-hidden /> {p.industry}</Badge>
                  <Badge color="#34D399"><ShieldCheck className="h-3 w-3" aria-hidden /> {p.privacy_mode}</Badge>
                  <Badge color="#22D3EE"><HardDrive className="h-3 w-3" aria-hidden /> Relate · on device</Badge>
                  <Badge color="#C4B5FD">{p.status}</Badge>
                </div>
                <div className="mt-5 flex gap-2 border-t border-border/70 pt-4">
                  {active ? (
                    <Button size="sm" variant="primary" className="flex-1 justify-center" onClick={() => navigate('/')} icon={<ArrowRight className="h-3.5 w-3.5" aria-hidden />}>
                      Open overview
                    </Button>
                  ) : (
                    <Button size="sm" className="flex-1 justify-center" onClick={() => selectProject(p.id)}>
                      Select project
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (!active) selectProject(p.id)
                      navigate('/discovery')
                    }}
                  >
                    Discover
                  </Button>
                </div>
              </motion.article>
            )
          })}
        </div>
      )}

      <CreateProjectDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </>
  )
}
