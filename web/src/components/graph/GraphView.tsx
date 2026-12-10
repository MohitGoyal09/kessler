import {
  BaseEdge,
  Controls,
  EdgeLabelRenderer,
  getBezierPath,
  Handle,
  MiniMap,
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
import type { Graph } from '@/lib/api'
import { layoutGraph, WIDTH, type FlowNodeData } from '@/lib/layout'
import { CENTER_NAMES, SEVERE, cn, consequenceLabel, shorten } from '@/lib/utils'

const HANDLE = '!size-1.5 !border-0 !bg-transparent !opacity-0'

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

/** One node per graph entity. Lessons are cards; everything else is a labelled pill. Colour only on failure modes and losses. */
function EntityNode({ data }: NodeProps) {
  const { node, dim, selected, emphasis } = data as FlowNodeData
  const base = cn('relative transition-[opacity,box-shadow,border-color] duration-150', dim && 'opacity-30 hover:opacity-100', selected && 'ring-2 ring-foreground ring-offset-2 ring-offset-background')
  const width = WIDTH[node.type] ?? 160
  if (node.type === 'Lesson') {
    const sev = !!node.consequence && SEVERE.includes(node.consequence)
    return (
      <div className={cn(base, 'cursor-pointer rounded-xl border bg-card px-3 py-2 hover:border-border-strong hover:shadow-lift', emphasis ? 'border-foreground' : 'border-border')} style={{ width }}>
        <Handles />
        <div className="mb-0.5 flex items-center gap-1.5 font-mono text-[10.5px] text-muted-foreground tabular-nums">
          <span className="text-fg-2">LLIS-{node.number}</span>
          <span>{node.center}</span>
          <span>{node.year}</span>
          {sev && <span className="ml-auto rounded bg-risk-soft px-1 font-sans text-[10.5px] font-medium text-risk">{consequenceLabel(node.consequence!)}</span>}
        </div>
        <div className="line-clamp-2 text-[12.5px] leading-snug font-medium text-foreground">{shorten(node.label, 100)}</div>
      </div>
    )
  }
  if (node.type === 'FailureMode')
    return (
      <div className={cn(base, 'flex cursor-pointer items-start gap-1.5 rounded-xl bg-risk-soft px-2.5 py-2 text-[12px] leading-snug font-medium text-risk')} style={{ width }}>
        <Handles />
        <TriangleAlert className="mt-px size-3.5 shrink-0" strokeWidth={2} />
        <span className="line-clamp-2">{node.label}</span>
      </div>
    )
  const Icon = node.type === 'Center' ? Building2 : node.type === 'Mission' ? Orbit : Boxes
  const hub = node.role === 'target' || node.role === 'hub' || node.role === 'plan'
  return (
    <div
      className={cn(base, 'flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px]', hub ? 'border-foreground bg-foreground font-medium text-background' : 'border-border bg-muted text-fg-2 hover:border-border-strong')}
      style={{ width }}
    >
      <Handles />
      <Icon className={cn('size-3.5 shrink-0', hub ? 'text-background' : 'text-muted-foreground')} strokeWidth={1.75} />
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
  const text = d.label === 'KIND_OF' ? 'kind of' : d.label === 'RECURRED' ? `came back${d.extra ? `, ${d.extra}` : ''}` : d.label === 'SIMILAR TEXT' ? 'similar text' : d.label === 'REFERENCES' ? 'cites' : d.label.toLowerCase()
  return (
    <>
      <BaseEdge id={id} path={path} style={style} />
      {d.show && (
        <EdgeLabelRenderer>
          <div
            className={cn('nodrag nopan pointer-events-none absolute rounded-full border border-border bg-card px-1.5 py-px text-[10.5px] whitespace-nowrap', d.label === 'RECURRED' ? 'text-recur' : 'text-muted-foreground')}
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

export interface GraphViewProps {
  graph: Graph
  selectedId?: string | null
  emphasis?: Set<string>
  onSelect?: (id: string) => void
  minimap?: boolean
  interactive?: boolean
}

function Flow({ graph, selectedId, emphasis, onSelect, minimap, interactive = true }: GraphViewProps) {
  const { nodes, edges } = useMemo(() => layoutGraph(graph, selectedId, emphasis), [graph, selectedId, emphasis])
  const { fitView } = useReactFlow()
  const measured = useNodesInitialized()
  // Fit after React Flow has measured the cards, otherwise the tallest column is cut off.
  useEffect(() => {
    if (!measured) return
    const t = requestAnimationFrame(() => fitView({ padding: 0.12, duration: 250, maxZoom: 1.05, minZoom: 0.25 }))
    return () => cancelAnimationFrame(t)
  }, [graph, measured, fitView])
  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodeClick={(_, n) => onSelect?.(n.id)}
      onPaneClick={() => onSelect?.('')}
      nodesConnectable={false}
      zoomOnScroll={interactive}
      preventScrolling={interactive}
      minZoom={0.2}
      maxZoom={1.6}
      proOptions={{ hideAttribution: true }}
      fitView
    >
      <Controls showInteractive={false} position="bottom-right" className="overflow-hidden rounded-lg border border-border bg-card [&_button]:!border-border [&_button]:!bg-card [&_button]:!fill-foreground [&_button:hover]:!bg-accent" />
      {minimap && <MiniMap pannable zoomable position="bottom-left" className="!rounded-lg !border !border-border !bg-card" maskColor="color-mix(in oklab, var(--background) 70%, transparent)" nodeColor="var(--border-strong)" nodeBorderRadius={4} />}
    </ReactFlow>
  )
}

/** The evidence graph (React Flow): left to right, focus → lessons → what failed → where it was learned. */
export function GraphView(props: GraphViewProps) {
  return (
    <div className="relative h-full w-full">
      <ReactFlowProvider>
        <Flow {...props} />
      </ReactFlowProvider>
    </div>
  )
}

/** The node legend, shared by every graph surface. */
export function GraphLegend({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-muted-foreground', className)}>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-3 w-4 rounded-[3px] border border-border-strong bg-card" /> Lesson
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-3 rounded-[3px] bg-risk-soft ring-1 ring-risk/30" /> Failure mode
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Building2 className="size-3.5" /> Centre
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Orbit className="size-3.5" /> Mission
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Boxes className="size-3.5" /> Component
      </span>
    </div>
  )
}
