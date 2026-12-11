import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  Gavel,
  Info,
  ListChecks,
  Lock,
  MessageCircleQuestion,
  Network,
  Quote,
  Send,
  ShieldAlert,
  Sparkles,
  Target,
  Trophy,
  TriangleAlert,
} from 'lucide-react'
import { useProject } from '../state/ProjectContext'
import { useToast } from '../state/ToastContext'
import { api, getErrorMessage, LIMITS } from '../lib/api'
import { STATUS_META, severityMeta } from '../lib/entities'
import { cn } from '../lib/format'
import type { AffectedEntity, AnswerResponse, DiscoveryStatus, RankedQuestion } from '../lib/types'
import { EntityShape } from '../components/graph/EntityShape'
import { AnimatedNumber, Badge, Button, EmptyState, ErrorBanner, PageHeader, ProgressRing, SeverityBadge, Skeleton, StatusBadge } from '../components/ui'

const PRIORITY_COLOR: Record<string, string> = { Critical: '#FB7185', High: '#FB923C', Medium: '#FBBF24' }

function ScoreBreakdownBars({ q }: { q: RankedQuestion }) {
  const b = q.score_breakdown
  const rows = [
    { label: 'Severity', formula: `3 × ${q.severity}`, value: b.severity_score, color: '#FB7185' },
    { label: 'Decisions', formula: `2 × ${q.affected_decisions.length}`, value: b.decision_score, color: '#C084FC' },
    { label: 'Goals', formula: `1 × ${q.affected_goals.length}`, value: b.goal_score, color: '#22D3EE' },
    { label: 'Requirements', formula: `1 × ${q.affected_requirements.length}`, value: b.requirement_score, color: '#60A5FA' },
  ]
  const total = Math.max(b.total, 1)
  return (
    <div>
      <div className="flex h-2.5 w-full gap-[2px] overflow-hidden rounded-full bg-bg" role="img" aria-label={`Score ${b.total}: ${rows.map((r) => `${r.label} ${r.value}`).join(', ')}`}>
        {rows.filter((r) => r.value > 0).map((r) => (
          <motion.div key={r.label} initial={{ width: 0 }} animate={{ width: `${(r.value / total) * 100}%` }} transition={{ duration: 0.6 }} style={{ background: r.color }} className="h-full first:rounded-l-full last:rounded-r-full" />
        ))}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-4">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center gap-2 text-xs">
            <span className="h-2 w-2 rounded-sm" style={{ background: r.color }} aria-hidden />
            <dt className="text-muted">{r.label}</dt>
            <dd className="ml-auto tabular-nums text-text">{r.value}</dd>
            <span className="sr-only">({r.formula})</span>
          </div>
        ))}
      </dl>
      <p className="mt-2 font-mono text-[10.5px] text-faint">score = 3×severity + 2×decisions + goals + requirements = {b.total}</p>
    </div>
  )
}

function EntityGroup({ title, icon, items }: { title: string; icon: ReactNode; items: AffectedEntity[] }) {
  return (
    <div>
      <p className="label-caps mb-1.5 flex items-center gap-1.5">{icon}{title} · {items.length}</p>
      {items.length === 0 ? (
        <p className="text-xs text-faint">None connected</p>
      ) : (
        <ul className="space-y-1">
          {items.map((e) => (
            <li key={e.id} className="flex items-center gap-2 text-xs text-text/90">
              <EntityShape type={e.type} size={10} />
              <span className={cn(e.type === 'Evidence' && 'italic')}>{e.type === 'Evidence' ? `“${e.title}”` : e.title}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

type OutcomeChoice = 'auto' | DiscoveryStatus

function ResultCard({ result, onNext, onGraph }: { result: AnswerResponse; onNext?: () => void; onGraph: () => void }) {
  const st = STATUS_META[result.new_status]
  const Icon = result.new_status === 'blocked' ? TriangleAlert : result.new_status === 'clarified' ? CheckCircle2 : Info
  const masked = result.privacy_report.sensitive_items_detected ?? 0
  return (
    <motion.div initial={{ opacity: 0, y: 10, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}
      className="overflow-hidden rounded-xl border p-4" style={{ borderColor: `${st.color}55`, background: `linear-gradient(135deg, ${st.color}12, transparent 60%)` }}
      role="status">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ background: `${st.color}20`, color: st.color }}>
          <Icon className="h-5 w-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-medium" style={{ color: st.color }}>{result.message}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>BlindSpot</span>
            <Badge>{result.previous_status}</Badge>
            <ArrowRight className="h-3 w-3" aria-hidden />
            <StatusBadge status={result.new_status} />
            <span className="mx-1 text-faint">·</span>
            <span>Risk</span>
            <Badge color={result.risk_status === 'active' ? '#FB7185' : result.risk_status === 'needs_review' ? '#34D399' : '#FBBF24'}>{result.risk_status.replace('_', ' ')}</Badge>
            <span className="mx-1 text-faint">·</span>
            <span>Question</span>
            <Badge>{result.question_status}</Badge>
          </div>
          <p className="mt-2 text-[11px] text-faint">
            Classification: <span className="text-muted">{result.classification_mode === 'rule_based' ? 'automatic rule-based' : result.classification_mode}</span>
            {' · '}
            {masked > 0 ? `${masked} sensitive item(s) masked before persistence` : 'no sensitive patterns detected'}
            {' · '}Discovery completeness {result.discovery_completeness}% ({result.answered_questions}/{result.total_questions})
          </p>
          {result.new_status === 'blocked' && (
            <p className="mt-2 text-xs text-critical/90">The question is answered, but the associated risk remains active.</p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {onNext && result.next_best_question && (
              <Button size="sm" variant="primary" onClick={onNext} icon={<Sparkles className="h-3.5 w-3.5" aria-hidden />}>
                Next: {result.next_best_question.title}
              </Button>
            )}
            <Button size="sm" onClick={onGraph} icon={<Network className="h-3.5 w-3.5" aria-hidden />}>See graph update</Button>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

export default function QuestionsPage() {
  const { intel, intelLoading, intelError, refresh, selectedId } = useProject()
  const toast = useToast()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [answer, setAnswer] = useState('')
  const [outcome, setOutcome] = useState<OutcomeChoice>('auto')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [result, setResult] = useState<AnswerResponse | null>(null)
  const inFlight = useRef(false)
  const resultRef = useRef<HTMLDivElement>(null)

  const ranking = intel.ranking
  const questions = useMemo(() => ranking?.ranked_questions ?? [], [ranking])
  const focusId = params.get('q')
  const focus = questions.find((q) => q.id === focusId) ?? ranking?.next_best_question ?? null
  const isNextBest = focus?.id === ranking?.next_best_question?.id
  const rank = focus ? questions.findIndex((q) => q.id === focus.id) + 1 : 0
  const maxScore = useMemo(() => Math.max(1, ...questions.map((q) => q.priority_score)), [questions])

  // Clear the draft when switching question (not after a successful submission — the result is shown instead).
  const lastFocus = useRef<string | null>(null)
  useEffect(() => {
    if (focus?.id !== lastFocus.current) {
      setAnswer('')
      setOutcome('auto')
      setSubmitError(null)
      lastFocus.current = focus?.id ?? null
    }
  }, [focus?.id])

  useEffect(() => setResult(null), [selectedId])

  const len = answer.length
  const valid = answer.trim().length >= LIMITS.answerMin && len <= LIMITS.answerMax

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!focus || !selectedId || !valid || inFlight.current) return
    inFlight.current = true
    setSubmitting(true)
    setSubmitError(null)
    try {
      const res = await api.submitAnswer(selectedId, focus.id, {
        answer: answer.trim(),
        outcome: outcome === 'auto' ? null : outcome,
      })
      setResult(res)
      window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
      setAnswer('')
      setOutcome('auto')
      const kind = res.new_status === 'blocked' ? 'warning' : res.new_status === 'clarified' ? 'success' : 'info'
      toast.push(kind, res.message, `Classified as ${STATUS_META[res.new_status].label} (${res.classification_mode === 'rule_based' ? 'rule-based' : 'manual'}).`)
      // Answered (non-open) questions leave the ranking; follow the backend's next best question.
      if (res.new_status !== 'open') setParams({}, { replace: true })
      // Explicit refresh point: re-evaluate BlindSpots (answer overrides persist), then graph/ranking/history.
      await refresh({ detect: true })
    } catch (err) {
      const msg = getErrorMessage(err)
      setSubmitError(msg)
      toast.error('Answer was not saved', msg)
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  if (!ranking && intelLoading) {
    return (
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Skeleton className="h-[560px]" />
        <Skeleton className="h-[560px]" />
      </div>
    )
  }

  return (
    <>
      <PageHeader eyebrow="Next best question" title="Question Intelligence"
        description="Questions ranked by how much connected context each unresolved BlindSpot affects in the graph." />

      {intelError && <div className="mb-4"><ErrorBanner message={intelError} onRetry={() => void refresh()} /></div>}

      <AnimatePresence>
        {result && (
          <div ref={resultRef} className="mb-5 scroll-mt-20">
            <ResultCard result={result} onGraph={() => navigate(`/graph?node=${result.blindspot_id}`)}
              onNext={result.next_best_question ? () => { setParams({ q: result.next_best_question!.id }, { replace: true }); setResult(null) } : undefined} />
          </div>
        )}
      </AnimatePresence>

      {!ranking || ranking.total_questions === 0 ? (
        <div className="panel">
          <EmptyState icon={<MessageCircleQuestion className="h-5 w-5" />} title="No questions yet" description="Questions are generated from detected BlindSpots. Analyze a client conversation first."
            action={<Button variant="primary" onClick={() => navigate('/discovery')}>Open Discovery Workspace</Button>} />
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          {/* Focus question */}
          <div className="min-w-0">
            {!focus ? (
              <div className="panel">
                <EmptyState icon={<Trophy className="h-5 w-5" />} title="Every discovery question has been answered"
                  description="Blocked BlindSpots can still carry active risks — review them in the BlindSpots workspace."
                  action={<Button onClick={() => navigate('/blindspots')}>Review BlindSpots</Button>} />
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div key={focus.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }} className="space-y-4">
                  <section className="panel relative overflow-hidden p-6">
                    <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl" aria-hidden />
                    <div className="relative flex flex-wrap items-center gap-2">
                      {isNextBest ? (
                        <Badge color="#A78BFA"><Sparkles className="h-3 w-3" aria-hidden /> Next best question</Badge>
                      ) : (
                        <Badge>Rank #{rank}</Badge>
                      )}
                      <SeverityBadge severity={focus.severity} />
                      <Badge>{focus.category}</Badge>
                      <Badge color={PRIORITY_COLOR[focus.priority_level]}>{focus.priority_level} priority</Badge>
                    </div>
                    <div className="relative mt-4 flex flex-col gap-6 sm:flex-row sm:items-start">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-muted">{focus.title}</p>
                        <h2 className="mt-1 text-xl font-semibold leading-snug tracking-tight sm:text-2xl">{focus.question}</h2>
                      </div>
                      <div className="flex shrink-0 flex-col items-center rounded-xl border border-border bg-bg/50 px-5 py-3">
                        <span className="label-caps">Priority score</span>
                        <span className="mt-1 text-4xl font-semibold" style={{ color: PRIORITY_COLOR[focus.priority_level] ?? '#F1F5F9' }}>
                          <AnimatedNumber value={focus.priority_score} />
                        </span>
                      </div>
                    </div>
                    <div className="relative mt-6"><ScoreBreakdownBars q={focus} /></div>
                  </section>

                  <section className="panel p-5">
                    <h3 className="flex items-center gap-2 text-sm font-medium"><Info className="h-4 w-4 text-secondary" aria-hidden /> Why this question matters</h3>
                    <p className="mt-2 text-sm leading-relaxed text-text/90">{focus.impact}</p>
                    <p className="mt-2 text-xs leading-relaxed text-muted">{focus.explanation}</p>
                    <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                      <EntityGroup title="Goals" icon={<Target className="h-3 w-3" />} items={focus.affected_goals} />
                      <EntityGroup title="Requirements" icon={<ListChecks className="h-3 w-3" />} items={focus.affected_requirements} />
                      <EntityGroup title="Decisions" icon={<Gavel className="h-3 w-3" />} items={focus.affected_decisions} />
                      <EntityGroup title="Systems" icon={<Boxes className="h-3 w-3" />} items={focus.affected_systems} />
                      <EntityGroup title="Related risks" icon={<ShieldAlert className="h-3 w-3" />} items={focus.related_risks} />
                      <EntityGroup title="Supporting evidence" icon={<Quote className="h-3 w-3" />} items={focus.supporting_evidence} />
                    </div>
                    <Button size="sm" variant="ghost" className="mt-4" onClick={() => navigate(`/graph?node=${focus.blindspot_id}`)} icon={<Network className="h-3.5 w-3.5" aria-hidden />}>
                      Trace in knowledge graph
                    </Button>
                  </section>

                  <form onSubmit={submit} className="panel p-5">
                    <h3 className="flex items-center gap-2 text-sm font-medium"><MessageCircleQuestion className="h-4 w-4 text-primary-soft" aria-hidden /> Record client answer</h3>
                    <label htmlFor="answer" className="sr-only">Client answer</label>
                    <textarea id="answer" value={answer} onChange={(e) => setAnswer(e.target.value)} disabled={submitting} maxLength={LIMITS.answerMax}
                      placeholder="What did the client say? e.g. “Our current Salesforce plan does not include API access.”"
                      className="input mt-3 min-h-28 resize-y" />
                    <div className="mt-1.5 flex justify-between text-[11px] text-faint">
                      <span className="flex items-center gap-1"><Lock className="h-3 w-3" aria-hidden /> Sanitized by the backend before it is persisted to the graph.</span>
                      <span className="tabular-nums">{len}/{LIMITS.answerMax}</span>
                    </div>
                    <fieldset className="mt-4">
                      <legend className="label-caps mb-2">Outcome classification</legend>
                      <div className="flex flex-wrap gap-2">
                        {([
                          { v: 'auto', label: 'Automatic (rule-based)', color: '#A78BFA' },
                          { v: 'open', label: 'Still open', color: STATUS_META.open.color },
                          { v: 'clarified', label: 'Clarified', color: STATUS_META.clarified.color },
                          { v: 'blocked', label: 'Blocked', color: STATUS_META.blocked.color },
                        ] as const).map((o) => (
                          <label key={o.v} className={cn('flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition-colors',
                            outcome === o.v ? 'border-transparent text-text' : 'border-border text-muted hover:text-text')}
                            style={outcome === o.v ? { background: `${o.color}1c`, boxShadow: `inset 0 0 0 1px ${o.color}66` } : undefined}>
                            <input type="radio" name="outcome" value={o.v} checked={outcome === o.v} onChange={() => setOutcome(o.v)} className="sr-only" />
                            <span className="h-2 w-2 rounded-full" style={{ background: o.color }} aria-hidden />
                            {o.label}
                          </label>
                        ))}
                      </div>
                      <p className="mt-2 text-[11px] text-faint">
                        {outcome === 'auto' ? 'The backend matches resolution and blocker terms for this rule. Uncertain answers stay open.' : 'Manual override: the selected outcome is persisted as-is.'}
                      </p>
                    </fieldset>
                    {submitError && <div className="mt-3"><ErrorBanner message={submitError} /></div>}
                    <div className="mt-4 flex items-center gap-3">
                      <Button type="submit" variant="primary" loading={submitting} disabled={!valid} icon={<Send className="h-4 w-4" aria-hidden />}>
                        {submitting ? 'Updating graph…' : 'Submit answer'}
                      </Button>
                      <span className="text-[11px] text-faint">Persists through the Continuous Discovery API</span>
                    </div>
                  </form>
                </motion.div>
              </AnimatePresence>
            )}
          </div>

          {/* Ranking column */}
          <aside className="space-y-4">
            <div className="panel flex items-center gap-5 p-5">
              <ProgressRing value={ranking.discovery_completeness} size={96} stroke={8} color="#34D399">
                <span className="text-lg font-semibold"><AnimatedNumber value={ranking.discovery_completeness} decimals={0} suffix="%" /></span>
              </ProgressRing>
              <div>
                <p className="text-sm font-medium">Discovery completeness</p>
                <p className="mt-0.5 text-xs text-muted">{ranking.answered_questions} of {ranking.total_questions} questions answered</p>
                <p className="mt-1.5 text-[11px] text-faint">Measures answered questions — not architectural readiness.</p>
              </div>
            </div>
            <div className="panel">
              <header className="flex items-center justify-between border-b border-border/70 px-4 py-3">
                <h2 className="text-sm font-medium">Ranked questions</h2>
                <span className="text-xs tabular-nums text-faint">{questions.length} open</span>
              </header>
              <ol className="max-h-[640px] divide-y divide-border/60 overflow-y-auto">
                <AnimatePresence initial={false}>
                  {questions.map((q, i) => {
                    const active = q.id === focus?.id
                    const sev = severityMeta(q.severity)
                    return (
                      <motion.li key={q.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }}>
                        <button onClick={() => setParams({ q: q.id }, { replace: true })} aria-current={active}
                          className={cn('flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-elevated/60', active && 'bg-elevated')}>
                          <span className={cn('mt-0.5 font-mono text-xs tabular-nums', active ? 'text-primary-soft' : 'text-faint')}>{String(i + 1).padStart(2, '0')}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm text-text">{q.title}</span>
                            <span className="mt-0.5 line-clamp-2 block text-xs text-muted">{q.question}</span>
                            <span className="mt-2 flex items-center gap-2">
                              <span className="h-1 flex-1 overflow-hidden rounded-full bg-bg">
                                <motion.span className="block h-full rounded-full" style={{ background: sev.color }} initial={false} animate={{ width: `${(q.priority_score / maxScore) * 100}%` }} />
                              </span>
                              <span className="text-[11px] tabular-nums text-muted">{q.priority_score}</span>
                            </span>
                          </span>
                        </button>
                      </motion.li>
                    )
                  })}
                </AnimatePresence>
                {questions.length === 0 && <li className="px-4 py-6 text-center text-xs text-faint">No open questions.</li>}
              </ol>
            </div>
            <p className="text-center text-[11px] text-faint">Engine: {ranking.engine}</p>
          </aside>
        </div>
      )}
    </>
  )
}
