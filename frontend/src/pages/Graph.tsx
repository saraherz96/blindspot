import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeft,
  ArrowRight,
  Crosshair,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Minus,
  Network,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Tag,
  X,
} from 'lucide-react'
import { useProject } from '../state/ProjectContext'
import { ENTITY_ORDER, entityMeta, relLabel, STATUS_META } from '../lib/entities'
import { computeImpact, countByType, relationshipsOf } from '../lib/graphAnalysis'
import { cn } from '../lib/format'
import type { BlindSpot } from '../lib/types'
import { GraphCanvas, type GraphCanvasHandle, type LayoutName } from '../components/graph/GraphCanvas'
import { EntityShape } from '../components/graph/EntityShape'
import { Badge, Button, EmptyState, ErrorBanner, SeverityBadge, Skeleton, StatusBadge } from '../components/ui'

function ToolButton({ label, onClick, children, active }: { label: string; onClick: () => void; children: React.ReactNode; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={cn('flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-elevated hover:text-text', active && 'bg-primary/15 text-primary-soft')}
    >
      {children}
    </button>
  )
}

export default function GraphPage() {
  const { intel, intelLoading, intelError, refresh } = useProject()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const canvasRef = useRef<GraphCanvasHandle>(null)
  const [hidden, setHidden] = useState<Set<string>>(() => new Set())
  const [search, setSearch] = useState('')
  const [labels, setLabels] = useState(false)
  const [layout, setLayout] = useState<LayoutName>('force')
  const [expanded, setExpanded] = useState(false)
  const selectedId = params.get('node')
  const setSelected = (id: string | null) => setParams(id ? { node: id } : {}, { replace: true })

  const graph = intel.graph
  const bsIndex = useMemo(() => new Map<string, BlindSpot>((intel.blindspots?.blindspots ?? []).map((b) => [b.id, b])), [intel.blindspots])
  const counts = useMemo(() => countByType(graph?.nodes ?? []), [graph])
  const presentTypes = ENTITY_ORDER.filter((t) => counts[t])
  const selected = graph?.nodes.find((n) => n.id === selectedId) ?? null
  const rels = useMemo(() => (graph && selectedId ? relationshipsOf(graph, selectedId) : []), [graph, selectedId])
  const impact = useMemo(() => (graph && selectedId ? computeImpact(graph, selectedId) : null), [graph, selectedId])
  const selectedBs = selected ? bsIndex.get(selected.id) : undefined

  // Focus the selected node once the graph is available (e.g. arriving from a BlindSpot card).
  useEffect(() => {
    if (!selectedId || !graph) return
    const t = window.setTimeout(() => canvasRef.current?.focus(selectedId), 750)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, !!graph])

  useEffect(() => {
    if (!expanded) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setExpanded(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expanded])

  const searchMatches = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q || !graph) return []
    return graph.nodes.filter((n) => n.label.toLowerCase().includes(q)).slice(0, 8)
  }, [search, graph])

  const toggleType = (t: string) =>
    setHidden((prev) => {
      const next = new Set(prev)
      if (next.has(t)) next.delete(t)
      else next.add(t)
      return next
    })

  if (!graph && intelLoading) return <Skeleton className="h-[calc(100vh-9rem)] w-full rounded-xl" />
  if (!graph) {
    return intelError ? <ErrorBanner message={intelError} onRetry={() => void refresh()} /> : <Skeleton className="h-[calc(100vh-9rem)] w-full rounded-xl" />
  }

  const onlyProject = graph.nodes.length <= 1

  return (
    <div className={cn(expanded ? 'fixed inset-0 z-50 bg-bg p-3' : 'relative')}>
      {!expanded && (
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="label-caps mb-1.5 text-primary-soft">Relate · embedded graph</p>
            <h1 className="text-2xl font-semibold tracking-tight">Living Knowledge Graph</h1>
            <p className="mt-1.5 text-sm text-muted">
              {graph.total_nodes} nodes · {graph.total_edges} relationships persisted locally. Select a BlindSpot to trace the dependency path it affects.
            </p>
          </div>
        </div>
      )}

      <div className={cn('panel relative overflow-hidden', expanded ? 'h-full' : 'h-[calc(100vh-13rem)] min-h-[520px]')}>
        <div className="pointer-events-none absolute inset-0 grid-bg" aria-hidden />
        {onlyProject ? (
          <div className="relative flex h-full items-center justify-center">
            <EmptyState
              icon={<Network className="h-5 w-5" />}
              title="The graph only contains the project node"
              description="Analyze a client conversation to extract goals, requirements, systems and evidence into the graph."
              action={<Button variant="primary" onClick={() => navigate('/discovery')}>Open Discovery Workspace</Button>}
            />
          </div>
        ) : (
          <GraphCanvas
            ref={canvasRef}
            graph={graph}
            blindspots={bsIndex}
            selectedId={selectedId}
            onSelect={setSelected}
            hiddenTypes={hidden}
            search={search}
            showEdgeLabels={labels}
            layout={layout}
          />
        )}

        {/* Toolbar */}
        {!onlyProject && (
          <div className="absolute left-3 top-3 flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-faint" aria-hidden />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search nodes…" aria-label="Search nodes"
                className="h-9 w-56 rounded-lg border border-border bg-surface/95 pl-8 pr-7 text-sm backdrop-blur placeholder:text-faint focus:border-primary/60 focus:outline-none" />
              {search && (
                <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-faint hover:text-text" aria-label="Clear search">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              {searchMatches.length > 0 && (
                <div className="absolute left-0 top-full z-20 mt-1 w-72 overflow-hidden rounded-lg border border-border bg-elevated shadow-xl">
                  {searchMatches.map((n) => (
                    <button key={n.id} onClick={() => { setSelected(n.id); canvasRef.current?.focus(n.id) }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-surface">
                      <EntityShape type={n.type} size={11} />
                      <span className="truncate">{n.label}</span>
                      <span className="ml-auto text-faint">{n.type}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center gap-0.5 rounded-lg border border-border bg-surface/95 p-0.5 backdrop-blur">
              <ToolButton label="Zoom in" onClick={() => canvasRef.current?.zoomBy(1.25)}><Plus className="h-4 w-4" /></ToolButton>
              <ToolButton label="Zoom out" onClick={() => canvasRef.current?.zoomBy(0.8)}><Minus className="h-4 w-4" /></ToolButton>
              <ToolButton label="Fit to viewport" onClick={() => canvasRef.current?.fit()}><Crosshair className="h-4 w-4" /></ToolButton>
              <ToolButton label="Reset layout" onClick={() => canvasRef.current?.resetLayout()}><RotateCcw className="h-4 w-4" /></ToolButton>
              <ToolButton label="Toggle relationship labels" active={labels} onClick={() => setLabels((l) => !l)}><Tag className="h-4 w-4" /></ToolButton>
              <ToolButton label={expanded ? 'Exit expanded view' : 'Expanded view'} onClick={() => setExpanded((e) => !e)}>
                {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </ToolButton>
            </div>
            <select value={layout} onChange={(e) => setLayout(e.target.value as LayoutName)} aria-label="Graph layout"
              className="h-9 rounded-lg border border-border bg-surface/95 px-2 text-xs text-muted backdrop-blur focus:outline-none">
              <option value="force">Force-directed</option>
              <option value="concentric">Concentric by type</option>
              <option value="hierarchy">Hierarchy</option>
            </select>
          </div>
        )}

        {/* Legend + filters */}
        {!onlyProject && (
          <div className="absolute bottom-3 left-3 max-h-[55%] w-52 overflow-y-auto rounded-xl border border-border bg-surface/95 p-3 backdrop-blur">
            <p className="label-caps mb-2">Entities · click to filter</p>
            <ul className="space-y-0.5">
              {presentTypes.map((t) => {
                const off = hidden.has(t)
                return (
                  <li key={t}>
                    <button onClick={() => toggleType(t)} aria-pressed={!off}
                      className={cn('flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-xs transition-opacity hover:bg-elevated', off && 'opacity-40')}>
                      <EntityShape type={t} size={12} />
                      <span className="flex-1 text-left text-text/90">{entityMeta(t).plural}</span>
                      <span className="tabular-nums text-faint">{counts[t]}</span>
                      {off ? <EyeOff className="h-3 w-3 text-faint" aria-hidden /> : <Eye className="h-3 w-3 text-faint" aria-hidden />}
                    </button>
                  </li>
                )
              })}
            </ul>
            <div className="mt-3 space-y-1.5 border-t border-border pt-2.5 text-[11px] text-muted">
              <p className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm border-2 border-critical" /> Critical unresolved</p>
              <p className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm bg-success" /> Clarified BlindSpot</p>
              <p className="flex items-center gap-2"><span className="h-0 w-4 border-t-2 border-dashed border-critical/70" /> Depends on</p>
            </div>
          </div>
        )}

        {/* Details panel */}
        <AnimatePresence>
          {selected && (
            <motion.aside
              key="details"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              className="absolute bottom-3 right-3 top-3 flex w-[min(360px,calc(100%-1.5rem))] flex-col overflow-hidden rounded-xl border border-border bg-surface/97 shadow-2xl shadow-black/50 backdrop-blur"
              aria-label="Node details"
            >
              <div className="border-b border-border p-4" style={{ background: `linear-gradient(180deg, ${entityMeta(selected.type).color}14, transparent)` }}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <EntityShape type={selected.type} size={14} />
                    <span className="text-xs font-medium" style={{ color: entityMeta(selected.type).color }}>{selected.type}</span>
                  </div>
                  <button onClick={() => setSelected(null)} className="rounded p-1 text-faint hover:bg-elevated hover:text-text" aria-label="Close details">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <h2 className="mt-2 text-base font-semibold leading-snug">{selected.label}</h2>
                {selected.description && selected.description !== selected.label && (
                  <p className="mt-1.5 text-sm text-muted">{selected.description}</p>
                )}
                {selectedBs && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <StatusBadge status={selectedBs.status} />
                    <SeverityBadge severity={selectedBs.severity} label={selectedBs.severity_label} />
                    <Badge>{selectedBs.category}</Badge>
                  </div>
                )}
              </div>
              <div className="flex-1 space-y-4 overflow-y-auto p-4">
                {selectedBs && (
                  <div className="rounded-lg border border-border bg-bg/50 p-3">
                    <p className="text-xs text-muted">{STATUS_META[selectedBs.status].description}</p>
                    <p className="mt-2 text-sm text-text">{selectedBs.question}</p>
                    <Button size="sm" variant="primary" className="mt-3" onClick={() => navigate('/questions')} icon={<Sparkles className="h-3.5 w-3.5" aria-hidden />}>
                      Question intelligence
                    </Button>
                  </div>
                )}
                {impact && selected.type === 'BlindSpot' && (
                  <div>
                    <p className="label-caps mb-2">Affected dependency path</p>
                    <p className="text-xs text-muted">
                      {impact.pathEdgeIds.size} dependency relationship(s) link {impact.nodeIds.size - 1} connected entit{impact.nodeIds.size - 1 === 1 ? 'y' : 'ies'} to this BlindSpot.
                    </p>
                  </div>
                )}
                <div>
                  <p className="label-caps mb-2">Relationships · {rels.length}</p>
                  <ul className="space-y-1">
                    {rels.map(({ edge, direction, other }) => (
                      <li key={edge.id}>
                        <button onClick={() => { setSelected(other.id); canvasRef.current?.focus(other.id) }}
                          className="group flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left hover:bg-elevated">
                          <span className="mt-0.5 text-faint">{direction === 'out' ? <ArrowRight className="h-3 w-3" /> : <ArrowLeft className="h-3 w-3" />}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-mono text-[10px] uppercase tracking-wide text-faint">{relLabel(edge.type)}</span>
                            <span className="flex items-center gap-1.5 text-xs text-text/90">
                              <EntityShape type={other.type} size={10} />
                              <span className="truncate">{other.label}</span>
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                    {rels.length === 0 && <li className="text-xs text-faint">No relationships.</li>}
                  </ul>
                </div>
                <p className="break-all font-mono text-[10px] text-faint">id {selected.id}</p>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
