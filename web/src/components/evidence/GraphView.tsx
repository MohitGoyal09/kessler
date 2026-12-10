import {
  BaseEdge,
  Controls,
  EdgeLabelRenderer,
  getBezierPath,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useNodesInitialized,
  useReactFlow,
  type EdgeProps,
  type NodeProps,
} from '@xyflow/react'
import '@xyflow/react/dist/base.css'
import { Boxes, Building2, Orbit, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import type { Graph } from '../../lib/api'
import { layoutGraph, WIDTH, type FlowNodeData } from '../../lib/layout'
import { CENTER_NAMES, cn, consequenceLabel, consequenceTone, shorten, toneVar } from '../../lib/utils'

const HANDLE = '!size-1.5 !border-0 !bg-rule-strong !opacity-0'

function Handles() {
  return (
    <>
      <Handle id="l" type="target" position={Position.Left} className={HANDLE} />
      <Handle id="tr" type="target" position={Position.Right} className={HANDLE} />
      <Handle id="r" type="source" position={Position.Right} className={HANDLE} />
      <Handle id="sr" type="source" position={Position.Right} className={HANDLE} />
    </>
  )
}

function EntityNode({ data }: NodeProps) {
  const { node, dim, selected } = data as FlowNodeData
  const base = cn('relative transition-[opacity,box-shadow,border-color] duration-150', dim && 'opacity-35 hover:opacity-100', selected && 'ring-2 ring-focus')
  const width = WIDTH[node.type] ?? 160
  if (node.type === 'Plan')
    return (
      <div className={cn(base, 'grid h-10 place-items-center rounded-full bg-ink text-[13px] font-semibold text-paper shadow-lift')} style={{ width }}>
        <Handles />
        Your plan
      </div>
    )
  if (node.type === 'Lesson') {
    const tone = consequenceTone(node.consequence)
    return (
      <div
        className={cn(base, 'cursor-pointer rounded-xl border bg-surface px-3 py-2 shadow-card hover:shadow-lift', node.role === 'target' ? 'border-ink' : 'border-rule hover:border-rule-strong')}
        style={{ width }}
        title="Open the lesson"
      >
        <Handles />
        <div className="mb-0.5 flex items-center gap-1.5 font-mono text-[11px] text-muted tabular-nums">
          <span className="text-ink-2">LLIS-{node.number}</span>
          <span>·</span>
          <span>{node.center}</span>
          <span>{node.year}</span>
          {node.consequence && (
            <span className="ml-auto inline-flex items-center gap-1 font-sans" style={{ color: toneVar[tone] }}>
              <span className="size-1.5 rounded-full" style={{ background: toneVar[tone] }} />
              {consequenceLabel(node.consequence)}
            </span>
          )}
        </div>
        <div className="line-clamp-2 font-serif text-[14px] leading-snug text-ink">{shorten(node.label, 110)}</div>
        {node.recurrence_control === false && node.role === 'earlier' && <div className="mt-1 text-[11px] text-warn">No evidence the fix worked</div>}
      </div>
    )
  }
  if (node.type === 'FailureMode')
    return (
      <div className={cn(base, 'flex items-start gap-1.5 rounded-xl border border-danger/25 bg-danger-soft px-2.5 py-2 text-[12.5px] leading-snug font-medium text-danger')} style={{ width }}>
        <Handles />
        <TriangleAlert className="mt-px size-3.5 shrink-0" strokeWidth={2} />
        <span className="line-clamp-2">{node.label}</span>
      </div>
    )
  const Icon = node.type === 'Center' ? Building2 : node.type === 'Mission' ? Orbit : Boxes
  return (
    <div
      className={cn(base, 'flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px]', node.role === 'plan' || node.role === 'target' || node.role === 'hub' ? 'border-ink/40 bg-surface font-medium text-ink' : 'border-rule bg-paper-2 text-ink-2')}
      style={{ width }}
    >
      <Handles />
      <Icon className="size-3.5 shrink-0 text-muted" strokeWidth={1.75} />
      <span className="truncate">{node.type === 'Center' ? (CENTER_NAMES[node.label] ?? node.label) : node.label}</span>
    </div>
  )
}

function LabelledEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, style, data }: EdgeProps) {
  const same = Math.abs(sourceX - targetX) < 4
  const [path, lx, ly] = same
    ? [`M ${sourceX} ${sourceY} C ${sourceX + 70} ${sourceY}, ${targetX + 70} ${targetY}, ${targetX} ${targetY}`, sourceX + 54, (sourceY + targetY) / 2]
    : getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition })
  const d = data as { label: string; show: boolean; extra: string }
  const text = d.label === 'KIND_OF' ? 'kind of' : d.label === 'RECURRED' ? `came back${d.extra ? `, ${d.extra}` : ''}` : d.label === 'SIMILAR TEXT' ? 'similar text' : d.label.toLowerCase()
  return (
    <>
      <BaseEdge id={id} path={path} style={style} />
      {d.show && (
        <EdgeLabelRenderer>
          <div
            className={cn('nodrag nopan pointer-events-none absolute rounded-full border border-rule bg-surface px-1.5 py-px text-[10.5px] whitespace-nowrap', d.label === 'RECURRED' ? 'text-warn' : 'text-muted')}
            style={{ transform: `translate(-50%, -50%) translate(${lx}px, ${ly}px)` }}
          >
            {text}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}

const nodeTypes = { entity: EntityNode }
const edgeTypes = { labelled: LabelledEdge }

interface GraphViewProps {
  graph: Graph
  selectedId?: string | null
  onSelect?: (id: string) => void
}

function Flow({ graph, selectedId, onSelect }: GraphViewProps) {
  const { nodes, edges } = useMemo(() => layoutGraph(graph, selectedId), [graph, selectedId])
  const { fitView } = useReactFlow()
  const measured = useNodesInitialized()
  // Fit after React Flow has measured the cards, otherwise the tallest column is cut off.
  useEffect(() => {
    if (!measured) return
    const t = requestAnimationFrame(() => fitView({ padding: 0.12, duration: 250, maxZoom: 1.05, minZoom: 0.3 }))
    return () => cancelAnimationFrame(t)
  }, [graph, measured, fitView])
  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodeClick={(_, n) => onSelect?.(n.id)}
      nodesConnectable={false}
      minZoom={0.2}
      maxZoom={1.6}
      proOptions={{ hideAttribution: true }}
      fitView
    >
      <Controls showInteractive={false} position="bottom-right" className="!shadow-card overflow-hidden rounded-lg border border-rule" />
    </ReactFlow>
  )
}

export function GraphView(props: GraphViewProps) {
  return (
    <div className="relative h-full w-full">
      <ReactFlowProvider>
        <Flow {...props} />
      </ReactFlowProvider>
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-x-3.5 gap-y-1 rounded-lg border border-rule bg-surface/90 px-2.5 py-1.5 text-[11.5px] text-muted shadow-card backdrop-blur">
        <span>Plan → what it involves → lessons that share it → what went wrong → where it was learned</span>
      </div>
    </div>
  )
}
