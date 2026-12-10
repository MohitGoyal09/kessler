import { ArrowUpRight, Boxes, Building2, Orbit, Search, TriangleAlert, Waypoints, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { GraphKeyBar } from '@/components/graph/GraphKey'
import { GraphView } from '@/components/graph/GraphView'
import { Chip, type Section } from '@/components/shell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { api, type GraphNode, type Neighbourhood } from '@/lib/api'
import { go, href } from '@/lib/router'
import { SEVERE, cn, consequenceLabel } from '@/lib/utils'
import { ErrorBox, Frame, centre, errText } from './common'

type Kind = 'component' | 'mission'
const PRESETS: Record<Kind, string[]> = {
  component: ['battery', 'valve', 'connector', 'flight software', 'o-ring', 'parachute'],
  mission: ['Mars Climate Orbiter', 'Space Shuttle', 'Hubble Space Telescope', 'Genesis', 'International Space Station'],
}
const ICON = { Center: Building2, Mission: Orbit, Component: Boxes, FailureMode: TriangleAlert } as const

/** Details for the selected node, with the next step that makes sense for its type. */
function NodeCard({ node, data, onClose }: { node: GraphNode; data: Neighbourhood; onClose: () => void }) {
  const links = data.graph.edges.filter((e) => e.from === node.id || e.to === node.id)
  const other = links.map((e) => data.graph.nodes.find((n) => n.id === (e.from === node.id ? e.to : e.from))).filter(Boolean) as GraphNode[]
  const Icon = node.type === 'Lesson' ? null : ICON[node.type as keyof typeof ICON]
  const sev = !!node.consequence && SEVERE.includes(node.consequence)
  return (
    <div className="rise w-[340px] rounded-2xl border border-border bg-card p-4 shadow-lift">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
            {Icon && <Icon className="size-3.5" />}
            {node.type === 'Lesson' ? `LLIS-${node.number} · ${centre(node.center ?? '')} · ${node.year}` : node.type === 'FailureMode' ? 'Failure mode' : node.type === 'Center' ? 'Centre' : node.type}
          </div>
          <div className="mt-1 text-[15px] leading-snug font-semibold">{node.type === 'Center' ? centre(node.label) : node.label}</div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="press -mt-1 -mr-1 grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
          <X className="size-4" />
        </button>
      </div>
      {sev && (
        <div className="mt-2">
          <Chip tone="loss">{consequenceLabel(node.consequence!)}</Chip>
        </div>
      )}
      <div className="mt-3 text-[12.5px] text-muted-foreground">
        Connected to {other.length} node{other.length === 1 ? '' : 's'} in this view
      </div>
      <ul className="mt-1.5 max-h-[180px] space-y-0.5 overflow-y-auto">
        {other.slice(0, 12).map((n) => (
          <li key={n.id} className="truncate text-[13px] text-fg-2">
            <span className="font-mono text-[11.5px] text-muted-foreground">{n.type === 'FailureMode' ? 'failed by' : n.type === 'Center' ? 'from' : n.type === 'Lesson' ? `LLIS-${n.number}` : n.type.toLowerCase()}</span> {n.type === 'Lesson' ? n.label : n.type === 'Center' ? centre(n.label) : n.label}
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        {node.type === 'Lesson' && (
          <Button size="sm" className="h-9 gap-1.5" onClick={() => go(`/lessons/${node.number}`)}>
            Open lesson <ArrowUpRight className="size-3.5" />
          </Button>
        )}
        {(node.type === 'Component' || node.type === 'Mission') && node.role !== 'target' && (
          <Button size="sm" className="h-9 gap-1.5" onClick={() => go('/graph', node.type === 'Mission' ? { m: node.label } : { c: node.label })}>
            <Waypoints className="size-3.5" /> Explore its graph
          </Button>
        )}
        {(node.type === 'FailureMode' || node.type === 'Center') && (
          <Button variant="outline" size="sm" className="h-9" asChild>
            <a href={href('/lessons', { q: node.type === 'Center' ? centre(node.label) : node.label })}>Find its lessons</a>
          </Button>
        )}
      </div>
    </div>
  )
}

export function GraphPage({ section, onSearch, component, mission }: { section: Section; onSearch: () => void; component: string; mission: string }) {
  const kind: Kind = mission ? 'mission' : 'component'
  const focus = mission || component || 'battery'
  const [data, setData] = useState<Neighbourhood | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sel, setSel] = useState<string>('')
  const [tab, setTab] = useState<Kind>(kind)
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  useEffect(() => {
    setTab(kind)
  }, [kind])
  const load = () => {
    setData(null)
    setError(null)
    setSel('')
    api.graph(kind === 'mission' ? { mission: focus } : { component: focus }).then((d) => ((d as { error?: string }).error ? setError((d as { error?: string }).error!) : setData(d)), (e) => setError(errText(e)))
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [kind, focus])
  const view = useMemo(() => {
    if (!data) return null
    // Hidden types drop out of the picture; the focus node always stays.
    const nodes = data.graph.nodes.filter((n) => n.role === 'target' || !hidden.has(n.type))
    const ids = new Set(nodes.map((n) => n.id))
    return { nodes, edges: data.graph.edges.filter((e) => ids.has(e.from) && ids.has(e.to)) }
  }, [data, hidden])
  const node = useMemo(() => data?.graph.nodes.find((n) => n.id === sel), [data, sel])
  const submit = (v: string) => v && go('/graph', tab === 'mission' ? { m: v } : { c: v })
  const toggle = (t: string) =>
    setHidden((h) => {
      const next = new Set(h)
      if (next.has(t)) next.delete(t)
      else next.add(t)
      return next
    })
  return (
    <Frame section={section} onSearch={onSearch} crumbs={[{ label: 'Knowledge graph', to: '/graph' }, { label: focus }]} queries={data?.queries ?? []}>
      <main className="relative min-h-0 flex-1 bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:20px_20px]">
        {view && <GraphView graph={view} selectedId={sel || null} onSelect={setSel} />}
        {!data && !error && (
          <div className="absolute inset-0 grid place-items-center">
            <div className="flex items-center gap-3 text-[13.5px] text-muted-foreground">
              <Skeleton className="size-4 rounded-full" /> Drawing the graph around “{focus}”…
            </div>
          </div>
        )}
        {error && (
          <div className="absolute inset-x-0 top-20 mx-auto max-w-[520px]">
            <ErrorBox message={error} retry={load} />
          </div>
        )}
        {/* One-row toolbar: what to centre the graph on. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-center gap-2 p-3">
          <div className="pointer-events-auto flex h-11 items-center gap-1 rounded-xl border border-border bg-card/95 p-1 shadow-lift backdrop-blur">
            <div role="tablist" aria-label="Focus type" className="flex gap-0.5 rounded-lg bg-muted p-0.5">
              {(['component', 'mission'] as Kind[]).map((k) => (
                <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)} className={cn('press h-7 rounded-md px-2.5 text-[12.5px] font-medium capitalize', tab === k ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                  {k}
                </button>
              ))}
            </div>
            <form
              role="search"
              className="flex h-9 w-[220px] items-center gap-2 px-2"
              onSubmit={(e) => {
                e.preventDefault()
                submit(String(new FormData(e.currentTarget).get('focus') ?? '').trim())
              }}
            >
              <Search className="size-4 shrink-0 text-muted-foreground" />
              <label htmlFor="graph-focus" className="sr-only">
                Centre the graph on a {tab}
              </label>
              <input key={tab} id="graph-focus" name="focus" placeholder={tab === 'mission' ? 'Any mission…' : 'Any component…'} className="h-full min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-muted-foreground" />
            </form>
            <div className="hidden h-6 w-px bg-border md:block" />
            <div className="hidden items-center gap-1 pr-1 md:flex">
              {PRESETS[tab].slice(0, 5).map((p) => (
                <button key={p} type="button" onClick={() => submit(p)} className={cn('press h-7 rounded-md px-2 text-[12.5px] whitespace-nowrap', p.toLowerCase() === focus.toLowerCase() ? 'bg-foreground text-background' : 'text-fg-2 hover:bg-accent hover:text-foreground')}>
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>
        {data && view && (
          <div className="pointer-events-auto absolute bottom-3 left-3">
            <GraphKeyBar graph={data.graph} hidden={hidden} onToggle={toggle} summary={`${data.links} cross-ref${data.links === 1 ? '' : 's'} between lessons`} />
          </div>
        )}
        {node && data && (
          <div className="absolute top-16 right-3 z-10 max-w-[calc(100%-1.5rem)]">
            <NodeCard node={node} data={data} onClose={() => setSel('')} />
          </div>
        )}
      </main>
    </Frame>
  )
}
