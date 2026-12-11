import { useMemo, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  Activity,
  ArrowRight,
  Ban,
  CircleDot,
  Clock3,
  GitBranch,
  MessageCircleQuestion,
  Network,
  RadarIcon,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { useProject } from '../state/ProjectContext'
import { ENTITY_ORDER, entityMeta, STATUS_META, severityMeta } from '../lib/entities'
import { countByType } from '../lib/graphAnalysis'
import { formatRelative } from '../lib/format'
import { GraphCanvas } from '../components/graph/GraphCanvas'
import { AnimatedNumber, Badge, Button, EmptyState, ErrorBanner, Panel, ProgressRing, SeverityBadge, Skeleton, StatusBadge } from '../components/ui'
import type { BlindSpot } from '../lib/types'

function Metric({ label, value, icon, accent, hint, index }: { label: string; value: number | null; icon: ReactNode; accent: string; hint?: string; index: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04 }} className="panel relative overflow-hidden p-4">
      <div className="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${accent}88, transparent)` }} aria-hidden />
      <div className="flex items-center justify-between">
        <p className="label-caps">{label}</p>
        <span style={{ color: accent }} aria-hidden>{icon}</span>
      </div>
      <p className="mt-2 text-3xl font-semibold tracking-tight">{value === null ? <span className="text-faint">—</span> : <AnimatedNumber value={value} />}</p>
      {hint && <p className="mt-1 text-[11px] text-faint">{hint}</p>}
    </motion.div>
  )
}

interface ChartRow { name: string; value: number; color: string }

function ChartTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: ChartRow }> }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="rounded-lg border border-border bg-elevated px-3 py-2 text-xs shadow-xl">
      <span className="mr-2 inline-block h-2 w-2 rounded-sm" style={{ background: row.color }} />
      <span className="text-muted">{row.name}</span> <span className="ml-1 font-medium tabular-nums text-text">{row.value}</span>
    </div>
  )
}

function HBarChart({ data, height }: { data: ChartRow[]; height: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 28, bottom: 0, left: 0 }} barCategoryGap={4}>
        <XAxis type="number" hide allowDecimals={false} />
        <YAxis type="category" dataKey="name" width={96} tickLine={false} axisLine={false} tick={{ fill: '#94A3B8', fontSize: 11 }} />
        <Tooltip cursor={{ fill: 'rgba(148,163,184,0.06)' }} content={<ChartTooltip />} />
        <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={14} isAnimationActive label={{ position: 'right', fill: '#CBD5E1', fontSize: 11 }}>
          {data.map((d) => <Cell key={d.name} fill={d.color} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export default function OverviewPage() {
  const { project, intel, intelLoading, intelError, refresh } = useProject()
  const navigate = useNavigate()
  const { graph, blindspots, ranking, history } = intel

  const bsIndex = useMemo(() => new Map<string, BlindSpot>((blindspots?.blindspots ?? []).map((b) => [b.id, b])), [blindspots])
  const entityData = useMemo<ChartRow[]>(() => {
    const counts = countByType(graph?.nodes ?? [])
    return ENTITY_ORDER.filter((t) => counts[t] && t !== 'Project').map((t) => ({ name: entityMeta(t).plural, value: counts[t], color: entityMeta(t).color }))
  }, [graph])
  const severityData = useMemo<ChartRow[]>(
    () => (blindspots ? [3, 2, 1].map((s) => ({ name: severityMeta(s).label, value: s === 3 ? blindspots.critical : s === 2 ? blindspots.high : blindspots.medium, color: severityMeta(s).color })) : []),
    [blindspots],
  )
  const questionText = useMemo(() => new Map((graph?.nodes ?? []).filter((n) => n.type === 'Question').map((n) => [n.id, n.label])), [graph])

  if (!graph && intelLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-1/2" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28" />)}</div>
        <Skeleton className="h-96" />
      </div>
    )
  }

  const hasContext = (graph?.nodes.length ?? 0) > 1
  const nbq = ranking?.next_best_question ?? null

  return (
    <>
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="label-caps mb-1.5 text-primary-soft">Intelligence overview</p>
          <h1 className="text-3xl font-semibold tracking-tight"><span className="gradient-text">{project?.name ?? 'Project'}</span></h1>
          <p className="mt-1.5 max-w-3xl text-sm text-muted">{project?.goal}</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => navigate('/discovery')} icon={<Activity className="h-4 w-4" aria-hidden />}>New discovery</Button>
          <Button variant="primary" onClick={() => navigate('/questions')} icon={<Sparkles className="h-4 w-4" aria-hidden />}>Next best question</Button>
        </div>
      </div>

      {intelError && <div className="mb-4"><ErrorBanner message={intelError} onRetry={() => void refresh()} /></div>}

      {!hasContext ? (
        <div className="panel">
          <EmptyState icon={<Network className="h-5 w-5" />} title="No discovery context yet"
            description="Analyze a client conversation to build the knowledge graph. Metrics appear here once real data exists."
            action={<Button variant="primary" onClick={() => navigate('/discovery')}>Start discovery</Button>} />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <Metric index={0} label="Knowledge nodes" value={graph?.total_nodes ?? null} icon={<CircleDot className="h-4 w-4" />} accent="#8B5CF6" />
            <Metric index={1} label="Relationships" value={graph?.total_edges ?? null} icon={<GitBranch className="h-4 w-4" />} accent="#22D3EE" />
            <Metric index={2} label="Open BlindSpots" value={blindspots?.open ?? null} icon={<RadarIcon className="h-4 w-4" />} accent="#FBBF24" hint="More information required" />
            <Metric index={3} label="Critical unresolved" value={blindspots?.critical ?? null} icon={<ShieldAlert className="h-4 w-4" />} accent="#FB7185" hint="Severity critical, not clarified" />
            <Metric index={4} label="Active blockers" value={blindspots?.blocked ?? null} icon={<Ban className="h-4 w-4" />} accent="#FB7185" hint="Confirmed obstacles" />
            <Metric index={5} label="Answered questions" value={ranking?.answered_questions ?? null} icon={<MessageCircleQuestion className="h-4 w-4" />} accent="#34D399" hint={ranking ? `of ${ranking.total_questions} total` : undefined} />
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Panel title="Knowledge graph" icon={<Network className="h-4 w-4" />} bodyClassName="p-0"
              actions={<Button size="sm" variant="ghost" onClick={() => navigate('/graph')} icon={<ArrowRight className="h-3.5 w-3.5" aria-hidden />}>Explore</Button>}>
              <div className="relative h-[380px]">
                <div className="pointer-events-none absolute inset-0 grid-bg" aria-hidden />
                {graph && <GraphCanvas graph={graph} blindspots={bsIndex} compact onSelect={(id) => id && navigate(`/graph?node=${id}`)} />}
              </div>
            </Panel>

            <div className="flex flex-col gap-4">
              <Panel title="Next best question" icon={<Sparkles className="h-4 w-4" />} className="relative overflow-hidden">
                {nbq ? (
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={nbq.severity} />
                      <Badge>{nbq.category}</Badge>
                      <Badge color="#A78BFA">Score {nbq.priority_score}</Badge>
                    </div>
                    <p className="mt-3 text-base font-medium leading-snug">{nbq.question}</p>
                    <p className="mt-1.5 text-xs text-muted">{nbq.impact}</p>
                    <Button size="sm" variant="primary" className="mt-4" onClick={() => navigate(`/questions?q=${nbq.id}`)} icon={<ArrowRight className="h-3.5 w-3.5" aria-hidden />}>Answer now</Button>
                  </div>
                ) : (
                  <p className="text-sm text-muted">{ranking && ranking.total_questions > 0 ? 'All questions have been answered.' : 'No questions generated yet.'}</p>
                )}
              </Panel>
              <Panel title="Discovery completeness" icon={<Activity className="h-4 w-4" />}>
                <div className="flex items-center gap-5">
                  <ProgressRing value={ranking?.discovery_completeness ?? 0} size={104} stroke={9} color="#34D399">
                    <span className="text-xl font-semibold"><AnimatedNumber value={ranking?.discovery_completeness ?? 0} suffix="%" /></span>
                  </ProgressRing>
                  <div className="text-sm">
                    <p>{ranking?.answered_questions ?? 0} answered · {ranking?.unanswered_questions ?? 0} open</p>
                    <p className="mt-1.5 text-xs text-muted">Share of discovery questions answered. It does not measure architectural readiness or project success.</p>
                  </div>
                </div>
              </Panel>
            </div>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <Panel title="Entity distribution" icon={<CircleDot className="h-4 w-4" />}>
              {entityData.length > 0 ? <HBarChart data={entityData} height={Math.max(160, entityData.length * 24)} /> : <p className="text-sm text-muted">No entities.</p>}
            </Panel>
            <Panel title="Unresolved BlindSpots by severity" icon={<ShieldAlert className="h-4 w-4" />}>
              {blindspots && blindspots.total_blindspots > 0 ? (
                <>
                  <HBarChart data={severityData} height={110} />
                  <div className="mt-3 flex flex-wrap gap-3 border-t border-border/70 pt-3 text-xs text-muted">
                    {(['open', 'blocked', 'clarified'] as const).map((s) => (
                      <span key={s} className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full" style={{ background: STATUS_META[s].color }} />
                        {STATUS_META[s].label} <span className="tabular-nums text-text">{blindspots[s]}</span>
                      </span>
                    ))}
                  </div>
                </>
              ) : <p className="text-sm text-muted">No BlindSpots detected.</p>}
            </Panel>
            <Panel title="Recent discovery activity" icon={<Clock3 className="h-4 w-4" />}
              actions={<Button size="sm" variant="ghost" onClick={() => navigate('/timeline')}>Timeline</Button>}>
              {history && history.answers.length > 0 ? (
                <ul className="space-y-3">
                  {history.answers.slice(0, 4).map((a) => (
                    <li key={a.id} className="flex gap-3">
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: STATUS_META[a.status]?.color ?? '#94A3B8' }} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs text-muted">{questionText.get(a.question_id) ?? 'Question'}</p>
                        <p className="line-clamp-2 text-sm text-text/90">“{a.answer}”</p>
                        <div className="mt-1 flex items-center gap-2"><StatusBadge status={a.status} /><span className="text-[11px] text-faint">{formatRelative(a.created_at)}</span></div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted">No client answers recorded yet.</p>}
            </Panel>
          </div>
        </>
      )}
    </>
  )
}
