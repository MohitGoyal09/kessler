import { ArrowUp, Check, History, Link2Off } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Chip } from '@/components/shell'
import { cn } from '@/lib/utils'

type Risk = { failure_mode: string; n_lessons: number; centres: number; silo: boolean; recurrence: boolean }

// Beats of one loop (ms): type the plan, press Run, tick the stages, land the risks, hold, restart.
const TYPE_MS = 2200
const PRESS = 2500
const STAGES = [2900, 3400, 3900]
const RISKS_AT = 4400
const LOOP = 11000
const FOCUS = 3 // the wiring fault: 16 lessons, 4 centres, silo and came back
const EASE = [0.22, 1, 0.36, 1] as const

/** The hero's proof: a real recorded run, replayed in a small Kessler window. */
export function HeroDemo({ plan, parts, lessons, risks }: { plan: string; parts: number; lessons: number; risks: Risk[] }) {
  const [t, setT] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setT(LOOP - 1)
    const start = performance.now()
    const id = window.setInterval(() => setT((performance.now() - start) % LOOP), 40)
    return () => window.clearInterval(id)
  }, [])

  const draft = plan.slice(0, 150)
  const typed = draft.slice(0, Math.round((Math.min(t, TYPE_MS) / TYPE_MS) * draft.length))
  const sent = t >= PRESS
  const stages: [string, string][] = [
    [`${parts} parts named`, 'Gemini'],
    [`${parts} graph nodes`, 'Relate'],
    [`${lessons} lessons`, 'graph + vector'],
  ]
  const shown = risks.slice(0, 4)

  return (
    <div data-theme="dark" className="relative w-full text-foreground">
      <div className="overflow-hidden rounded-[22px] border border-white/12 bg-[#0b0d10]/90 shadow-[0_40px_120px_rgba(0,0,0,0.6)] backdrop-blur-md">
        <div className="flex items-center gap-2 border-b border-white/8 px-4 py-3">
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="ml-3 text-[12.5px] text-white/50">Kessler · New pre-mortem</span>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          {/* Composer */}
          <div className={cn('rounded-xl border bg-[#14171b] p-3.5 transition-colors duration-300', sent ? 'border-white/8' : 'border-white/20')}>
            <p className="line-clamp-3 min-h-[3.9em] text-[13.5px] leading-[1.45] text-white/85">
              {sent ? draft : typed}
              {!sent && <span className="ml-px inline-block h-[1.05em] w-[2px] translate-y-[2px] animate-pulse bg-[#4cc9e4]" />}
              {sent && <span className="text-white/35"> …</span>}
            </p>
            <div className="mt-3 flex items-center justify-between">
              <span className="font-mono text-[11.5px] text-white/35">Lunar rover plan</span>
              <motion.span
                animate={{ scale: t >= PRESS - 120 && t < PRESS + 120 ? 0.92 : 1 }}
                className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-medium', sent ? 'bg-white/10 text-white/60' : 'bg-white text-black')}
              >
                {sent ? 'Running' : 'Run pre-mortem'} <ArrowUp className="size-3.5" />
              </motion.span>
            </div>
          </div>

          {/* Stages */}
          <div className="flex flex-wrap gap-1.5">
            {stages.map(([label, by], i) => {
              const on = t >= STAGES[i]
              return (
                <motion.span
                  key={label}
                  initial={false}
                  animate={{ opacity: sent ? (on ? 1 : 0.35) : 0, y: sent ? 0 : 6 }}
                  transition={{ duration: 0.35, ease: EASE }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1 text-[12px] text-white/75"
                >
                  <Check className={cn('size-3', on ? 'text-[#4cc9e4]' : 'text-white/30')} strokeWidth={3} />
                  {label}
                  <span className="text-white/35">· {by}</span>
                </motion.span>
              )
            })}
          </div>

          {/* Risks */}
          <ol className="min-h-[204px] space-y-1.5">
            <AnimatePresence>
              {t >= RISKS_AT &&
                shown.map((r, i) => {
                  const focus = i === FOCUS
                  return (
                    <motion.li
                      key={r.failure_mode}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, transition: { duration: 0.2 } }}
                      transition={{ duration: 0.45, delay: i * 0.09, ease: EASE }}
                      className={cn(
                        'flex items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-[border-color,box-shadow] duration-500',
                        focus && t >= RISKS_AT + 900 ? 'border-[#4cc9e4]/70 bg-[#0f2a33]/40 shadow-[0_0_0_4px_rgba(76,201,228,0.12)]' : 'border-white/8 bg-[#14171b]',
                      )}
                    >
                      <span className="font-mono text-[11px] text-white/35">0{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate text-[13px] text-white">{r.failure_mode}</span>
                      <span className="hidden font-mono text-[11px] text-white/40 sm:inline">{r.centres} centres</span>
                      {r.silo && <Chip tone="silo" icon={Link2Off}>Silo</Chip>}
                      {r.recurrence && <span className="hidden sm:inline-flex"><Chip tone="back" icon={History}>Came back</Chip></span>}
                    </motion.li>
                  )
                })}
            </AnimatePresence>
          </ol>
        </div>
      </div>

      {/* Callout on the focus row */}
      <AnimatePresence>
        {t >= RISKS_AT + 1100 && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="absolute -bottom-6 left-6 right-6 rounded-xl border border-white/12 bg-[#050608]/95 px-4 py-3 text-[13px] leading-[1.45] text-white/80 shadow-[0_20px_60px_rgba(0,0,0,0.6)] sm:-left-8 sm:right-auto sm:max-w-[340px]"
          >
            <span className="font-medium text-white">{risks[FOCUS]?.failure_mode}.</span> Learned at {risks[FOCUS]?.centres} centres. None of them cites another.
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
