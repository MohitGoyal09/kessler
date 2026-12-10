import type { Edge, Node } from '@xyflow/react'
import type { Graph, GraphNode } from './api'

// Left to right: what the plan involves -> the lessons that share it -> what went wrong -> where it was learned.
const COLUMN: Record<string, number> = { Plan: 0, Mission: 1, Component: 1, Subsystem: 1, Lesson: 2, FailureMode: 3, Center: 4, Directorate: 4 }
export const WIDTH: Record<string, number> = { Plan: 120, Mission: 168, Component: 168, Subsystem: 168, Lesson: 236, FailureMode: 196, Center: 132, Directorate: 160 }
const COL_GAP = 84
const ROW: Record<string, number> = { Lesson: 96, FailureMode: 72, default: 52 }

export interface FlowNodeData extends Record<string, unknown> {
  node: GraphNode
  dim: boolean
  selected: boolean
}

export function layoutGraph(graph: Graph, selectedId?: string | null): { nodes: Node<FlowNodeData>[]; edges: Edge[] } {
  const degree = new Map<string, number>()
  for (const e of graph.edges) for (const id of [e.from, e.to]) degree.set(id, (degree.get(id) ?? 0) + 1)
  const cols = new Map<number, GraphNode[]>()
  for (const n of graph.nodes) {
    const c = COLUMN[n.type] ?? 1
    cols.set(c, [...(cols.get(c) ?? []), n])
  }
  const used = [...cols.keys()].sort((a, b) => a - b)
  const xOf = new Map<number, number>()
  let x = 0
  for (const c of used) {
    xOf.set(c, x)
    x += Math.max(...(cols.get(c) ?? []).map((n) => WIDTH[n.type] ?? 160)) + COL_GAP
  }
  const heights = used.map((c) => (cols.get(c) ?? []).reduce((h, n) => h + (ROW[n.type] ?? ROW.default), 0))
  const tallest = Math.max(...heights, 0)
  const neighbours = new Set<string>()
  if (selectedId) for (const e of graph.edges) if (e.from === selectedId || e.to === selectedId) neighbours.add(e.from === selectedId ? e.to : e.from)

  const nodes: Node<FlowNodeData>[] = []
  used.forEach((c, i) => {
    const list = [...(cols.get(c) ?? [])].sort((a, b) =>
      a.type === 'Lesson' && b.type === 'Lesson' ? (a.year ?? 0) - (b.year ?? 0) : (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0),
    )
    let y = (tallest - heights[i]) / 2
    for (const n of list) {
      nodes.push({
        id: n.id,
        type: 'entity',
        position: { x: xOf.get(c) ?? 0, y },
        data: { node: n, dim: !!selectedId && n.id !== selectedId && !neighbours.has(n.id), selected: n.id === selectedId },
        draggable: false,
      })
      y += ROW[n.type] ?? ROW.default
    }
  })
  const colOf = new Map(graph.nodes.map((n) => [n.id, COLUMN[n.type] ?? 1]))
  const edges: Edge[] = graph.edges.map((e) => {
    // Always draw from the left node to the right one; two nodes in one column connect on their right side.
    const [a, b] = (colOf.get(e.from) ?? 0) <= (colOf.get(e.to) ?? 0) ? [e.from, e.to] : [e.to, e.from]
    const same = colOf.get(a) === colOf.get(b)
    const tone = e.label === 'FAILED_BY' ? 'var(--danger)' : e.label === 'RECURRED' ? 'var(--warn)' : 'var(--rule-strong)'
    const dimmed = !!selectedId && a !== selectedId && b !== selectedId
    return {
      id: `${e.from}|${e.to}|${e.label}`,
      source: a,
      target: b,
      sourceHandle: same ? 'sr' : 'r',
      targetHandle: same ? 'tr' : 'l',
      type: 'labelled',
      data: { label: e.label, show: ['KIND_OF', 'RECURRED', 'SIMILAR TEXT', 'ABOUT'].includes(e.label), extra: e.years ? `${e.years} yrs later` : e.score ? `${e.score}` : '' },
      style: {
        stroke: tone,
        strokeWidth: e.label === 'RECURRED' ? 1.75 : 1.25,
        strokeDasharray: e.label === 'RECURRED' || e.label === 'SIMILAR TEXT' ? '5 4' : undefined,
        opacity: dimmed ? 0.2 : e.label === 'FAILED_BY' ? 0.55 : 0.9,
      },
    }
  })
  return { nodes, edges }
}
