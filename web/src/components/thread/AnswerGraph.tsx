import { ChevronDown, Waypoints } from 'lucide-react'
import { useMemo, useState } from 'react'
import { GraphLegend, GraphView } from '@/components/graph/GraphView'
import type { Graph } from '@/lib/api'
import { cn } from '@/lib/utils'

/** The relations behind an answer: the cited lessons and what links them (shared failure modes, centres, components).
 *  When the agent touched many lessons, keep the cited ones and their direct neighbours so the picture stays readable. */
export function AnswerGraph({ graph, cited, onOpen }: { graph: Graph; cited: string[]; onOpen: (lesson: string) => void }) {
  const [open, setOpen] = useState(true)
  const ids = useMemo(() => new Set(cited.map((n) => `L${n}`)), [cited])
  const view = useMemo(() => {
    const keep = new Set([...ids].filter((id) => graph.nodes.some((n) => n.id === id)))
    if (keep.size < 2) return graph
    for (const e of graph.edges) {
      if (keep.has(e.from) && !e.to.startsWith('L')) keep.add(e.to)
      if (keep.has(e.to) && !e.from.startsWith('L')) keep.add(e.from)
    }
    // Drop neighbours that touch only one cited lesson: they add nodes but no relation between documents.
    const touches = (id: string) => graph.edges.filter((e) => (e.from === id && ids.has(e.to)) || (e.to === id && ids.has(e.from))).length
    const nodes = graph.nodes.filter((n) => ids.has(n.id) || (keep.has(n.id) && touches(n.id) >= 2))
    const live = new Set(nodes.map((n) => n.id))
    return { nodes, edges: graph.edges.filter((e) => live.has(e.from) && live.has(e.to)) }
  }, [graph, ids])
  const lessons = view.nodes.filter((n) => n.type === 'Lesson').length
  if (lessons < 2) return null
  return (
    <section className="mt-4 overflow-hidden rounded-xl border border-border">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left hover:bg-accent/60">
        <Waypoints className="size-4 text-muted-foreground" />
        <span className="text-[13px] font-medium">How these lessons connect</span>
        <span className="text-[12.5px] text-muted-foreground">
          {lessons} lessons · {view.edges.length} relations
        </span>
        <ChevronDown className={cn('ml-auto size-4 text-muted-foreground transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {open && (
        <>
          <div className="h-[440px] border-t border-border bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:18px_18px]">
            <GraphView graph={view} emphasis={ids} interactive={false} onSelect={(id) => id.startsWith('L') && onOpen(id.slice(1))} />
          </div>
          <div className="flex items-center gap-3 border-t border-border px-3.5 py-2">
            <GraphLegend />
            <span className="ml-auto hidden text-[12px] text-muted-foreground md:inline">Dark border = cited in the answer · click a lesson to open it</span>
          </div>
        </>
      )}
    </section>
  )
}
