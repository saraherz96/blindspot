import type { GraphEdge, GraphNode, GraphResponse } from './types'

export interface ImpactSet {
  nodeIds: Set<string>
  edgeIds: Set<string>
  /** Edges on the upstream dependency path (rendered emphasized). */
  pathEdgeIds: Set<string>
}

/**
 * Computes the real connected context for a node, using only edges returned by the backend.
 * For a BlindSpot: upstream dependency path (DEPENDS_ON / REQUIRES / USES_SYSTEM, max 3 hops,
 * not through the Project hub — mirroring the question engine), plus its question, risk,
 * evidence and answers. For any other node: its direct neighborhood.
 */
export function computeImpact(graph: GraphResponse, nodeId: string): ImpactSet {
  const nodes = new Map(graph.nodes.map((n) => [n.id, n]))
  const node = nodes.get(nodeId)
  const nodeIds = new Set<string>([nodeId])
  const edgeIds = new Set<string>()
  const pathEdgeIds = new Set<string>()
  if (!node) return { nodeIds, edgeIds, pathEdgeIds }

  if (node.type !== 'BlindSpot') {
    for (const e of graph.edges) {
      if (e.source === nodeId || e.target === nodeId) {
        edgeIds.add(e.id)
        nodeIds.add(e.source)
        nodeIds.add(e.target)
      }
    }
    return { nodeIds, edgeIds, pathEdgeIds }
  }

  const dependencyTypes = new Set(['DEPENDS_ON', 'REQUIRES', 'USES_SYSTEM'])
  let frontier = new Set([nodeId])
  for (let hop = 0; hop < 4 && frontier.size > 0; hop++) {
    const next = new Set<string>()
    for (const e of graph.edges) {
      if (!dependencyTypes.has(e.type) || !frontier.has(e.target)) continue
      const src = nodes.get(e.source)
      if (!src || src.type === 'Project') continue
      pathEdgeIds.add(e.id)
      edgeIds.add(e.id)
      if (!nodeIds.has(e.source)) {
        nodeIds.add(e.source)
        next.add(e.source)
      }
    }
    frontier = next
  }

  // Outgoing context from the BlindSpot: question, risk, evidence; and answers to its question.
  const outgoing = new Set(['RESOLVED_BY', 'INTRODUCES', 'SUPPORTED_BY'])
  const questionIds = new Set<string>()
  for (const e of graph.edges) {
    if (e.source === nodeId && outgoing.has(e.type)) {
      edgeIds.add(e.id)
      nodeIds.add(e.target)
      if (e.type === 'RESOLVED_BY') questionIds.add(e.target)
    }
    if (e.target === nodeId && e.type === 'HAS_BLINDSPOT') {
      edgeIds.add(e.id)
      nodeIds.add(e.source)
    }
  }
  for (const e of graph.edges) {
    if (questionIds.has(e.source) && e.type === 'HAS_ANSWER') {
      edgeIds.add(e.id)
      nodeIds.add(e.target)
    }
  }
  return { nodeIds, edgeIds, pathEdgeIds }
}

export interface Relationship {
  edge: GraphEdge
  direction: 'out' | 'in'
  other: GraphNode
}

export function relationshipsOf(graph: GraphResponse, nodeId: string): Relationship[] {
  const nodes = new Map(graph.nodes.map((n) => [n.id, n]))
  const out: Relationship[] = []
  for (const e of graph.edges) {
    if (e.source === nodeId) {
      const other = nodes.get(e.target)
      if (other) out.push({ edge: e, direction: 'out', other })
    } else if (e.target === nodeId) {
      const other = nodes.get(e.source)
      if (other) out.push({ edge: e, direction: 'in', other })
    }
  }
  return out
}

export function countByType(nodes: GraphNode[]): Record<string, number> {
  const m: Record<string, number> = {}
  for (const n of nodes) m[n.type] = (m[n.type] ?? 0) + 1
  return m
}
