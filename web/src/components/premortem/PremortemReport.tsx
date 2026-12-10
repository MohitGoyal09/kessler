import { CalendarClock, Download, Printer } from 'lucide-react'
import type { Premortem } from '../../lib/api'
import { buildMemo, download } from '../../lib/memo'
import { yearSpan } from '../../lib/utils'
import { Button, Kicker, ToneBadge } from '../ui'
import { RiskCard } from './RiskCard'

interface Props {
  result: Premortem
  openRisk: number | null
  onOpenRisk: (i: number | null) => void
  onLesson: (n: string) => void
  onAgain: () => void
}

export function PremortemReport({ result, openRisk, onOpenRisk, onLesson, onAgain }: Props) {
  const { risks, profile } = result
  const centers = new Set(risks.flatMap((r) => r.centers))
  const years = risks.flatMap((r) => r.years).filter(Boolean)
  const silos = risks.filter((r) => r.silo).length
  const recurred = risks.filter((r) => r.recurrence).length
  const severe = new Set(risks.flatMap((r) => r.lessons.filter((l) => l.consequence === 'Injury or fatality' || l.consequence === 'Loss of mission or vehicle').map((l) => l.number))).size
  const lessons = new Set(risks.flatMap((r) => r.lessons.map((l) => l.number))).size
  const maxScore = Math.max(...risks.map((r) => r.score), 0.001)
  const read = [
    ...Object.values(profile.components_in_graph ?? {}),
    ...profile.subsystems,
    ...profile.phases,
    ...profile.missions,
  ].filter((v, i, a) => a.indexOf(v) === i)

  return (
    <article>
      <header className="rise">
        <div className="flex items-center gap-2">
          <Kicker>Pre-mortem</Kicker>
          {result.as_of && (
            <ToneBadge tone="warn">
              <CalendarClock className="size-3" /> As of {result.as_of}: only lessons written before it
            </ToneBadge>
          )}
        </div>
        <h1 className="mt-2 text-[30px] leading-[1.15] font-semibold tracking-[-0.02em] text-ink">
          {risks.length ? `${risks.length} ways this could go wrong` : 'No past lesson matched this plan'}
        </h1>
        {risks.length > 0 && (
          <p className="mt-2 text-[15px] text-ink-2">
            Each one is backed by NASA lessons that share your plan's hardware, subsystem or phase: {lessons} shown here, from {centers.size} centres, written{' '}
            {yearSpan(Math.min(...years), Math.max(...years))}.
          </p>
        )}
        {result.note && <p className="mt-2 text-[15px] text-ink-2">{result.note}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {silos > 0 && <ToneBadge tone="warn">{silos} learned in silos</ToneBadge>}
          {recurred > 0 && <ToneBadge tone="warn">{recurred} came back after an unverified fix</ToneBadge>}
          {severe > 0 && <ToneBadge tone="danger">{severe} lessons from severe mishaps</ToneBadge>}
          <span className="ml-auto flex gap-1 no-print">
            <Button size="sm" variant="ghost" onClick={() => download(`premortem-${new Date().toISOString().slice(0, 10)}.md`, buildMemo(result))}>
              <Download className="size-3.5" /> Memo
            </Button>
            <Button size="sm" variant="ghost" onClick={() => window.print()}>
              <Printer className="size-3.5" /> Print
            </Button>
            <Button size="sm" onClick={onAgain}>
              Another plan
            </Button>
          </span>
        </div>
        {read.length > 0 && (
          <p className="mt-4 text-[12.5px] leading-relaxed text-muted">
            <span className="font-medium text-ink-2">Read your plan as:</span> {read.join(' · ')}
            <span className="text-faint"> ({result.retrieval}; profiled by {profile.profiled_by})</span>
          </p>
        )}
      </header>
      <ol className="mt-6 space-y-3">
        {risks.map((r, i) => (
          <RiskCard key={r.failure_mode} risk={r} index={i} open={openRisk === i} onToggle={() => onOpenRisk(openRisk === i ? null : i)} onLesson={onLesson} maxScore={maxScore} />
        ))}
      </ol>
    </article>
  )
}
