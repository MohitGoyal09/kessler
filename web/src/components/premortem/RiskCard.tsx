import { ChevronDown, History, Link2Off } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import type { Risk } from '../../lib/api'
import { CENTER_NAMES, cn, consequenceLabel, consequenceTone, shorten, yearSpan } from '../../lib/utils'
import { Dot, Kicker, ToneBadge } from '../ui'

interface Props {
  risk: Risk
  index: number
  open: boolean
  onToggle: () => void
  onLesson: (n: string) => void
  maxScore: number
}

function LessonChip({ n, onLesson }: { n: string; onLesson: (n: string) => void }) {
  return (
    <button type="button" onClick={() => onLesson(n)} className="press mx-0.5 inline-flex rounded-md border border-rule bg-surface px-1.5 align-baseline font-mono text-[12px] text-ink-2 shadow-card hover:border-ink hover:text-ink">
      LLIS-{n}
    </button>
  )
}

/** One failure mode the plan is exposed to, with the lessons behind it and the graph-only warnings. */
export function RiskCard({ risk, index, open, onToggle, onLesson, maxScore }: Props) {
  const [done, setDone] = useState<Set<number>>(new Set())
  const strength = Math.max(1, Math.round((risk.score / maxScore) * 5))
  const centers = (cs: string[]) => cs.map((c) => CENTER_NAMES[c] ?? c).join(', ')
  return (
    <li className={cn('rounded-2xl border bg-surface shadow-card transition-[border-color,box-shadow] duration-150', open ? 'border-rule-strong shadow-lift' : 'border-rule hover:border-rule-strong')}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-start gap-4 px-5 py-4 text-left">
        <span className="w-6 shrink-0 pt-0.5 font-mono text-[15px] text-faint tabular-nums">{String(index + 1).padStart(2, '0')}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] leading-snug font-semibold text-ink">{risk.failure_mode}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted">
            <span className="inline-flex items-center gap-1" aria-label={`Match strength ${strength} of 5`}>
              {[0, 1, 2, 3, 4].map((i) => (
                <span key={i} className={cn('h-2.5 w-1.5 rounded-[2px]', i < strength ? 'bg-danger' : 'bg-rule')} />
              ))}
            </span>
            <span className="tabular-nums">
              {risk.n_lessons} lessons · {risk.centers.length} centres · {yearSpan(risk.years[0], risk.years[1])}
            </span>
            {risk.silo && (
              <ToneBadge tone="warn">
                <Link2Off className="size-3" /> Silo
              </ToneBadge>
            )}
            {risk.recurrence && (
              <ToneBadge tone="warn">
                <History className="size-3" /> Came back
              </ToneBadge>
            )}
            {risk.severe > 0 && <ToneBadge tone="danger">{risk.severe} severe</ToneBadge>}
          </span>
        </span>
        <ChevronDown className={cn('mt-1 size-4 shrink-0 text-muted transition-transform duration-200', open && 'rotate-180')} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="space-y-5 border-t border-rule px-5 pt-4 pb-5 pl-[60px]">
              {(risk.silo || risk.recurrence) && (
                <div className="space-y-2">
                  {risk.silo && (
                    <p className="rounded-lg bg-warn-soft px-3 py-2 text-[13.5px] leading-relaxed text-ink-2">
                      <strong className="font-semibold text-warn">Learned in silos.</strong> Problems like this with “{risk.silo.component}” were written up at{' '}
                      {centers(risk.silo.centers)} ({yearSpan(risk.silo.first, risk.silo.last)}), {risk.silo.lessons} lessons in all, and none of them references another.
                    </p>
                  )}
                  {risk.recurrence && (
                    <p className="rounded-lg bg-warn-soft px-3 py-2 text-[13.5px] leading-relaxed text-ink-2">
                      <strong className="font-semibold text-warn">It came back.</strong> <LessonChip n={risk.recurrence.earlier} onLesson={onLesson} /> ({risk.recurrence.earlier_center},{' '}
                      {risk.recurrence.earlier_year}) has no documented evidence its fix worked. <LessonChip n={risk.recurrence.later} onLesson={onLesson} /> ({risk.recurrence.later_center},{' '}
                      {risk.recurrence.later_year}) is a later mishap with the same “{risk.recurrence.component}” failure.
                    </p>
                  )}
                </div>
              )}
              <section>
                <Kicker className="mb-2">Lessons behind it</Kicker>
                <ul className="space-y-3">
                  {risk.lessons.map((l) => (
                    <li key={l.number}>
                      <button type="button" onClick={() => onLesson(l.number)} className="press -mx-2 w-[calc(100%+16px)] rounded-lg px-2 py-1.5 text-left hover:bg-paper-2">
                        <div className="flex items-center gap-2 font-mono text-[11.5px] text-muted tabular-nums">
                          <span className="text-ink-2">LLIS-{l.number}</span> {l.center} {l.year}
                          {l.consequence && (
                            <span className="inline-flex items-center gap-1 font-sans">
                              <Dot tone={consequenceTone(l.consequence)} /> {consequenceLabel(l.consequence)}
                            </span>
                          )}
                        </div>
                        <div className="font-serif text-[15.5px] leading-snug text-ink">{shorten(l.title, 120)}</div>
                        {l.risk && <p className="mt-0.5 text-[13px] leading-relaxed text-ink-2">{l.risk}</p>}
                        {!!l.why?.length && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {l.why.map((w) => (
                              <span key={w} className="rounded-md bg-paper-2 px-1.5 py-0.5 text-[11.5px] text-muted">
                                {w}
                              </span>
                            ))}
                          </div>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
              {risk.checklist.length > 0 && (
                <section>
                  <Kicker className="mb-2">Checks for your review</Kicker>
                  <ul className="space-y-1.5">
                    {risk.checklist.map((c, i) => (
                      <li key={c}>
                        <label className="flex cursor-pointer items-start gap-2.5 text-[14px] leading-snug text-ink">
                          <input
                            type="checkbox"
                            checked={done.has(i)}
                            onChange={() => setDone((d) => new Set(d.has(i) ? [...d].filter((x) => x !== i) : [...d, i]))}
                            className="mt-0.5 size-4 accent-[var(--ink)]"
                          />
                          <span className={cn(done.has(i) && 'text-muted line-through decoration-rule-strong')}>{c}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  )
}
