import type { Edge, Node } from '@xyflow/react'
import type { Graph, GraphNode } from './api'

// Left to right: what the plan involves -> the lessons that share it -> what went wrong -> where it was learned.
const COLUMN: Record<string, number> = { Plan: 0, Mission: 1, Component: 1, Subsystem: 1, Lesson: 2, FailureMode: 3, Center: 4, Directorate: 4 }
export const WIDTH: Record<string, number> = { Plan: 120, Mission: 168, Component: 168, Subsystem: 168, Lesson: 236, FailureMode: 196, Center: 132, Directorate: 160 }
const COL_GAP = 84
const ROW: Record<string, number> = { Lesson: 96, FailureMode: 72, default: 52 }

/** One look per relation, shared by the canvas and the legend so they always match. */
export const EDGE_STYLE: Record<string, { label: string; stroke: string; width: number; dash?: string }> = {
  INVOLVES: { label: 'involves component', stroke: 'var(--border-strong)', width: 1.25 },
  FAILED_BY: { label: 'failed by', stroke: 'var(--risk)', width: 1.25 },
  FROM: { label: 'learned at centre', stroke: 'var(--border-strong)', width: 1.25, dash: '2 3' },
  ABOUT: { label: 'about mission', stroke: 'var(--muted-foreground)', width: 1, dash: '1 3' },
  REFERENCES: { label: 'cites another lesson', stroke: 'var(--foreground)', width: 1.75 },
  RECURRED: { label: 'came back', stroke: 'var(--recur)', width: 1.75, dash: '5 4' },
}
EDGE_STYLE.FAILS_BY = EDGE_STYLE.FAILED_BY

export interface FlowNodeData extends Record<string, unknown> {
  node: GraphNode
  dim: boolean
  selected: boolean
  emphasis: boolean
}

export function layoutGraph(graph: Graph, selectedId?: string | null, emphasis?: Set<string>): { nodes: Node<FlowNodeData>[]; edges: Edge[] } {
  const degree = new Map<string, number>()
  for (const e of graph.edges) for (const id of [e.from, e.to]) degree.set(id, (degree.get(id) ?? 0) + 1)
  const cols = new Map<number, GraphNode[]>()
  for (const n of graph.nodes) {
    const c = COLUMN[n.type] ?? 1
    cols.set(c, [...(cols.get(c) ?? []), n])
  }
  const used = [...cols.keys()].sort((a, b) => a - b)
  const neighbours = new Set<string>()
  if (selectedId) for (const e of graph.edges) if (e.from === selectedId || e.to === selectedId) neighbours.add(e.from === selectedId ? e.to : e.from)
  // A long column (24 lessons) is wrapped into side-by-side sub-columns so the graph stays wide enough to read when fitted.
  const MAX_ROWS = 8
  const lanes = used.map((c) => {
    const list = [...(cols.get(c) ?? [])].sort((a, b) =>
      a.type === 'Lesson' && b.type === 'Lesson' ? (a.year ?? 0) - (b.year ?? 0) : (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0),
    )
    const k = Math.ceil(list.length / MAX_ROWS)
    return Array.from({ length: k }, (_, i) => list.slice(i * Math.ceil(list.length / k), (i + 1) * Math.ceil(list.length / k)))
  })
  const heights = lanes.flat().map((lane) => lane.reduce((h, n) => h + (ROW[n.type] ?? ROW.default), 0))
  const tallest = Math.max(...heights, 0)
  const nodes: Node<FlowNodeData>[] = []
  let x = 0
  for (const group of lanes) {
    for (const lane of group) {
      let y = (tallest - lane.reduce((h, n) => h + (ROW[n.type] ?? ROW.default), 0)) / 2
      for (const n of lane) {
        nodes.push({
          id: n.id,
          type: 'entity',
          position: { x, y },
          data: { node: n, dim: !!selectedId && n.id !== selectedId && !neighbours.has(n.id), selected: n.id === selectedId, emphasis: !!emphasis?.has(n.id) },
          draggable: false,
        })
        y += ROW[n.type] ?? ROW.default
      }
      x += Math.max(...lane.map((n) => WIDTH[n.type] ?? 160)) + (group.length > 1 ? 24 : 0)
    }
    x += COL_GAP - (group.length > 1 ? 24 : 0)
  }
  const colOf = new Map(graph.nodes.map((n) => [n.id, COLUMN[n.type] ?? 1]))
  const edges: Edge[] = graph.edges.map((e) => {
    // Always draw from the left node to the right one; two nodes in one column connect on their right side.
    const [a, b] = (colOf.get(e.from) ?? 0) <= (colOf.get(e.to) ?? 0) ? [e.from, e.to] : [e.to, e.from]
    const same = colOf.get(a) === colOf.get(b)
    const look = EDGE_STYLE[e.label] ?? { stroke: 'var(--border-strong)', width: 1.25, dash: e.label === 'SIMILAR TEXT' ? '5 4' : undefined }
    const dimmed = !!selectedId && a !== selectedId && b !== selectedId
    return {
      id: `${e.from}|${e.to}|${e.label}`,
      source: a,
      target: b,
      sourceHandle: same ? 'sr' : 'r',
      targetHandle: same ? 'tr' : 'l',
      type: 'labelled',
      data: { label: e.label, show: ['KIND_OF', 'RECURRED', 'SIMILAR TEXT', 'REFERENCES'].includes(e.label), extra: e.years ? `${e.years} yrs later` : e.score ? `${e.score}` : '' },
      style: {
        stroke: look.stroke,
        strokeWidth: look.width,
        strokeDasharray: look.dash,
        opacity: dimmed ? 0.15 : e.label === 'FAILED_BY' || e.label === 'FAILS_BY' ? 0.4 : 0.85,
      },
    }
  })
  return { nodes, edges }
}
