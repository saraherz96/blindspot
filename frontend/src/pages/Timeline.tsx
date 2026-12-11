import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { Ban, CheckCircle2, CircleHelp, Clock3, MessageCircleQuestion } from 'lucide-react'
import { useProject } from '../state/ProjectContext'
import { STATUS_META } from '../lib/entities'
import { cn, formatDateTime, formatRelative } from '../lib/format'
import type { DiscoveryStatus } from '../lib/types'
import { Badge, Button, EmptyState, ErrorBanner, PageHeader, Skeleton, StatusBadge } from '../components/ui'

const ICON: Record<DiscoveryStatus, typeof CheckCircle2> = { clarified: CheckCircle2, blocked: Ban, open: CircleHelp }
const OUTCOME_TEXT: Record<DiscoveryStatus, string> = {
  clarified: 'Clarified information',
  blocked: 'Confirmed blocker',
  open: 'Unresolved — more information required',
}

export default function TimelinePage() {
  const { intel, intelLoading, intelError, refresh } = useProject()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<'all' | DiscoveryStatus>('all')
  const history = intel.history

  // Resolve question references through real graph nodes (Question → BlindSpot via RESOLVED_BY).
  const refs = useMemo(() => {
    const nodes = new Map((intel.graph?.nodes ?? []).map((n) => [n.id, n]))
    const bsByQuestion = new Map<string, string>()
    for (const e of intel.graph?.edges ?? []) if (e.type === 'RESOLVED_BY') bsByQuestion.set(e.target, e.source)
    return { nodes, bsByQuestion }
  }, [intel.graph])

  const answers = (history?.answers ?? []).filter((a) => filter === 'all' || a.status === filter)
  const counts = useMemo(() => {
    const c = { open: 0, clarified: 0, blocked: 0 } as Record<DiscoveryStatus, number>
    for (const a of history?.answers ?? []) c[a.status] = (c[a.status] ?? 0) + 1
    return c
  }, [history])

  return (
    <>
      <PageHeader eyebrow="Continuous discovery" title="Discovery Timeline"
        description="Every client answer persisted to the project graph, newest first." />
      {intelError && <div className="mb-4"><ErrorBanner message={intelError} onRetry={() => void refresh()} /></div>}

      {!history && intelLoading ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : !history || history.total_answers === 0 ? (
        <div className="panel">
          <EmptyState icon={<Clock3 className="h-5 w-5" />} title="No answers recorded yet" description="Client answers submitted in Question Intelligence appear here with their classification outcome."
            action={<Button variant="primary" onClick={() => navigate('/questions')}>Go to Question Intelligence</Button>} />
        </div>
      ) : (
        <>
          <div className="mb-6 flex flex-wrap gap-2">
            {(['all', 'clarified', 'blocked', 'open'] as const).map((f) => (
              <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}
                className={cn('rounded-lg border px-3 py-1.5 text-xs transition-colors', filter === f ? 'border-primary/50 bg-primary/10 text-text' : 'border-border text-muted hover:text-text')}>
                {f === 'all' ? `All · ${history.total_answers}` : `${STATUS_META[f].label} · ${counts[f]}`}
              </button>
            ))}
          </div>
          <ol className="relative ml-4 border-l border-border pl-8">
            {answers.map((a, i) => {
              const st = STATUS_META[a.status]
              const Icon = ICON[a.status] ?? CircleHelp
              const question = refs.nodes.get(a.question_id)
              const bsId = refs.bsByQuestion.get(a.question_id)
              const bs = bsId ? refs.nodes.get(bsId) : undefined
              return (
                <motion.li key={a.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i * 0.05, 0.4) }} className="relative mb-6 last:mb-0">
                  <span className="absolute -left-[45px] top-3 flex h-7 w-7 items-center justify-center rounded-full border bg-bg" style={{ borderColor: `${st.color}88`, color: st.color }}>
                    <Icon className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  <article className="panel p-4" style={{ borderLeft: `2px solid ${st.color}` }}>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={a.status} />
                      <span className="text-xs" style={{ color: st.color }}>{OUTCOME_TEXT[a.status]}</span>
                      <time dateTime={a.created_at} className="ml-auto text-[11px] text-faint" title={a.created_at}>
                        {formatDateTime(a.created_at)} · {formatRelative(a.created_at)}
                      </time>
                    </div>
                    <p className="mt-3 flex items-start gap-2 text-xs text-muted">
                      <MessageCircleQuestion className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary-soft" aria-hidden />
                      <span>{question?.label ?? <span className="font-mono">Question {a.question_id.slice(0, 10)}…</span>}</span>
                    </p>
                    <blockquote className="mt-2 border-l-2 border-border pl-3 text-sm text-text/90">“{a.answer}”</blockquote>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {bs && <Badge color="#FB7185">{bs.label}</Badge>}
                      {bsId && <Button size="sm" variant="ghost" onClick={() => navigate(`/graph?node=${bsId}`)}>View in graph</Button>}
                    </div>
                  </article>
                </motion.li>
              )
            })}
          </ol>
        </>
      )}
    </>
  )
}
