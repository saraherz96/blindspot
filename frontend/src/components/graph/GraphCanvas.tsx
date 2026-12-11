import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react'
import cytoscape, { type Core, type ElementDefinition, type LayoutOptions, type StylesheetJson } from 'cytoscape'
import { entityMeta, relLabel } from '../../lib/entities'
import { prefersReducedMotion, truncate } from '../../lib/format'
import { computeImpact } from '../../lib/graphAnalysis'
import type { BlindSpot, GraphResponse } from '../../lib/types'

export type LayoutName = 'force' | 'concentric' | 'hierarchy'

export interface GraphCanvasHandle {
  fit: () => void
  resetLayout: () => void
  focus: (id: string) => void
  zoomBy: (factor: number) => void
}

interface Props {
  graph: GraphResponse
  blindspots?: Map<string, BlindSpot>
  selectedId?: string | null
  onSelect?: (id: string | null) => void
  hiddenTypes?: Set<string>
  search?: string
  showEdgeLabels?: boolean
  layout?: LayoutName
  /** Compact preview: no labels on evidence, lower zoom range. */
  compact?: boolean
}

const TYPE_RANK: Record<string, number> = {
  Project: 6,
  Goal: 5,
  Requirement: 4,
  System: 4,
  Decision: 4,
  Constraint: 4,
  Stakeholder: 4,
  BlindSpot: 3,
  Question: 2,
  Risk: 2,
  Evidence: 1,
  Answer: 1,
}

const STYLE: StylesheetJson = [
  {
    selector: 'node',
    style: {
      'background-color': 'data(color)',
      'background-opacity': 0.9,
      shape: 'data(shape)' as never,
      width: 'data(size)',
      height: 'data(size)',
      label: 'data(short)',
      color: '#CBD5E1',
      'font-size': 9,
      'font-family': 'Inter, Segoe UI, system-ui, sans-serif',
      'text-valign': 'bottom',
      'text-halign': 'center',
      'text-margin-y': 5,
      'text-wrap': 'wrap',
      'text-max-width': '110px',
      'text-background-color': '#080C16',
      'text-background-opacity': 0.65,
      'text-background-padding': '2px',
      'text-background-shape': 'roundrectangle',
      'border-width': 1.5,
      'border-color': '#0B1020',
      'overlay-opacity': 0,
      'transition-property': 'opacity, border-width, border-color, background-opacity',
      'transition-duration': 250,
      'min-zoomed-font-size': 7,
    },
  },
  { selector: 'node[type = "Project"]', style: { 'font-size': 12, 'font-weight': 600, color: '#F1F5F9', 'border-width': 3, 'border-color': '#C4B5FD' } },
  { selector: 'node[type = "Evidence"]', style: { 'font-size': 7, color: '#94A3B8' } },
  { selector: 'node[type = "BlindSpot"]', style: { 'font-size': 10, 'font-weight': 600, color: '#FECDD3' } },
  { selector: 'node.status-clarified', style: { 'background-color': '#34D399', 'border-color': '#065F46', 'border-width': 2 } },
  { selector: 'node.status-blocked', style: { 'border-color': '#FB7185', 'border-width': 3, 'border-style': 'double' } },
  { selector: 'node.critical', style: { 'border-color': '#FDA4AF', 'border-width': 3 } },
  { selector: 'node.critical.pulse', style: { 'border-width': 7, 'border-color': '#FB7185', 'border-opacity': 0.45 } },
  {
    selector: 'edge',
    style: {
      width: 1.1,
      'line-color': '#334155',
      'target-arrow-color': '#475569',
      'target-arrow-shape': 'triangle',
      'arrow-scale': 0.65,
      'curve-style': 'bezier',
      opacity: 0.75,
      'font-size': 7,
      color: '#94A3B8',
      'text-rotation': 'autorotate',
      'text-background-color': '#080C16',
      'text-background-opacity': 0.8,
      'text-background-padding': '1px',
      'transition-property': 'opacity, line-color, width',
      'transition-duration': 250,
    },
  },
  { selector: 'edge[type = "DEPENDS_ON"]', style: { 'line-color': '#7F1D3B', 'target-arrow-color': '#FB7185', 'line-style': 'dashed' } },
  { selector: 'edge[type = "SUPPORTED_BY"]', style: { 'line-color': '#1E3A34', 'target-arrow-color': '#34D399', width: 0.8 } },
  { selector: 'edge.show-label', style: { label: 'data(label)' } },
  { selector: '.hidden', style: { display: 'none' } },
  { selector: '.dim', style: { opacity: 0.12 } },
  { selector: 'node.match', style: { 'border-color': '#22D3EE', 'border-width': 3 } },
  { selector: '.faded', style: { opacity: 0.08 } },
  { selector: 'node.highlighted', style: { opacity: 1 } },
  { selector: 'edge.highlighted', style: { opacity: 1, width: 1.8, 'line-color': '#8B5CF6', 'target-arrow-color': '#A78BFA', label: 'data(label)' } },
  { selector: 'edge.path', style: { width: 2.6, 'line-color': '#FB7185', 'target-arrow-color': '#FB7185', 'line-style': 'solid' } },
  { selector: 'node.selected', style: { 'border-color': '#F1F5F9', 'border-width': 4, 'background-opacity': 1 } },
]

function layoutOptions(name: LayoutName, animate: boolean, randomize: boolean): LayoutOptions {
  const common = { animate, animationDuration: 650, fit: true, padding: 48 }
  if (name === 'concentric') {
    return {
      name: 'concentric',
      ...common,
      concentric: (n: cytoscape.NodeSingular) => TYPE_RANK[n.data('type') as string] ?? 0,
      levelWidth: () => 1,
      minNodeSpacing: 18,
      spacingFactor: 0.9,
    } as LayoutOptions
  }
  if (name === 'hierarchy') {
    return { name: 'breadthfirst', ...common, directed: true, roots: 'node[type = "Project"]', spacingFactor: 1.1 } as LayoutOptions
  }
  return {
    name: 'cose',
    ...common,
    randomize,
    nodeDimensionsIncludeLabels: true,
    idealEdgeLength: () => 70,
    nodeRepulsion: () => 9000,
    edgeElasticity: () => 80,
    gravity: 0.35,
    numIter: 1200,
  } as LayoutOptions
}

export const GraphCanvas = forwardRef<GraphCanvasHandle, Props>(function GraphCanvas(
  { graph, blindspots, selectedId = null, onSelect, hiddenTypes, search = '', showEdgeLabels = false, layout = 'force', compact = false },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null)
  const cyRef = useRef<Core | null>(null)
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const layoutRef = useRef(layout)
  layoutRef.current = layout
  const firstLayout = useRef(true)
  const runningLayout = useRef<cytoscape.Layouts | null>(null)

  const runLayout = (randomize: boolean) => {
    const cy = cyRef.current
    if (!cy || cy.destroyed() || cy.nodes().length === 0) return
    const animate = !firstLayout.current && !prefersReducedMotion()
    firstLayout.current = false
    runningLayout.current?.stop()
    const l = cy.elements(':visible').layout(layoutOptions(layoutRef.current, animate, randomize))
    runningLayout.current = l
    l.run()
  }

  // Mount once.
  useEffect(() => {
    if (!containerRef.current) return
    firstLayout.current = true
    const cy = cytoscape({
      container: containerRef.current,
      style: STYLE,
      minZoom: 0.15,
      maxZoom: 3,
      boxSelectionEnabled: false,
    })
    cy.on('tap', 'node', (e) => onSelectRef.current?.(e.target.id()))
    cy.on('tap', (e) => {
      if (e.target === cy) onSelectRef.current?.(null)
    })
    cyRef.current = cy
    const ro = new ResizeObserver(() => cy.resize())
    ro.observe(containerRef.current)
    return () => {
      ro.disconnect()
      // Stop layouts/animations before destroying to avoid callbacks on a destroyed instance.
      runningLayout.current?.stop()
      runningLayout.current = null
      cy.stop(true, false)
      cy.elements().stop(true, false)
      cy.removeAllListeners()
      cyRef.current = null
      // cose finishes its last positioning tick asynchronously; destroy after it drains.
      window.setTimeout(() => {
        if (!cy.destroyed()) cy.destroy()
      }, 3000)
    }
  }, [])

  // Diff elements; run layout only when the element set changes.
  useEffect(() => {
    const cy = cyRef.current
    if (!cy) return
    const nodeIds = new Set(graph.nodes.map((n) => n.id))
    const edgeIds = new Set(graph.edges.filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target)).map((e) => e.id))
    let changed = false

    cy.batch(() => {
      cy.elements().forEach((el) => {
        if (!(el.isNode() ? nodeIds : edgeIds).has(el.id())) {
          el.remove()
          changed = true
        }
      })
      const toAdd: ElementDefinition[] = []
      for (const n of graph.nodes) {
        const meta = entityMeta(n.type)
        const short = compact && n.type === 'Evidence' ? '' : truncate(n.label, n.type === 'Evidence' ? 26 : 34)
        const data = { id: n.id, label: n.label, short, type: n.type, color: meta.color, shape: meta.shape, size: meta.size }
        const existing = cy.getElementById(n.id)
        if (existing.nonempty()) existing.data(data)
        else toAdd.push({ group: 'nodes', data })
      }
      for (const e of graph.edges) {
        if (!edgeIds.has(e.id) || cy.getElementById(e.id).nonempty()) continue
        toAdd.push({ group: 'edges', data: { id: e.id, source: e.source, target: e.target, type: e.type, label: relLabel(e.type) } })
      }
      if (toAdd.length) {
        // Seed new nodes next to an existing neighbor so animated layouts look continuous.
        const added = cy.add(toAdd)
        added.nodes().forEach((n, i) => {
          const anchor = n.neighborhood().nodes().filter((m) => !added.contains(m))
          if (anchor.nonempty()) {
            const p = anchor[0].position()
            n.position({ x: p.x + (Math.random() - 0.5) * 60, y: p.y + (Math.random() - 0.5) * 60 })
          } else {
            // Spread initial positions so edges are drawable before the first layout completes.
            const a = i * 2.399963
            const r = 20 * Math.sqrt(i + 1)
            n.position({ x: r * Math.cos(a), y: r * Math.sin(a) })
          }
        })
        changed = true
      }
    })
    if (changed) runLayout(firstLayout.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph, compact])

  // BlindSpot status / severity decorations (statuses come from the detection response).
  useEffect(() => {
    const cy = cyRef.current
    if (!cy) return
    cy.batch(() => {
      cy.nodes('[type = "BlindSpot"]').forEach((n) => {
        const b = blindspots?.get(n.id())
        n.removeClass('status-open status-clarified status-blocked critical')
        if (!b) return
        n.addClass(`status-${b.status}`)
        if (b.severity >= 3 && b.status !== 'clarified') n.addClass('critical')
      })
    })
  }, [blindspots, graph])

  // Subtle pulse for critical unresolved BlindSpots (class toggle; CSS-like transition; disabled for reduced motion).
  useEffect(() => {
    if (prefersReducedMotion()) return
    let on = false
    const t = window.setInterval(() => {
      const cy = cyRef.current
      if (!cy || document.hidden) return
      on = !on
      cy.nodes('.critical').toggleClass('pulse', on)
    }, 1100)
    return () => window.clearInterval(t)
  }, [])

  // Type filters + search.
  useEffect(() => {
    const cy = cyRef.current
    if (!cy) return
    const q = search.trim().toLowerCase()
    cy.batch(() => {
      cy.nodes().forEach((n) => {
        n.toggleClass('hidden', hiddenTypes?.has(n.data('type') as string) ?? false)
        const matches = q.length > 0 && (n.data('label') as string).toLowerCase().includes(q)
        n.toggleClass('match', matches)
        n.toggleClass('dim', q.length > 0 && !matches)
      })
      cy.edges().toggleClass('dim', q.length > 0)
    })
  }, [hiddenTypes, search, graph])

  useEffect(() => {
    cyRef.current?.edges().toggleClass('show-label', showEdgeLabels)
  }, [showEdgeLabels, graph])

  // Selection: highlight connected neighbors / dependency path.
  const impact = useMemo(() => (selectedId ? computeImpact(graph, selectedId) : null), [graph, selectedId])
  useEffect(() => {
    const cy = cyRef.current
    if (!cy) return
    cy.batch(() => {
      cy.elements().removeClass('faded highlighted path selected')
      if (!impact || !selectedId) return
      cy.nodes().forEach((n) => {
        n.addClass(impact.nodeIds.has(n.id()) ? 'highlighted' : 'faded')
      })
      cy.edges().forEach((e) => {
        const id = e.id()
        e.addClass(impact.edgeIds.has(id) ? 'highlighted' : 'faded')
        if (impact.pathEdgeIds.has(id)) e.addClass('path')
      })
      cy.getElementById(selectedId).addClass('selected')
    })
  }, [impact, selectedId])

  // Re-layout on layout change.
  useEffect(() => {
    if (cyRef.current && !firstLayout.current) runLayout(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout])

  useImperativeHandle(ref, () => ({
    fit: () => cyRef.current && !cyRef.current.destroyed() && cyRef.current.animate({ fit: { eles: cyRef.current.elements(':visible'), padding: 48 } }, { duration: 350 }),
    resetLayout: () => runLayout(true),
    focus: (id: string) => {
      const cy = cyRef.current
      if (!cy || cy.destroyed()) return
      const el = cy.getElementById(id)
      if (el.empty()) return
      const target = el.closedNeighborhood(':visible')
      cy.animate({ fit: { eles: target, padding: 80 } }, { duration: prefersReducedMotion() ? 0 : 450 })
    },
    zoomBy: (factor: number) => {
      const cy = cyRef.current
      if (!cy) return
      cy.animate({ zoom: { level: cy.zoom() * factor, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } } }, { duration: 200 })
    },
  }))

  return <div ref={containerRef} className="h-full w-full" role="img" aria-label="Interactive knowledge graph" />
})
