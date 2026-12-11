import { ArrowUpRight, History, Link2Off } from 'lucide-react'
import { motion } from 'motion/react'
import { BentoGrid } from '@/components/magicui/bento-grid'
import { Marquee } from '@/components/magicui/marquee'
import { NumberTicker } from '@/components/magicui/number-ticker'
import { cn } from '@/lib/utils'
import { Tile } from './GraphBento'
import { Reveal } from './Reveal'

// eval/RESULTS.md: 40 held-out mishaps, one run, temperature 0.
const TOP3 = [
  { name: 'Gemini alone', v: 98 },
  { name: 'Vector', v: 90 },
  { name: 'Kessler', v: 82, ours: true },
  { name: 'Base rate', v: 58 },
]
const WARNED = [
  { name: 'Vector', v: 18 },
  { name: 'Kessler', v: 12, ours: true },
]
const EVAL_CASES = ['5916', '1625', '1366', '23801', '6256', '5936', '2298', '2716', '1799', '28202', '5196', '23201', '1371', '23901', '2496', '30701', '4021', '31405', '1398', '5996', '1355', '8202', '1477', '1467', '6342', '5437', '2016', '24403', '1445', '6757', '1602', '3338', '1397', '1488', '22003', '30901', '1615', '1390', '22401', '7036']

type LessonRow = [string, number, string, 0 | 1]
type Risk = { failure_mode: string; n_lessons: number; centres: number; silo: boolean; recurrence: boolean }

const VIEW = { once: true, margin: '-15% 0px' } as const
const EASE = [0.22, 1, 0.36, 1] as const

/** Four columns that rise into view; the numbers count up with them. */
function Columns() {
  return (
    <div className="flex h-full items-end gap-3 px-6 pt-10 sm:gap-5 sm:px-8">
      {TOP3.map((c, i) => (
        <div key={c.name} className="flex h-full min-w-0 flex-1 flex-col justify-end">
          <div className={cn('mb-2 text-[clamp(1.4rem,1rem+1.4vw,2.2rem)] font-semibold tracking-[-0.03em] tabular-nums', c.ours ? 'text-[#4cc9e4]' : 'text-white')}>
            <NumberTicker value={c.v} delay={0.1 + i * 0.08} className={cn('font-sans', c.ours ? 'text-[#4cc9e4]' : 'text-white')} />%
          </div>
          <motion.div
            initial={{ scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={VIEW}
            transition={{ duration: 1, delay: 0.1 + i * 0.08, ease: EASE }}
            style={{ height: `${c.v * 2.2}px`, transformOrigin: 'bottom' }}
            className={cn('rounded-t-xl', c.ours ? 'bg-[linear-gradient(to_top,#0f2a33,#4cc9e4)]' : 'bg-[linear-gradient(to_top,#14171b,#3a3f46)]')}
          />
          <div className={cn('mt-3 truncate text-[13px]', c.ours ? 'font-semibold text-white' : 'text-white/50')}>{c.name}</div>
        </div>
      ))}
    </div>
  )
}

/** Two rings that draw to their value. */
function Rings() {
  const R = 46
  return (
    <div className="flex h-full items-center justify-center gap-6 px-6 pt-10">
      {WARNED.map((w, i) => (
        <div key={w.name} className="flex flex-col items-center gap-3">
          <div className="relative size-[128px]">
            <svg viewBox="0 0 120 120" className="size-full -rotate-90">
              <circle cx="60" cy="60" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" />
              <motion.circle
                cx="60" cy="60" r={R} fill="none" strokeWidth="10" strokeLinecap="round"
                stroke={w.ours ? '#4cc9e4' : 'rgba(255,255,255,0.55)'}
                initial={{ pathLength: 0 }}
                whileInView={{ pathLength: w.v / 100 }}
                viewport={VIEW}
                transition={{ duration: 1.2, delay: 0.2 + i * 0.15, ease: EASE }}
              />
            </svg>
            <div className="absolute inset-0 grid place-items-center text-[28px] font-semibold tracking-[-0.03em] tabular-nums">
              <span><NumberTicker value={w.v} delay={0.2 + i * 0.15} className={cn('font-sans', w.ours ? 'text-[#4cc9e4]' : 'text-white')} />%</span>
            </div>
          </div>
          <span className={cn('text-[13px]', w.ours ? 'font-semibold text-white' : 'text-white/50')}>{w.name}</span>
        </div>
      ))}
    </div>
  )
}

/** The 40 held-out cases, scrolling: every one is a real LLIS lesson. */
function Cases({ lessons }: { lessons: LessonRow[] }) {
  const byNumber = new Map(lessons.map((l) => [l[0], l]))
  const rows = EVAL_CASES.map((n) => byNumber.get(n)).filter((l): l is LessonRow => !!l)
  const pill = (l: LessonRow) => (
    <span key={l[0]} className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#14171b] px-3 py-2 font-mono text-[12px] whitespace-nowrap text-white/70">
      LLIS-{l[0]} <span className="text-white/60">{l[2]} · {l[1]}</span>
    </span>
  )
  return (
    <div className="flex h-full flex-col justify-between pt-8">
      <div className="px-6 text-[clamp(4rem,3rem+3vw,6rem)] leading-none font-semibold tracking-[-0.05em] tabular-nums">
        <NumberTicker value={40} className="font-sans text-white" />
      </div>
      <div className="mt-6 flex flex-col gap-2 [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
        <Marquee pauseOnHover className="[--duration:40s] [--gap:0.5rem] p-0">{rows.slice(0, 20).map(pill)}</Marquee>
        <Marquee reverse pauseOnHover className="[--duration:46s] [--gap:0.5rem] p-0">{rows.slice(20).map(pill)}</Marquee>
      </div>
    </div>
  )
}

/** A real run's output: failure modes arrive one by one, and the flags only a graph can raise pop in. */
function RiskFeed({ risks }: { risks: Risk[] }) {
  return (
    <ul className="space-y-2 px-6 pt-8">
      {risks.slice(0, 5).map((r, i) => (
        <motion.li
          key={r.failure_mode}
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEW}
          transition={{ duration: 0.5, delay: i * 0.12, ease: EASE }}
          className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#14171b] px-4 py-3"
        >
          <span className="min-w-0 flex-1 truncate text-[14px] text-white">{r.failure_mode}</span>
          <span className="hidden font-mono text-[12px] text-white/60 sm:inline">
            {r.n_lessons} lessons · {r.centres} centres
          </span>
          <span className="flex gap-1.5">
            {r.silo && <Flag delay={0.4 + i * 0.12} tone="bg-[#18204a] text-[#9fb2ff]" icon={<Link2Off className="size-3" />} label="Silo" />}
            {r.recurrence && <Flag delay={0.5 + i * 0.12} tone="bg-[#2a2210] text-[#ffcf70]" icon={<History className="size-3" />} label="Came back" />}
          </span>
        </motion.li>
      ))}
    </ul>
  )
}

function Flag({ tone, icon, label, delay }: { tone: string; icon: React.ReactNode; label: string; delay: number }) {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.6 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={VIEW}
      transition={{ type: 'spring', stiffness: 420, damping: 22, delay }}
      className={cn('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11.5px] font-medium whitespace-nowrap', tone)}
    >
      {icon} {label}
    </motion.span>
  )
}

/** The honest eval as a ruled bento: two scores, the 40 cases, and what only the graph adds. */
export function EvalSection({ repo, lessons, risks }: { repo: string; lessons: LessonRow[]; risks: Risk[] }) {
  return (
    <section id="eval" aria-labelledby="eval-h" className="bg-[#050608]">
      <div className="mx-auto max-w-[1320px] px-5 py-24 sm:px-8 sm:py-32">
        <div className="grid gap-6 lg:grid-cols-2 lg:items-end">
          <Reveal>
            <h2 id="eval-h" className="text-[clamp(2.4rem,1.4rem+3.2vw,4.25rem)] leading-[0.98] font-semibold tracking-[-0.045em]">
              Would it have warned them?
            </h2>
          </Reveal>
          <a href={`${repo}/blob/main/eval/RESULTS.md`} className="inline-flex items-center gap-1 text-[15px] font-medium text-[#4cc9e4] hover:underline lg:justify-self-end">
            Method and every judgment <ArrowUpRight className="size-4" />
          </a>
        </div>

        <BentoGrid className="mt-14 auto-rows-auto grid-cols-1 gap-px overflow-hidden rounded-[24px] border border-white/10 bg-white/10 md:grid-cols-3">
          <Tile className="min-h-[420px] md:col-span-2" lead="Names the right failure mode." rest="In the top 3. A language model does this best from the text alone.">
            <Columns />
          </Tile>
          <Tile lead="Real mishaps since 2003." rest="Each system saw only the lessons dated before the event.">
            <Cases lessons={lessons} />
          </Tile>
          <Tile className="min-h-[360px]" lead="Finds the lesson that warned." rest="In the top 5. The hard part, and still rare.">
            <Rings />
          </Tile>
          <Tile className="md:col-span-2" lead="What only the graph can say." rest="Did anyone pass it on, and did the fix hold. From a real run on a lunar rover plan.">
            <RiskFeed risks={risks} />
          </Tile>
        </BentoGrid>
      </div>
    </section>
  )
}
