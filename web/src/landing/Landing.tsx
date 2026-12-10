import { ArrowRight, ArrowUpRight, Copy, Unlink } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Probe } from '@/components/Probe'
import { Chip } from '@/components/shell'
import { api, type Graph, type StageEvent } from '@/lib/api'
import { href } from '@/lib/router'
import { cn, yearSpan } from '@/lib/utils'
import { RunLive } from '@/pages/RunLive'
import { SiloMap } from '@/pages/Silos'
import { AskStage } from './AskStage'
import { Cascade } from './Cascade'
import { GraphBento } from './GraphBento'
import data from './data.json'
import { LinkGrid } from './LinkGrid'

type LessonRow = [string, number, string, 0 | 1]
const LESSONS = data.lessons as LessonRow[]
const REFS = data.refs as [string, string][]
const SILO = data.silo
const RUN = data.run as { plan: string; events: StageEvent[] }
const REPO = 'https://github.com/MohitGoyal09/kessler'

/** Small uppercase section label with a short rule (the Stoke-style marker), in the section's ink. */
function Label({ children, tone = 'light' }: { children: ReactNode; tone?: 'light' | 'dark' | 'field' }) {
  const ink = tone === 'dark' ? 'text-white/55' : tone === 'field' ? 'text-[#04161b]/70' : 'text-black/55'
  const rule = tone === 'dark' ? 'bg-[#4cc9e4]' : tone === 'field' ? 'bg-[#04161b]' : 'bg-[#0a6f86]'
  return (
    <div className={cn('flex items-center gap-3 font-mono text-[12px] tracking-[0.08em] uppercase', ink)}>
      <span className={cn('h-px w-8', rule)} /> {children}
    </div>
  )
}

/** Replays a real recorded stream of the lunar-rover pre-mortem, stage by stage, on a loop. */
function RunReplay() {
  const [n, setN] = useState(0)
  const [cycle, setCycle] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) return setN(RUN.events.length)
    let timers: number[] = []
    const io = new IntersectionObserver(([e]) => {
      timers.forEach(clearTimeout)
      timers = []
      if (!e.isIntersecting) return
      setN(0)
      const at = [700, 1900, 2900, 4100, 5600]
      at.forEach((ms, i) => timers.push(window.setTimeout(() => setN(i + 1), ms)))
      timers.push(window.setTimeout(() => setCycle((c) => c + 1), 12500))
    })
    if (box.current) io.observe(box.current)
    return () => (timers.forEach(clearTimeout), io.disconnect())
  }, [cycle])
  return (
    <div ref={box} data-theme="dark" className="text-foreground">
      <RunLive bare key={cycle} plan={RUN.plan} asOf={null} events={RUN.events.slice(0, n)} done={n >= RUN.events.length} />
    </div>
  )
}

function CopyLine({ text }: { text: string }) {
  const [ok, setOk] = useState(false)
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard.writeText(text).then(() => (setOk(true), setTimeout(() => setOk(false), 1400)), () => {})}
      className="press group flex w-full items-center gap-3 rounded-xl border border-black/15 bg-white px-4 py-3 text-left font-mono text-[13px] text-black hover:border-black/40"
    >
      <span className="text-black/40">$</span>
      <span className="min-w-0 flex-1 truncate">{text}</span>
      <span className="flex items-center gap-1.5 font-sans text-[12px] text-black/50 group-hover:text-black">
        <Copy className="size-3.5" /> {ok ? 'Copied' : 'Copy'}
      </span>
    </button>
  )
}

const EVAL = [
  { name: 'Gemini alone (no retrieval)', top3: 98, warned: null },
  { name: 'Vector search only', top3: 90, warned: 18 },
  { name: 'Kessler (graph + vector)', top3: 82, warned: 12, ours: true },
  { name: 'Base rate', top3: 58, warned: null },
]

export function Landing() {
  const [scrolled, setScrolled] = useState(false)
  const [graph, setGraph] = useState<Graph | null>(null)
  useEffect(() => {
    api.graph({ mission: 'Mars Climate Orbiter' }).then((d) => setGraph(d.graph), () => {})
  }, [])
  return (
    <main
      className="h-dvh overflow-x-clip overflow-y-auto bg-[#050608] text-white"
      onScroll={(e) => setScrolled((e.currentTarget as HTMLElement).scrollTop > 24)}
    >
      {/* Nav */}
      <header className={cn('sticky top-0 z-30 transition-[background-color,border-color] duration-300', scrolled ? 'border-b border-white/10 bg-[#050608]/85 backdrop-blur' : 'border-b border-transparent')}>
        <nav aria-label="Main" className="mx-auto flex h-16 max-w-[1320px] items-center gap-6 px-5 sm:px-8">
          <a href={href('/')} className="flex items-center gap-2.5 text-[17px] font-semibold tracking-[-0.01em]">
            <span aria-hidden className="grid size-7 place-items-center rounded-md bg-white text-[14px] text-black">
              K
            </span>
            Kessler
          </a>
          <div className="ml-auto hidden items-center gap-6 text-[14px] text-white/65 md:flex">
            <a href="#how" className="hover:text-white">
              How it works
            </a>
            <a href="#silos" className="hover:text-white">
              Silos
            </a>
            <a href="#ask" className="hover:text-white">
              Ask
            </a>
            <a href="#eval" className="hover:text-white">
              Eval
            </a>
            <a href={REPO} className="inline-flex items-center gap-1 hover:text-white">
              GitHub <ArrowUpRight className="size-3.5" />
            </a>
          </div>
          <a href={href('/new')} className="press ml-auto inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-[14px] font-medium text-black hover:bg-white/90 md:ml-0">
            Open the app <ArrowRight className="size-4" />
          </a>
        </nav>
      </header>

      {/* 1 · Hook: the cascade */}
      <section aria-labelledby="hero-h" className="relative -mt-16 min-h-[100svh] overflow-hidden">
        <Cascade lessons={LESSONS} className="absolute inset-0 h-full w-full" />
        <div className="relative mx-auto flex min-h-[100svh] max-w-[1320px] flex-col justify-end px-5 pt-28 pb-16 sm:px-8 sm:pb-24">
          <Label tone="dark">Kessler · a pre-mortem for mission plans</Label>
          <h1 id="hero-h" className="hero-in mt-6 max-w-[14ch] text-[clamp(3rem,1.6rem+6vw,7rem)] leading-[0.95] font-semibold tracking-[-0.045em]">
            NASA learned it. <span className="text-white/45">Then learned it again.</span>
          </h1>
          <p className="mt-7 max-w-[54ch] text-[clamp(1.05rem,0.95rem+0.4vw,1.25rem)] leading-[1.55] text-white/70">
            Kessler checks your mission plan against 2,117 NASA lessons learned, linked in one Relate graph, and shows which failures already happened, where, and whether the fix ever held.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <a href={href('/new')} className="press inline-flex h-12 items-center gap-2 rounded-xl bg-white px-5 text-[15px] font-medium text-black hover:bg-white/90">
              Run a pre-mortem <ArrowRight className="size-4" />
            </a>
            <a href={href('/silos')} className="press inline-flex h-12 items-center gap-2 rounded-xl border border-white/20 px-5 text-[15px] font-medium text-white hover:border-white/50">
              See the 637 silos
            </a>
          </div>
          <p className="mt-12 max-w-[60ch] font-mono text-[12px] leading-relaxed text-white/40">
            Each point is one real lesson, on a ring by year (1972 inside, 2025 outside); red ones recorded a lost mission or an injury. The name: in 1978 NASA's Donald Kessler showed one collision in orbit makes the debris for the next.
          </p>
        </div>
      </section>

      {/* 2 · Tension: 16 of 2,117 */}
      <section aria-labelledby="gap-h" className="bg-[#4cc9e4] text-[#04161b]">
        <div className="mx-auto max-w-[1320px] px-5 py-24 sm:px-8 sm:py-32">
          <Label tone="field">The gap</Label>
          <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end">
            <div>
              <h2 id="gap-h" className="text-[clamp(2.6rem,1.4rem+5vw,6rem)] leading-[0.95] font-semibold tracking-[-0.045em]">
                16 <span className="opacity-55">of 2,117</span>
              </h2>
              <p className="mt-5 max-w-[34ch] text-[20px] leading-[1.45] font-medium">lessons cite another lesson. The rest were written alone, at one centre, for one project.</p>
            </div>
            <div className="grid gap-4 text-[15px] leading-[1.55] sm:grid-cols-2">
              <blockquote className="border-t-2 border-[#04161b] pt-4">
                58% of NASA program and project managers said the lessons systems did not give them the right lessons at the right time.
                <footer className="mt-2 font-mono text-[12px] opacity-70">GAO-02-195, after the Mars Climate Orbiter and Mars Polar Lander losses</footer>
              </blockquote>
              <blockquote className="border-t-2 border-[#04161b] pt-4">
                Project managers do not routinely use the Lessons Learned Information System; 12 of 28 surveyed did not use it at all.
                <footer className="mt-2 font-mono text-[12px] opacity-70">NASA OIG, IG-12-012</footer>
              </blockquote>
            </div>
          </div>
          <div className="mt-16">
            <LinkGrid lessons={LESSONS} refs={REFS} />
            <p className="mt-4 font-mono text-[12px] opacity-70">Every cell is one lesson, oldest first. Darker cells recorded a loss. The arcs are the only 16 links in the whole archive.</p>
          </div>
        </div>
      </section>

      {/* 3 · Show: the live run */}
      <section id="how" aria-labelledby="run-h" className="bg-[#050608]">
        <div className="mx-auto grid max-w-[1320px] gap-12 px-5 py-24 sm:px-8 sm:py-32 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:items-center">
          <div>
            <Label tone="dark">How it works</Label>
            <h2 id="run-h" className="mt-6 text-[clamp(2.2rem,1.4rem+3vw,4rem)] leading-[1] font-semibold tracking-[-0.04em]">
              Paste a plan. <span className="text-white/45">Watch the graph answer.</span>
            </h2>
            <ol className="mt-8 space-y-4 text-[16px] leading-[1.55] text-white/70">
              <li>
                <span className="font-mono text-[13px] text-[#4cc9e4]">01</span> Gemini reads the plan for components, subsystems and missions.
              </li>
              <li>
                <span className="font-mono text-[13px] text-[#4cc9e4]">02</span> Relate matches them to graph nodes, one <span className="font-mono text-[14px] text-white">KIND_OF</span> hop wide.
              </li>
              <li>
                <span className="font-mono text-[13px] text-[#4cc9e4]">03</span> Graph paths and a vector index find every lesson that shares them.
              </li>
              <li>
                <span className="font-mono text-[13px] text-[#4cc9e4]">04</span> Lessons roll up into failure modes, flagged when they are silos or came back.
              </li>
            </ol>
            <p className="mt-6 font-mono text-[12px] text-white/40">A real recorded run of a lunar rover plan, replayed.</p>
          </div>
          <RunReplay />
        </div>
      </section>

      {/* 4 · Show: silos */}
      <section id="silos" aria-labelledby="silo-h" data-theme="light" className="overflow-x-clip bg-[#f4f3ef] text-[#0a0a0a]">
        <div className="mx-auto max-w-[1320px] px-5 py-24 sm:px-8 sm:py-32">
          <Label>Silos</Label>
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <h2 id="silo-h" className="text-[clamp(2.2rem,1.4rem+3vw,4rem)] leading-[1] font-semibold tracking-[-0.04em]">
              Learned at {SILO.n_centers} centres. <span className="text-black/40">Never linked.</span>
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-[14px] text-black/60">
              <Chip tone="silo" icon={Unlink}>
                Silo
              </Chip>
              <span>
                “{SILO.component}” · {SILO.failure_mode} · {SILO.n_lessons} lessons, {yearSpan(SILO.first, SILO.last)}
              </span>
            </div>
          </div>
          <p className="mt-5 max-w-[62ch] text-[17px] leading-[1.55] text-black/65">
            The same component failing the same way at three or more NASA centres, with no lesson citing another. The graph holds 637 of them. Hover a dot to read the lesson.
          </p>
          <div className="mt-10 overflow-x-auto rounded-[20px] bg-white p-2 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.35)]">
            <SiloMap lessons={SILO.lessons} />
          </div>
        </div>
      </section>

      {/* 5 · Show: the agent, staged */}
      <section id="ask" aria-labelledby="ask-h" className="overflow-x-clip bg-[#050608]">
        <div className="mx-auto grid max-w-[1320px] gap-12 px-5 py-24 sm:px-8 sm:py-32 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:items-center [&>*]:min-w-0">
          <div>
            <Label tone="dark">Ask</Label>
            <h2 id="ask-h" className="mt-6 text-[clamp(2.2rem,1.4rem+3vw,4rem)] leading-[1] font-semibold tracking-[-0.04em]">
              Ask the record. <span className="text-white/45">Every answer cites it.</span>
            </h2>
            <p className="mt-6 max-w-[44ch] text-[16px] leading-[1.6] text-white/65">
              A Gemini agent with nine read-only graph tools: silos, recurrences, component and mission profiles, paths between lessons, and checked Cypher. It answers only from the graph, names every lesson it used, and draws how they connect.
            </p>
            <a href={href('/ask')} className="mt-7 inline-flex items-center gap-1.5 text-[14px] font-medium text-[#4cc9e4] hover:underline">
              Ask a question <ArrowRight className="size-4" />
            </a>
          </div>
          <div className="-mr-5 sm:-mr-8 lg:mr-0">
            <AskStage />
          </div>
        </div>
      </section>

      {/* 6 · What the graph gives you: the bento */}
      <section aria-labelledby="bento-h" className="overflow-x-clip border-t border-white/10 bg-[#050608]">
        <div className="mx-auto max-w-[1320px] px-5 py-24 sm:px-8 sm:py-32">
          <Label tone="dark">The graph</Label>
          <h2 id="bento-h" className="mt-6 max-w-[20ch] text-[clamp(2.2rem,1.4rem+3vw,4rem)] leading-[1] font-semibold tracking-[-0.04em]">
            What a search can't see. <span className="text-white/45">What a graph can.</span>
          </h2>
          <div className="mt-12">
            <GraphBento lessons={LESSONS} graph={graph} />
          </div>
        </div>
      </section>

      {/* 7 · Reassure: one file */}
      <section aria-labelledby="file-h" data-theme="light" className="bg-[#f4f3ef] text-[#0a0a0a]">
        <div className="mx-auto max-w-[1320px] px-5 py-24 sm:px-8 sm:py-32">
          <Label>How it uses Relate</Label>
          <div className="mt-6 grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div>
              <h2 id="file-h" className="text-[clamp(2.2rem,1.4rem+3vw,4rem)] leading-[1] font-semibold tracking-[-0.04em]">
                One file. <span className="text-black/40">No server.</span>
              </h2>
              <p className="mt-6 max-w-[46ch] text-[17px] leading-[1.55] text-black/65">
                The whole graph is <span className="font-mono text-[15px] text-black">data/lessons.rl</span>, an embedded Relate store committed to the repo and opened read-only. It runs offline next to export-controlled plans; with no API key, nothing leaves the machine. Every screen shows the exact Cypher it ran.
              </p>
              <div className="mt-8 space-y-2.5">
                <CopyLine text="pip install -r requirements.txt && uvicorn app.server:app" />
                <CopyLine text="claude mcp add --transport http kessler http://localhost:8000/mcp/" />
              </div>
            </div>
            <div className="grid min-w-0 grid-cols-2 border-t border-l border-black/15 sm:grid-cols-3 [&>*]:min-w-0">
              {[
                ['2,117', 'lessons, 1972–2025'],
                ['15', 'NASA centres'],
                ['2,485', 'components, KIND_OF linked'],
                ['26', 'failure modes'],
                ['414', 'missions'],
                ['28,229', 'relationships'],
              ].map(([v, l]) => (
                <div key={l} className="border-r border-b border-black/15 p-5 sm:p-6">
                  <div className="text-[clamp(1.8rem,1.2rem+1.6vw,2.6rem)] font-semibold tracking-[-0.03em] tabular-nums">{v}</div>
                  <div className="mt-1 text-[13.5px] text-black/55">{l}</div>
                </div>
              ))}
              <pre className="col-span-2 overflow-x-auto border-r border-b border-black/15 bg-white p-5 font-mono text-[12.5px] leading-[1.6] text-black/80 sm:col-span-3 sm:p-6">{`MATCH (l:Lesson)-[:INVOLVES]->(:Component)-[:KIND_OF*0..1]->(c:Component)
MATCH (l)-[:FAILED_BY]->(f:FailureMode)
WITH c, f, collect(DISTINCT l.center) AS centers, collect(l.number) AS ns
WHERE size(centers) >= 3
OPTIONAL MATCH (a:Lesson)-[x:REFERENCES]->(b:Lesson)
  WHERE a.number IN ns AND b.number IN ns
WITH c, f, centers, count(x) AS links WHERE links = 0
RETURN c.name, f.name, centers          // 637 silos`}</pre>
            </div>
          </div>
        </div>
      </section>

      {/* 6 · Prove: the honest eval */}
      <section id="eval" aria-labelledby="eval-h" className="bg-[#050608]">
        <div className="mx-auto grid max-w-[1320px] gap-12 px-5 py-24 sm:px-8 sm:py-32 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div>
            <Label tone="dark">Measured, not claimed</Label>
            <h2 id="eval-h" className="mt-6 text-[clamp(2rem,1.3rem+2.6vw,3.4rem)] leading-[1.02] font-semibold tracking-[-0.04em]">
              Would it have warned them?
            </h2>
            <p className="mt-6 text-[16px] leading-[1.6] text-white/65">
              40 held-out real mishaps since 2003. Each system saw a plan written as if before the event, and only lessons dated before it. A language model names the failure mode best from the text alone; what the graph adds is who already learned it, whether anyone linked it, and whether the fix held. We report the numbers as measured.
            </p>
            <a href={`${REPO}/blob/main/eval/RESULTS.md`} className="mt-6 inline-flex items-center gap-1 text-[14px] font-medium text-[#4cc9e4] hover:underline">
              Method and every judgment <ArrowUpRight className="size-3.5" />
            </a>
          </div>
          <div className="space-y-5 self-end">
            <div className="grid grid-cols-[1fr_auto] text-[12px] text-white/45">
              <span>Right failure mode in the top 3</span>
              <span>Earlier lesson would have warned</span>
            </div>
            {EVAL.map((e) => (
              <div key={e.name}>
                <div className="flex items-baseline justify-between gap-4 text-[15px]">
                  <span className={cn(e.ours ? 'font-semibold text-white' : 'text-white/70')}>{e.name}</span>
                  <span className="font-mono text-[13px] text-white/55 tabular-nums">{e.warned === null ? 'n/a' : `${e.warned}%`}</span>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/10">
                    <div className={cn('bar-in h-full rounded-full', e.ours ? 'bg-[#4cc9e4]' : 'bg-white/45')} style={{ width: `${e.top3}%` }} />
                  </div>
                  <span className="w-12 text-right font-mono text-[14px] tabular-nums">{e.top3}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8 · Close */}
      <footer data-theme="dark" className="relative overflow-hidden bg-[#050608] pt-24 text-white">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-10 px-5 sm:px-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="max-w-[18ch] text-[clamp(2rem,1.3rem+2.6vw,3.4rem)] leading-[1.02] font-semibold tracking-[-0.04em]">
              Read the record <span className="text-white/45">before you add to it.</span>
            </h2>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href={href('/new')} className="press inline-flex h-12 items-center gap-2 rounded-xl bg-white px-5 text-[15px] font-medium text-black hover:bg-white/90">
                Run a pre-mortem <ArrowRight className="size-4" />
              </a>
              <a href={REPO} className="press inline-flex h-12 items-center gap-2 rounded-xl border border-white/20 px-5 text-[15px] font-medium hover:border-white/50">
                Source on GitHub <ArrowUpRight className="size-4" />
              </a>
            </div>
          </div>
          <Probe size={120} className="hidden text-white lg:block" />
        </div>
        <div aria-hidden className="mt-16 overflow-hidden px-3 leading-[0.78] font-semibold tracking-[-0.06em] text-white/[0.07] select-none" style={{ fontSize: 'clamp(5rem, 22vw, 22rem)' }}>
          KESSLER
        </div>
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-6 text-[12.5px] text-white/45 sm:px-8">
          <span>Data: NASA Lessons Learned Information System (llis.nasa.gov), a US Government work. Not affiliated with or endorsed by NASA.</span>
          <span>Built on Relate by Neo4j</span>
        </div>
      </footer>
    </main>
  )
}
