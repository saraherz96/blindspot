import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  BrainCircuit,
  CheckCircle2,
  Circle,
  Cpu,
  FileText,
  Flag,
  Gavel,
  Layers,
  ListChecks,
  Loader2,
  Lock,
  Network,
  Play,
  Quote,
  RadarIcon,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Target,
  Users,
  XCircle,
} from 'lucide-react'
import { useDiscovery, STAGE_ORDER, type StageId, type StageState } from '../state/DiscoveryContext'
import { useProject } from '../state/ProjectContext'
import { useSystem } from '../state/SystemContext'
import { useToast } from '../state/ToastContext'
import { LIMITS } from '../lib/api'
import { cn, formatBytes } from '../lib/format'
import { entityMeta } from '../lib/entities'
import type { ContextItem, ExtractedContext } from '../lib/types'
import { Badge, Button, PageHeader, Panel } from '../components/ui'

const DEMO_TEXT =
  'NovaRetail wants to automate customer service using an AI agent. The agent must answer product inquiries and track orders. We need to integrate Salesforce. We decided to use WhatsApp. Our budget is 15000 USD. The deadline is two months.'

const STAGES: Record<StageId, { title: string; subtitle: string; icon: ReactNode }> = {
  sanitize: { title: 'Privacy sanitization', subtitle: 'Regex masking of sensitive data before inference', icon: <Lock className="h-4 w-4" /> },
  extract: { title: 'Local AI context extraction', subtitle: 'Structured extraction with evidence validation', icon: <BrainCircuit className="h-4 w-4" /> },
  graph: { title: 'Knowledge graph construction', subtitle: 'Merge entities and evidence into Relate', icon: <Network className="h-4 w-4" /> },
  detect: { title: 'BlindSpot detection', subtitle: 'Rule-based discovery over connected context', icon: <RadarIcon className="h-4 w-4" /> },
  rank: { title: 'Question prioritization', subtitle: 'Graph-impact scoring of open questions', icon: <Sparkles className="h-4 w-4" /> },
}

const STATUS_STYLE = {
  pending: { color: '#64748B', label: 'Pending' },
  processing: { color: '#A78BFA', label: 'Processing' },
  completed: { color: '#34D399', label: 'Completed' },
  failed: { color: '#FB7185', label: 'Failed' },
}

function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [])
  return <span className="tabular-nums">{Math.max(0, Math.floor((now - since) / 1000))}s elapsed</span>
}

function StageRow({ id, state, index, last }: { id: StageId; state: StageState; index: number; last: boolean }) {
  const meta = STAGES[id]
  const st = STATUS_STYLE[state.status]
  return (
    <li className="relative flex gap-4">
      {!last && (
        <div className="absolute left-[19px] top-11 bottom-[-6px] w-px bg-border" aria-hidden>
          <motion.div
            className="w-px bg-gradient-to-b from-success to-primary"
            initial={false}
            animate={{ height: state.status === 'completed' ? '100%' : '0%' }}
            transition={{ duration: 0.5 }}
          />
        </div>
      )}
      <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-surface transition-colors"
        style={{ borderColor: `${st.color}66`, color: st.color, boxShadow: state.status === 'processing' ? `0 0 0 4px ${st.color}1f` : undefined }}>
        {state.status === 'processing' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : state.status === 'completed' ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : state.status === 'failed' ? <XCircle className="h-4 w-4" aria-hidden /> : meta.icon}
      </div>
      <div className="min-w-0 flex-1 pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] text-faint">0{index + 1}</span>
          <h3 className="text-sm font-medium text-text">{meta.title}</h3>
          <Badge color={st.color}>{st.label}</Badge>
          {state.status === 'processing' && state.startedAt && (
            <span className="text-[11px] text-faint"><Elapsed since={state.startedAt} /></span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-faint">{meta.subtitle}</p>
        <AnimatePresence mode="wait">
          {(state.detail || state.error) && (
            <motion.p
              key={state.status + (state.error ?? state.detail ?? '')}
              initial={{ opacity: 0, y: -2 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn('mt-1.5 text-xs', state.error ? 'text-critical' : state.status === 'completed' ? 'text-success/90' : 'text-muted')}
            >
              {state.error ?? state.detail}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </li>
  )
}

const CATEGORIES: Array<{ key: keyof ExtractedContext; type: string; label: string; icon: ReactNode }> = [
  { key: 'goals', type: 'Goal', label: 'Goals', icon: <Target className="h-3.5 w-3.5" /> },
  { key: 'requirements', type: 'Requirement', label: 'Requirements', icon: <ListChecks className="h-3.5 w-3.5" /> },
  { key: 'systems', type: 'System', label: 'Systems', icon: <Boxes className="h-3.5 w-3.5" /> },
  { key: 'constraints', type: 'Constraint', label: 'Constraints', icon: <Flag className="h-3.5 w-3.5" /> },
  { key: 'decisions', type: 'Decision', label: 'Decisions', icon: <Gavel className="h-3.5 w-3.5" /> },
  { key: 'stakeholders', type: 'Stakeholder', label: 'Stakeholders', icon: <Users className="h-3.5 w-3.5" /> },
]

function ItemCard({ item, color }: { item: ContextItem; color: string }) {
  return (
    <div className="rounded-lg border border-border bg-bg/40 p-3" style={{ borderLeft: `2px solid ${color}` }}>
      <p className="text-sm font-medium text-text">{item.title}</p>
      {item.description && item.description !== item.title && <p className="mt-0.5 text-xs text-muted">{item.description}</p>}
    </div>
  )
}

function ExtractionResults({ context }: { context: ExtractedContext }) {
  const evidence = useMemo(() => {
    const all = CATEGORIES.flatMap((c) => context[c.key].map((i) => i.evidence))
    return Array.from(new Set(all.filter(Boolean)))
  }, [context])
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {CATEGORIES.map((c, ci) => {
        const items = context[c.key]
        const color = entityMeta(c.type).color
        return (
          <motion.div key={c.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: ci * 0.05 }} className="panel p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider" style={{ color }}>
                {c.icon} {c.label}
              </h3>
              <span className="text-xs tabular-nums text-faint">{items.length}</span>
            </div>
            {items.length === 0 ? (
              <p className="text-xs text-faint">None extracted with verifiable evidence.</p>
            ) : (
              <div className="space-y-2">{items.map((it, i) => <ItemCard key={i} item={it} color={color} />)}</div>
            )}
          </motion.div>
        )
      })}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="panel p-4 md:col-span-2 xl:col-span-3">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider" style={{ color: entityMeta('Evidence').color }}>
            <Quote className="h-3.5 w-3.5" /> Evidence
          </h3>
          <span className="text-xs tabular-nums text-faint">{evidence.length} verbatim excerpt(s) validated against the sanitized source</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {evidence.map((e, i) => (
            <span key={i} className="rounded-md border border-success/20 bg-success/5 px-2.5 py-1.5 text-xs italic text-text/85">“{e}”</span>
          ))}
          {evidence.length === 0 && <p className="text-xs text-faint">No evidence was retained.</p>}
        </div>
      </motion.div>
    </div>
  )
}

export default function DiscoveryPage() {
  const { project } = useProject()
  const { models, modelsError, modelsLoading, capabilities, refreshModels, connection } = useSystem()
  const d = useDiscovery()
  const toast = useToast()
  const navigate = useNavigate()

  // Default model: backend recommendation if installed, otherwise the first installed model.
  useEffect(() => {
    if (d.model && models.some((m) => m.name === d.model)) return
    if (models.length === 0) return
    const rec = capabilities?.recommended_model
    d.setModel(models.find((m) => m.name === rec)?.name ?? models[0].name)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [models, capabilities?.recommended_model])

  const len = d.text.length
  const tooShort = d.text.trim().length < LIMITS.extractionMin
  const tooLong = len > LIMITS.extractionMax
  const canRun = !d.running && !tooShort && !tooLong && !!d.model && connection === 'online'
  const anyStarted = STAGE_ORDER.some((s) => d.stages[s].status !== 'pending')
  const selectedModel = models.find((m) => m.name === d.model)

  const prevCompleted = useRef(d.completed)
  useEffect(() => {
    if (d.completed && !prevCompleted.current) toast.success('Discovery analysis complete', 'Knowledge graph, BlindSpots and question ranking are up to date.')
    prevCompleted.current = d.completed
  }, [d.completed, toast])

  return (
    <>
      <PageHeader
        eyebrow="Guided discovery"
        title="Discovery Workspace"
        description="Turn a client conversation into connected, evidence-backed project intelligence — processed entirely on this device."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        {/* Input column */}
        <div className="space-y-4">
          {project && (
            <div className="panel flex items-start gap-4 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-sm font-semibold text-primary-soft ring-1 ring-primary/30">
                {project.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-medium">{project.name}</h2>
                  <Badge>{project.industry}</Badge>
                </div>
                <p className="mt-1 text-sm text-muted">{project.goal}</p>
              </div>
            </div>
          )}

          <Panel
            title="Client conversation"
            icon={<FileText className="h-4 w-4" />}
            actions={
              <button
                onClick={() => d.setText(DEMO_TEXT)}
                disabled={d.running}
                className="inline-flex items-center gap-1.5 rounded-md border border-primary/30 bg-primary/10 px-2 py-1 text-[11px] font-medium text-primary-soft hover:bg-primary/20 disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3" aria-hidden /> Load synthetic NovaRetail demo
              </button>
            }
          >
            <label htmlFor="transcript" className="sr-only">Client conversation or transcript</label>
            <textarea
              id="transcript"
              value={d.text}
              onChange={(e) => d.setText(e.target.value)}
              disabled={d.running}
              placeholder="Paste meeting notes, a call transcript, or an email thread from the client…"
              className="input min-h-[220px] resize-y font-[450] leading-relaxed"
              aria-describedby="transcript-help"
            />
            <div id="transcript-help" className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="flex items-center gap-1.5 text-faint">
                <Lock className="h-3 w-3" aria-hidden /> Held in memory only — never stored in the browser. Sensitive patterns are masked by the backend before inference.
              </span>
              <span className={cn('tabular-nums', tooLong ? 'text-critical' : len > LIMITS.extractionMax * 0.9 ? 'text-warning' : 'text-faint')}>
                {len.toLocaleString()} / {LIMITS.extractionMax.toLocaleString()}
              </span>
            </div>
          </Panel>

          <Panel
            title="Local inference"
            icon={<Cpu className="h-4 w-4" />}
            actions={
              <Button size="sm" variant="ghost" onClick={() => void refreshModels()} loading={modelsLoading} icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden />}>
                Models
              </Button>
            }
          >
            {modelsError ? (
              <p className="text-sm text-critical">{modelsError} Start Ollama locally and refresh.</p>
            ) : models.length === 0 && !modelsLoading ? (
              <p className="text-sm text-muted">No installed Ollama models found. Install one, e.g. <code className="font-mono text-xs">ollama pull qwen2.5:3b</code>.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                <div>
                  <label htmlFor="model" className="mb-1.5 block text-xs font-medium text-muted">Installed Ollama model</label>
                  <select id="model" className="input" value={d.model} onChange={(e) => d.setModel(e.target.value)} disabled={d.running}>
                    {models.map((m) => (
                      <option key={m.name} value={m.name}>
                        {m.name}
                        {m.details?.parameter_size ? ` · ${m.details.parameter_size}` : ''}
                        {m.name === capabilities?.recommended_model ? ' · recommended' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                {selectedModel && (
                  <div className="flex flex-wrap gap-1.5 sm:justify-end">
                    {selectedModel.details?.family && <Badge>{selectedModel.details.family}</Badge>}
                    {selectedModel.details?.quantization_level && <Badge>{selectedModel.details.quantization_level}</Badge>}
                    <Badge>{formatBytes(selectedModel.size)}</Badge>
                  </div>
                )}
              </div>
            )}
            {capabilities && (
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-border bg-bg/40 p-3 text-center">
                <div>
                  <p className="label-caps">Available RAM</p>
                  <p className="mt-1 text-sm tabular-nums">{capabilities.available_ram_gb} / {capabilities.total_ram_gb} GB</p>
                </div>
                <div>
                  <p className="label-caps">Mode</p>
                  <p className="mt-1 text-sm">{capabilities.recommended_mode.replace('_', ' ')}</p>
                </div>
                <div>
                  <p className="label-caps">Recommended</p>
                  <p className="mt-1 truncate text-sm">{capabilities.recommended_model ?? '—'}</p>
                </div>
              </div>
            )}
            {capabilities?.recommended_mode === 'graph_only' && (
              <p className="mt-3 flex items-start gap-2 text-xs text-warning">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                Available memory is low (estimate). Local inference may be slow or fail; close other applications or choose a smaller model.
              </p>
            )}
          </Panel>

          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg" variant="primary" onClick={() => void d.run()} disabled={!canRun} loading={d.running} icon={<Play className="h-4 w-4" aria-hidden />}>
              {d.running ? 'Analyzing discovery…' : 'Analyze Discovery'}
            </Button>
            {d.hasFailure && !d.running && (
              <Button size="lg" variant="danger" onClick={() => void d.retry()} icon={<RotateCcw className="h-4 w-4" aria-hidden />}>
                Retry failed stage
              </Button>
            )}
            {anyStarted && !d.running && (
              <Button variant="ghost" onClick={d.reset}>Reset pipeline</Button>
            )}
            {tooShort && len > 0 && <span className="text-xs text-faint">At least {LIMITS.extractionMin} characters required.</span>}
          </div>
        </div>

        {/* Pipeline column */}
        <div className="space-y-4">
          <Panel title="Discovery pipeline" icon={<Layers className="h-4 w-4" />} className="relative overflow-hidden"
            actions={<span className="text-[11px] text-faint">Live backend operation states</span>}>
            <div className="pointer-events-none absolute inset-0 grid-bg opacity-60" aria-hidden />
            <ol className="relative" aria-live="polite">
              {STAGE_ORDER.map((id, i) => (
                <StageRow key={id} id={id} index={i} state={d.stages[id]} last={i === STAGE_ORDER.length - 1} />
              ))}
            </ol>
            {!anyStarted && (
              <p className="relative -mt-2 flex items-center gap-2 text-xs text-faint">
                <Circle className="h-3 w-3" aria-hidden /> Stages run sequentially against the local API. Sanitization is confirmed only when the extraction response returns.
              </p>
            )}
            <AnimatePresence>
              {d.completed && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="relative mt-2 flex flex-wrap gap-2 rounded-lg border border-success/30 bg-success/5 p-3">
                  <p className="w-full text-sm text-success">Discovery intelligence is ready.</p>
                  <Button size="sm" variant="primary" onClick={() => navigate('/graph')} icon={<Network className="h-3.5 w-3.5" aria-hidden />}>Explore knowledge graph</Button>
                  <Button size="sm" onClick={() => navigate('/questions')} icon={<Sparkles className="h-3.5 w-3.5" aria-hidden />}>Next best question</Button>
                  <Button size="sm" variant="ghost" onClick={() => navigate('/blindspots')} icon={<ArrowRight className="h-3.5 w-3.5" aria-hidden />}>BlindSpots</Button>
                </motion.div>
              )}
            </AnimatePresence>
          </Panel>

          {d.results.extraction && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { l: 'Model', v: d.results.extraction.model },
                { l: 'Inference time', v: `${d.results.extraction.processing_time_seconds}s` },
                { l: 'Masked items', v: String(d.results.extraction.privacy_report.sensitive_items_detected ?? 0) },
                { l: 'Processing', v: d.results.extraction.processing_mode },
              ].map((s) => (
                <div key={s.l} className="panel p-3">
                  <p className="label-caps">{s.l}</p>
                  <p className="mt-1 truncate text-sm font-medium">{s.v}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {d.results.extraction && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-medium text-muted">Extracted context</h2>
          <ExtractionResults context={d.results.extraction.context} />
        </section>
      )}
    </>
  )
}
