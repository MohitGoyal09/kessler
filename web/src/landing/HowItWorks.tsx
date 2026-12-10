import { NumberTicker } from '@/components/magicui/number-ticker'
import { useEffect, useRef, useState } from 'react'
import type { StageEvent } from '@/lib/api'
import { cn } from '@/lib/utils'
import { RunLive } from '@/pages/RunLive'
import { Reveal } from './Reveal'

type Run = { plan: string; events: StageEvent[] }
type Risk = { silo: boolean; recurrence: boolean }

// When each recorded stage lands (ms), and how many stages close each step.
const AT = [700, 1900, 2900, 4100, 5600]
const LOOP_MS = 12500

function stage(run: Run, name: string): Record<string, unknown> {
  return (run.events.find((e) => (e as { stage?: string }).stage === name) ?? {}) as Record<string, unknown>
}

/** A real recorded run replays on the right; its results count up on the left as each stage lands. */
export function HowItWorks({ run }: { run: Run }) {
  const [n, setN] = useState(0)
  const [cycle, setCycle] = useState(0)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setN(run.events.length)
    let timers: number[] = []
    const io = new IntersectionObserver(([e]) => {
      timers.forEach(clearTimeout)
      timers = []
      if (!e.isIntersecting) return
      setN(0)
      AT.forEach((ms, i) => timers.push(window.setTimeout(() => setN(i + 1), ms)))
      timers.push(window.setTimeout(() => setCycle((c) => c + 1), LOOP_MS))
    })
    if (box.current) io.observe(box.current)
    return () => (timers.forEach(clearTimeout), io.disconnect())
  }, [cycle, run.events.length])

  const parts = (stage(run, 'profile').components as string[] | undefined)?.length ?? 0
  const lessons = (stage(run, 'lessons').matched as number | undefined) ?? 0
  const risks = (stage(run, 'risks').risks as Risk[] | undefined) ?? []
  // [value, label, stages needed, tone]
  const stats: [number, string, number, string][] = [
    [parts, 'parts named', 1, 'text-white'],
    [lessons, 'lessons matched', 4, 'text-white'],
    [risks.filter((r) => r.silo).length, 'silos', 5, 'text-[#9fb2ff]'],
    [risks.filter((r) => r.recurrence).length, 'came back', 5, 'text-[#ffcf70]'],
  ]

  return (
    <section id="how" aria-labelledby="run-h" className="bg-[#050608]">
      <div ref={box} className="mx-auto grid max-w-[1320px] gap-12 px-5 py-24 sm:px-8 sm:py-32 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:items-center [&>*]:min-w-0">
        <div>
          <Reveal>
            <h2 id="run-h" className="text-[clamp(2.2rem,1.4rem+3vw,4rem)] leading-[1] font-semibold tracking-[-0.04em]">
              Paste a plan. <span className="text-white/45">Watch the graph answer.</span>
            </h2>
          </Reveal>
          <dl className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10">
            {stats.map(([v, label, need, tone]) => {
              const on = n >= need
              return (
                <div key={label} className="bg-[#0b0d10] px-5 py-5">
                  <dd className={cn('text-[clamp(2rem,1.5rem+1.4vw,2.75rem)] leading-none font-semibold tracking-[-0.04em] tabular-nums transition-opacity duration-300', on ? 'opacity-100' : 'opacity-25')}>
                    {on ? <NumberTicker key={cycle} value={v} className={cn('font-sans', tone)} /> : <span className={tone}>0</span>}
                  </dd>
                  <dt className="mt-2 text-[14px] text-white/50">{label}</dt>
                </div>
              )
            })}
          </dl>
        </div>
        <div data-theme="dark" className="text-foreground">
          <RunLive bare key={cycle} plan={run.plan} asOf={null} events={run.events.slice(0, n)} done={n >= run.events.length} />
        </div>
      </div>
    </section>
  )
}
