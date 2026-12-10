import { ArrowUpRight, Boxes, Building2, Orbit, TriangleAlert, Waypoints, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { GraphLegend, GraphView } from '@/components/graph/GraphView'
import { Chip, type Section } from '@/components/shell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { api, type GraphNode, type Neighbourhood } from '@/lib/api'
import { go, href } from '@/lib/router'
import { SEVERE, cn, consequenceLabel } from '@/lib/utils'
import { ErrorBox, Filter, Frame, centre, errText } from './common'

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
  useEffect(() => setTab(kind), [kind])
  const load = () => {
    setData(null)
    setError(null)
    setSel('')
    api.graph(kind === 'mission' ? { mission: focus } : { component: focus }).then((d) => ((d as { error?: string }).error ? setError((d as { error?: string }).error!) : setData(d)), (e) => setError(errText(e)))
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [kind, focus])
  const node = useMemo(() => data?.graph.nodes.find((n) => n.id === sel), [data, sel])
  const submit = (v: string) => v && go('/graph', tab === 'mission' ? { m: v } : { c: v })
  return (
    <Frame section={section} onSearch={onSearch} crumbs={[{ label: 'Graph' }, { label: focus }]} queries={data?.queries ?? []}>
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        <aside className="shrink-0 border-b border-border lg:w-[360px] lg:overflow-y-auto lg:border-r lg:border-b-0">
            <section aria-label="Graph focus" className="p-5">
              <h1 className="text-[16px] font-semibold">Knowledge graph</h1>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted-foreground">Everything the Relate store knows around one component or mission. Click a node for details.</p>
              <div role="tablist" aria-label="Focus type" className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                {(['component', 'mission'] as Kind[]).map((k) => (
                  <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)} className={cn('press h-7 rounded-md text-[12.5px] font-medium capitalize', tab === k ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                    {k}
                  </button>
                ))}
              </div>
              <div className="mt-2.5">
                <Filter key={tab} value="" placeholder={tab === 'mission' ? 'A mission or programme' : 'A component: battery, valve…'} onSubmit={submit} />
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {PRESETS[tab].map((p) => (
                  <button key={p} type="button" onClick={() => submit(p)} className={cn('press h-7 rounded-full border px-2.5 text-[12px]', p.toLowerCase() === focus.toLowerCase() ? 'border-foreground bg-foreground text-background' : 'border-border text-fg-2 hover:border-border-strong hover:text-foreground')}>
                    {p}
                  </button>
                ))}
              </div>
              {data && (
                <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-3 text-center">
                  {[
                    ['Lessons', data.lessons],
                    ['Centres', data.centres],
                    ['Cross-refs', data.links],
                  ].map(([l, v]) => (
                    <div key={l}>
                      <dd className="text-[17px] font-semibold tabular-nums">{v}</dd>
                      <dt className="text-[11.5px] text-muted-foreground">{l}</dt>
                    </div>
                  ))}
                </dl>
              )}
              {error && <ErrorBox message={error} retry={load} />}
              <GraphLegend className="mt-3 border-t border-border pt-3" />
            </section>
        </aside>
        <div className="relative min-h-[520px] flex-1 bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:20px_20px]">
          {data && <GraphView graph={data.graph} selectedId={sel || null} onSelect={setSel} minimap />}
          {!data && !error && (
            <div className="absolute inset-0 grid place-items-center">
              <div className="flex items-center gap-3 text-[13.5px] text-muted-foreground">
                <Skeleton className="size-4 rounded-full" /> Drawing the graph around “{focus}”…
              </div>
            </div>
          )}
          {node && data && (
            <div className="absolute top-4 right-4 z-10 max-w-[calc(100%-2rem)]">
              <NodeCard node={node} data={data} onClose={() => setSel('')} />
            </div>
          )}
        </div>
      </main>
    </Frame>
  )
}
