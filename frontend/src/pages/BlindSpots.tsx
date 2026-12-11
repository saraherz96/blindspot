import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronDown, MessageCircleQuestion, Network, Quote, RadarIcon, ScanSearch, Search, ShieldAlert } from 'lucide-react'
import { useProject } from '../state/ProjectContext'
import { useToast } from '../state/ToastContext'
import { getErrorMessage } from '../lib/api'
import { STATUS_META } from '../lib/entities'
import { cn } from '../lib/format'
import type { BlindSpot, DiscoveryStatus, GraphNode } from '../lib/types'
import { EntityShape } from '../components/graph/EntityShape'
import { Badge, Button, EmptyState, ErrorBanner, PageHeader, SeverityBadge, Skeleton, StatusBadge } from '../components/ui'

type Tab = 'all' | DiscoveryStatus

function BlindSpotCard({ b, nodes, questionId, onGraph, onAnswer }: { b: BlindSpot; nodes: Map<string, GraphNode>; questionId?: string; onGraph: () => void; onAnswer?: () => void }) {
  const [open, setOpen] = useState(b.status !== 'clarified')
  const st = STATUS_META[b.status]
  const affected = b.affected_nodes.map((id) => nodes.get(id)).filter((n): n is GraphNode => !!n)
  const evidence = b.evidence_ids.map((id) => nodes.get(id)).filter((n): n is GraphNode => !!n)
  const critical = b.severity >= 3 && b.status !== 'clarified'
  return (
    <motion.article layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
      className={cn('panel overflow-hidden', critical && 'border-critical/35')}>
      <div className="h-0.5" style={{ background: `linear-gradient(90deg, ${st.color}, transparent)` }} />
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-start gap-4 p-4 text-left">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ background: `${st.color}14`, color: st.color }}>
          <ShieldAlert className="h-4 w-4" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-medium text-text">{b.title}</h3>
            <StatusBadge status={b.status} />
            <SeverityBadge severity={b.severity} label={b.severity_label} />
            <Badge>{b.category}</Badge>
          </div>
          <p className="mt-1.5 text-sm text-muted">{b.impact}</p>
          <p className="mt-1 text-xs" style={{ color: st.color }}>{st.description}</p>
        </div>
        <ChevronDown className={cn('mt-1 h-4 w-4 shrink-0 text-faint transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
            <div className="grid gap-4 border-t border-border/70 p-4 md:grid-cols-2">
              <div>
                <p className="label-caps mb-2">Recommended question</p>
                <p className="rounded-lg border border-primary/25 bg-primary/5 p-3 text-sm text-text">
                  <MessageCircleQuestion className="mr-1.5 inline h-4 w-4 text-primary-soft" aria-hidden />
                  {b.question}
                </p>
                {b.status === 'blocked' && (
                  <p className="mt-2 text-xs text-critical/90">The question may be answered, but the associated risk remains active until the obstacle is removed.</p>
                )}
              </div>
              <div>
                <p className="label-caps mb-2">Affected entities · {affected.length}</p>
                <div className="flex flex-wrap gap-1.5">
                  {affected.map((n) => (
                    <span key={n.id} className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-border bg-bg/50 px-2 py-1 text-xs" title={n.type}>
                      <EntityShape type={n.type} size={10} />
                      <span className="truncate">{n.label}</span>
                    </span>
                  ))}
                  {affected.length === 0 && <span className="text-xs text-faint">None returned.</span>}
                </div>
              </div>
              {evidence.length > 0 && (
                <div className="md:col-span-2">
                  <p className="label-caps mb-2">Supporting evidence</p>
                  <ul className="space-y-1.5">
                    {evidence.map((e) => (
                      <li key={e.id} className="flex gap-2 text-xs italic text-text/80">
                        <Quote className="mt-0.5 h-3 w-3 shrink-0 text-success" aria-hidden />“{e.label}”
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex flex-wrap gap-2 md:col-span-2">
                <Button size="sm" onClick={onGraph} icon={<Network className="h-3.5 w-3.5" aria-hidden />}>View in graph</Button>
                {onAnswer && questionId && (
                  <Button size="sm" variant="primary" onClick={onAnswer} icon={<MessageCircleQuestion className="h-3.5 w-3.5" aria-hidden />}>Answer question</Button>
                )}
                <span className="ml-auto self-center font-mono text-[10px] text-faint">{b.rule_id}</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  )
}

export default function BlindSpotsPage() {
  const { intel, intelLoading, intelError, refresh } = useProject()
  const toast = useToast()
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('all')
  const [severity, setSeverity] = useState<'all' | '3' | '2' | '1'>('all')
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [detecting, setDetecting] = useState(false)

  const data = intel.blindspots
  const nodes = useMemo(() => new Map((intel.graph?.nodes ?? []).map((n) => [n.id, n])), [intel.graph])
  const openQuestionByBs = useMemo(() => new Map((intel.ranking?.ranked_questions ?? []).map((q) => [q.blindspot_id, q.id])), [intel.ranking])
  const categories = useMemo(() => Array.from(new Set((data?.blindspots ?? []).map((b) => b.category))).sort(), [data])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (data?.blindspots ?? []).filter(
      (b) =>
        (tab === 'all' || b.status === tab) &&
        (severity === 'all' || b.severity === Number(severity)) &&
        (category === 'all' || b.category === category) &&
        (!q || `${b.title} ${b.impact} ${b.question} ${b.category}`.toLowerCase().includes(q)),
    )
  }, [data, tab, severity, category, query])

  const rerun = async () => {
    setDetecting(true)
    try {
      await refresh({ detect: true })
      toast.success('Detection refreshed', 'BlindSpots were re-evaluated against the current graph.')
    } catch (e) {
      toast.error('Detection failed', getErrorMessage(e))
    } finally {
      setDetecting(false)
    }
  }

  const tabs: Array<{ id: Tab; label: string; count: number; color?: string }> = [
    { id: 'all', label: 'All', count: data?.total_blindspots ?? 0 },
    { id: 'open', label: 'Open', count: data?.open ?? 0, color: STATUS_META.open.color },
    { id: 'blocked', label: 'Blocked', count: data?.blocked ?? 0, color: STATUS_META.blocked.color },
    { id: 'clarified', label: 'Clarified', count: data?.clarified ?? 0, color: STATUS_META.clarified.color },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Risk intelligence"
        title="BlindSpots"
        description="Missing information and confirmed obstacles detected from connected project context."
        actions={<Button onClick={() => void rerun()} loading={detecting} icon={<ScanSearch className="h-4 w-4" aria-hidden />}>Re-run detection</Button>}
      />

      {intelError && <div className="mb-4"><ErrorBanner message={intelError} onRetry={() => void refresh({ detect: true })} /></div>}

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {(['open', 'clarified', 'blocked'] as const).map((s) => (
          <div key={s} className="panel flex items-start gap-3 p-4">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: STATUS_META[s].color }} aria-hidden />
            <div>
              <p className="text-sm font-medium">{STATUS_META[s].label} <span className="ml-1 tabular-nums text-muted">{data ? data[s] : '—'}</span></p>
              <p className="text-xs text-muted">{STATUS_META[s].description}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div role="tablist" aria-label="Status" className="flex gap-1 rounded-lg border border-border bg-surface p-1">
          {tabs.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
              className={cn('relative rounded-md px-3 py-1.5 text-xs font-medium transition-colors', tab === t.id ? 'text-text' : 'text-muted hover:text-text')}>
              {tab === t.id && <motion.span layoutId="bs-tab" className="absolute inset-0 rounded-md bg-elevated" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
              <span className="relative flex items-center gap-1.5">
                {t.color && <span className="h-1.5 w-1.5 rounded-full" style={{ background: t.color }} />}
                {t.label} <span className="tabular-nums text-faint">{t.count}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
          <input className="input pl-9" placeholder="Search BlindSpots…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search BlindSpots" />
        </div>
        <select className="input lg:w-40" value={severity} onChange={(e) => setSeverity(e.target.value as typeof severity)} aria-label="Filter by severity">
          <option value="all">All severities</option>
          <option value="3">Critical</option>
          <option value="2">High</option>
          <option value="1">Medium</option>
        </select>
        <select className="input lg:w-48" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
          <option value="all">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {!data && intelLoading ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28" />)}</div>
      ) : !data || data.total_blindspots === 0 ? (
        <div className="panel">
          <EmptyState icon={<RadarIcon className="h-5 w-5" />} title="No BlindSpots detected" description="Run a discovery analysis so the rule engine can evaluate the knowledge graph."
            action={<Button variant="primary" onClick={() => navigate('/discovery')}>Open Discovery Workspace</Button>} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="panel"><EmptyState title="No BlindSpots match these filters" /></div>
      ) : (
        <div className="space-y-3">
          <AnimatePresence mode="popLayout">
            {filtered.map((b) => {
              const qid = openQuestionByBs.get(b.id)
              return (
                <BlindSpotCard key={b.id} b={b} nodes={nodes} questionId={qid}
                  onGraph={() => navigate(`/graph?node=${b.id}`)}
                  onAnswer={qid ? () => navigate(`/questions?q=${qid}`) : undefined} />
              )
            })}
          </AnimatePresence>
        </div>
      )}
      {data && <p className="mt-6 text-center text-[11px] text-faint">Engine: {data.engine}</p>}
    </>
  )
}
