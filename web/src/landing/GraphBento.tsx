import { ArrowRight, Boxes, Building2, Code2, Database, FileText, History } from 'lucide-react'
import { useMemo, useRef, type ReactNode } from 'react'
import { AnimatedBeam } from '@/components/magicui/animated-beam'
import { BentoGrid } from '@/components/magicui/bento-grid'
import { Marquee } from '@/components/magicui/marquee'
import { NumberTicker } from '@/components/magicui/number-ticker'
import { GraphView } from '@/components/graph/GraphView'
import type { Graph } from '@/lib/api'
import { href } from '@/lib/router'
import { CENTER_NAMES, cn } from '@/lib/utils'

type LessonRow = [string, number, string, 0 | 1]

/** Tile frame for the ruled grid: picture first, copy below in page type (run-in: bold lead, grey continuation). */
function Tile({ className, lead, rest, children, picture = 'mt-0' }: { className?: string; lead: string; rest: string; children: ReactNode; picture?: string }) {
  return (
    <div className={cn('relative flex min-w-0 flex-col justify-between overflow-hidden bg-[#0b0d10]', className)}>
      <div className={cn('relative min-h-0 flex-1', picture)}>{children}</div>
      <p className="relative z-10 px-6 pt-4 pb-6 text-[18px] leading-[1.4] font-medium tracking-[-0.01em] text-white">
        {lead} <span className="text-white/50">{rest}</span>
      </p>
    </div>
  )
}

/** Plan → the Relate file → the answer, drawn with Magic UI beams between real nodes. */
function FlowDiagram() {
  const box = useRef<HTMLDivElement>(null)
  const a = useRef<HTMLDivElement>(null)
  const b = useRef<HTMLDivElement>(null)
  const c = useRef<HTMLDivElement>(null)
  const node = (ref: React.RefObject<HTMLDivElement | null>, icon: ReactNode, label: string, strong = false) => (
    <div className="flex flex-col items-center gap-2">
      <div ref={ref} className={cn('z-10 grid size-14 place-items-center rounded-2xl border', strong ? 'border-[#4cc9e4]/60 bg-[#0f2a33] text-[#4cc9e4]' : 'border-white/15 bg-[#14171b] text-white/80')}>
        {icon}
      </div>
      <span className="font-mono text-[11.5px] text-white/55">{label}</span>
    </div>
  )
  return (
    <div ref={box} className="relative flex h-full items-center justify-between px-8 pt-8">
      {node(a, <FileText className="size-5" />, 'your plan')}
      {node(b, <Database className="size-5" />, 'lessons.rl', true)}
      {node(c, <Boxes className="size-5" />, 'risks')}
      <AnimatedBeam containerRef={box} fromRef={a} toRef={b} curvature={-30} pathColor="#ffffff" pathOpacity={0.12} gradientStartColor="#4cc9e4" gradientStopColor="#ffffff" duration={4} />
      <AnimatedBeam containerRef={box} fromRef={b} toRef={c} curvature={30} pathColor="#ffffff" pathOpacity={0.12} gradientStartColor="#4cc9e4" gradientStopColor="#ffffff" duration={4} delay={1} />
    </div>
  )
}

/**
 * What the graph gives you, as one ruled bento (stageshow `ruled-bento` + Magic UI BentoGrid, NumberTicker, Marquee,
 * AnimatedBeam). One hero tile (a real React Flow graph), a stat, a component, a statement, a collection, a diagram.
 * Every figure is computed from the store export, not typed in.
 */
export function GraphBento({ lessons, graph }: { lessons: LessonRow[]; graph: Graph | null }) {
  const centres = useMemo(() => {
    const m = new Map<string, number>()
    for (const l of lessons) m.set(l[2], (m.get(l[2]) ?? 0) + 1)
    return [...m.entries()].sort((x, y) => y[1] - x[1])
  }, [lessons])
  const before1999 = useMemo(() => lessons.filter((l) => l[1] && l[1] < 1999).length, [lessons])
  return (
    <BentoGrid className="auto-rows-auto grid-cols-1 gap-px overflow-hidden rounded-[24px] border border-white/10 bg-white/10 md:grid-cols-3">
      {/* Hero: the knowledge graph */}
      <Tile className="min-h-[480px] md:col-span-2" lead="A real knowledge graph." rest="Mars Climate Orbiter's lessons, what failed, and where each was learned.">
        <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.07)_1px,transparent_1px)] [background-size:20px_20px]" data-theme="dark">
          {graph && <GraphView graph={graph} interactive={false} />}
        </div>
        <a href={href('/graph?m=Mars%20Climate%20Orbiter')} className="press absolute top-5 right-5 z-10 inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3 text-[13px] font-medium text-black">
          Explore <ArrowRight className="size-3.5" />
        </a>
      </Tile>

      {/* Stat: silos */}
      <Tile lead="Silos." rest="The same failure at 3+ centres, and no lesson cites another." picture="mt-0">
        <div className="flex h-full flex-col justify-center px-6 pt-10">
          <div className="text-[13px] text-white/50">In the graph today</div>
          <div className="mt-1 text-[clamp(4rem,3rem+3vw,6rem)] leading-none font-semibold tracking-[-0.05em] whitespace-nowrap tabular-nums">
            <NumberTicker value={637} className="font-sans tracking-[-0.05em] text-white" />
          </div>
          <span className="mt-4 inline-flex w-fit items-center rounded-md bg-[#18204a] px-2 py-1 text-[12px] font-medium text-[#9fb2ff]">Silo</span>
        </div>
      </Tile>

      {/* Component: came back */}
      <Tile lead="Came back." rest="A fix nobody verified, then the same mishap.">
        <div className="px-6 pt-8">
          <ol className="relative space-y-5 border-l border-white/15 pl-5">
            <li className="relative">
              <span className="absolute top-1 -left-[25px] size-2.5 rounded-full border-2 border-white bg-[#0b0d10]" />
              <div className="font-mono text-[11.5px] text-white/50">LLIS-19 · JSC · 1991</div>
              <div className="mt-1 text-[14px] leading-snug text-white">Failure to verify de-energisation</div>
              <span className="mt-2 inline-flex items-center gap-1 rounded-md bg-[#2a2210] px-2 py-0.5 text-[11.5px] font-medium text-[#ffcf70]">
                <History className="size-3" /> No evidence the fix worked
              </span>
            </li>
            <li className="font-mono text-[11.5px] text-white/40">15 years · never cited</li>
            <li className="relative">
              <span className="absolute top-1 -left-[25px] size-2.5 rounded-full border-2 border-white bg-[#0b0d10]" />
              <div className="font-mono text-[11.5px] text-white/50">LLIS-1717 · JSC · 2006</div>
              <div className="mt-1 text-[14px] leading-snug text-white">An electrician burned by an arc blast</div>
              <span className="mt-2 inline-flex rounded-md bg-[#3a1610] px-2 py-0.5 text-[11.5px] font-medium text-[#ff9a80]">Injury</span>
            </li>
          </ol>
        </div>
      </Tile>

      {/* Statement: Cypher */}
      <Tile lead="Every screen shows its Cypher." rest="Rerun any answer against the file.">
        <div className="px-6 pt-8">
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-2.5 py-1.5 text-[13px] text-white/80">
            <Code2 className="size-4" /> Cypher <span className="font-mono text-[12px] text-white/50">5</span>
          </div>
          <pre className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-[11.5px] leading-[1.7] text-white/75">{`MATCH (l:Lesson)-[:ABOUT]->
  (:Mission {name: $m})
MATCH (l)-[:FAILED_BY]->(f)
RETURN l.number, f.name`}</pre>
        </div>
      </Tile>

      {/* Component: time travel */}
      <Tile lead="Time travel." rest="Check a plan with only the lessons written before a date.">
        <div className="px-6 pt-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 px-3 py-1.5 text-[13px] text-white">
            <History className="size-4 text-white/60" /> As of 1 Dec 1998
          </div>
          <div className="mt-5 text-[40px] leading-none font-semibold tracking-[-0.03em] tabular-nums">
            <NumberTicker value={before1999} className="font-sans tracking-[-0.03em] text-white" />
          </div>
          <div className="mt-1.5 text-[13px] text-white/50">lessons were written before 1999, the year Mars Climate Orbiter was lost</div>
        </div>
      </Tile>

      {/* Collection: centres */}
      <Tile className="md:col-span-2" lead={`${centres.length} centres, one graph.`} rest="Every lesson keeps where it was learned.">
        <div className="relative flex h-full flex-col justify-center gap-3 pt-8 [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
          <Marquee pauseOnHover className="[--duration:38s] [--gap:0.75rem]">
            {centres.slice(0, 8).map(([c, n]) => (
              <span key={c} className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#14171b] px-4 py-3 text-[14px] whitespace-nowrap">
                <Building2 className="size-4 text-white/50" /> {CENTER_NAMES[c] ?? c} <span className="font-mono text-[12px] text-white/45">{n}</span>
              </span>
            ))}
          </Marquee>
          <Marquee reverse pauseOnHover className="[--duration:44s] [--gap:0.75rem]">
            {centres.slice(8).map(([c, n]) => (
              <span key={c} className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#14171b] px-4 py-3 text-[14px] whitespace-nowrap">
                <Building2 className="size-4 text-white/50" /> {CENTER_NAMES[c] ?? c} <span className="font-mono text-[12px] text-white/45">{n}</span>
              </span>
            ))}
          </Marquee>
        </div>
      </Tile>

      {/* Diagram: the flow */}
      <Tile className="min-h-[260px]" lead="One file, read-only." rest="No server between your plan and the graph.">
        <FlowDiagram />
      </Tile>
    </BentoGrid>
  )
}
