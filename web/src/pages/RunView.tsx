import {
  AlertTriangle, Bug, CalendarClock, ChevronDown, ChevronUp, ClipboardList, Clock, Cpu, Download, Droplets, FileQuestion, FlaskConical, Flame, GitBranch, Hammer, History, Link2, MessageSquareWarning, MoreHorizontal, Printer, Radiation, RefreshCcw, Ruler, ShieldOff, Split, Thermometer, Trash2, Unlink, Users, Vibrate, Wrench, Zap,
} from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { toast } from 'sonner'
import { deleteRun } from '@/components/RunMenu'
import { Chip, PageHeader, StatusBar, type Section } from '@/components/shell'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { Lesson, Risk } from '@/lib/api'
import { buildMemo, download } from '@/lib/memo'
import { go, href } from '@/lib/router'
import type { Run } from '@/lib/runs'
import { CENTER_NAMES, SEVERE, cn, yearSpan } from '@/lib/utils'

const ICON: Record<string, typeof Bug> = {
  'Software logic or coding error': Bug,
  'Inadequate testing (not test-as-you-fly)': FlaskConical,
  'Requirements gap or error': ClipboardList,
  'Insufficient design margin': Ruler,
  'Schedule or budget pressure': Clock,
  'Single point failure or no redundancy': Split,
  'Wiring, connector or harness fault': Link2,
  'Contamination or foreign object debris': Droplets,
  'Electrostatic discharge or electromagnetic interference': Zap,
  'Interface or units mismatch': GitBranch,
  'Configuration or version control error': GitBranch,
  'Procedure inadequate or not followed': FileQuestion,
  'Human error in handling or operations': Users,
  'Fatigue, cracking or fracture': Hammer,
  'Corrosion or material degradation': Wrench,
  'Leak or seal failure': Droplets,
  'Over- or under-temperature': Thermometer,
  'Vibration, shock or acoustic damage': Vibrate,
  'Radiation effects': Radiation,
  'Parts quality or supplier defect': Cpu,
  'Workmanship or manufacturing defect': Wrench,
  'Communication or coordination breakdown': MessageSquareWarning,
  'Inadequate review or independent oversight': ShieldOff,
  'Hazardous energy or materials exposure': Flame,
  'Commanding, telemetry or data loss': AlertTriangle,
  'Lost knowledge or poor documentation': FileQuestion,
}
const isSevere = (l: Lesson) => SEVERE.includes(l.consequence ?? '')

/** Evidence strength relative to the top risk, as three ascending bars (shape, not colour). */
function Strength({ share }: { share: number }) {
  const n = share > 0.66 ? 3 : share > 0.33 ? 2 : 1
  const label = ['', 'Weaker match', 'Strong match', 'Strongest match'][n]
  return (
    <span className="inline-flex h-4 items-end gap-[2px]" role="img" aria-label={label} title={label}>
      {[6, 10, 14].map((h, i) => (
        <span key={h} className={cn('w-[3px] rounded-[1px]', i < n ? 'bg-foreground' : 'bg-border-strong')} style={{ height: h }} />
      ))}
    </span>
  )
}
const centre = (c: string) => CENTER_NAMES[c] ?? c

/** Centres as columns, one dot per shown lesson (filled = mission lost or injury), dashed arcs = links nobody wrote. */
function LaneGraph({ risk }: { risk: Risk }) {
  const cols = (risk.silo?.centers ?? risk.centers).slice(0, 7)
  const W = 316
  const w = W / cols.length
  const byCol = cols.map((c) => risk.lessons.filter((l) => l.center === c))
  const y = (i: number, k: number) => 50 + k * 26 + (i % 2) * 12 // stack a column's lessons; stagger columns so arcs read
  return (
    <figure className="mt-3 rounded-[10px] border border-border p-3">
      <svg viewBox={`0 0 ${W} 160`} className="block w-full" role="img" aria-label={`${cols.length} centres; ${risk.silo ? 'no lesson references another' : 'lessons by centre'}`}>
        {cols.map((c, i) => (
          <g key={c}>
            <text x={i * w + w / 2} y={14} textAnchor="middle" fontSize="11" className="fill-[var(--muted-foreground)] font-mono">
              {c}
            </text>
            {i > 0 && <line x1={i * w} x2={i * w} y1={24} y2={156} stroke="var(--border)" />}
          </g>
        ))}
        {risk.silo &&
          cols.slice(1).map((_, i) => {
            const a = [i * w + w / 2, y(i, 0)]
            const b = [(i + 1) * w + w / 2, y(i + 1, 0)]
            return <path key={i} d={`M${a[0]},${a[1]} C${a[0] + w / 2},${a[1] - 28} ${b[0] - w / 2},${b[1] - 28} ${b[0]},${b[1]}`} fill="none" stroke="var(--muted-foreground)" strokeWidth="1.2" strokeDasharray="3 4" />
          })}
        {cols.map((c, i) => {
          const ls = byCol[i]
          const dots = ls.length ? ls : [null]
          return dots.map((l, k) => {
            const cx = i * w + w / 2
            const cy = y(i, k)
            return l && isSevere(l) ? (
              <g key={`${c}${k}`}>
                <title>{`LLIS-${l.number} (${l.year}): mission lost or injury`}</title>
                <circle cx={cx} cy={cy} r={6.5} fill="var(--foreground)" />
                <circle cx={cx} cy={cy} r={2.5} fill="var(--background)" />
              </g>
            ) : (
              <circle key={`${c}${k}`} cx={cx} cy={cy} r={5.5} fill="var(--background)" stroke={l ? 'var(--foreground)' : 'var(--muted-foreground)'} strokeWidth={l ? 2 : 1.4}>
                <title>{l ? `LLIS-${l.number} (${l.year})` : `${c}: matching lessons not in the top three`}</title>
              </circle>
            )
          })
        })}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted-foreground">
        <span>○ lesson</span>
        <span>◉ mission lost</span>
        {risk.silo && <span>- - - reference never written</span>}
      </figcaption>
    </figure>
  )
}

function Section({ title, count, children, open }: { title: string; count?: number; children: React.ReactNode; open?: boolean }) {
  return (
    <Collapsible defaultOpen={open} className="group border-t border-border pt-3">
      <CollapsibleTrigger className="press flex h-9 w-full items-center gap-2 rounded-md text-left text-[13.5px] font-medium">
        {title}
        {count !== undefined && <span className="ml-auto font-mono text-[12px] text-muted-foreground">{count}</span>}
        <ChevronDown className={cn('size-4 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180', count === undefined && 'ml-auto')} />
      </CollapsibleTrigger>
      <CollapsibleContent className="pb-3">{children}</CollapsibleContent>
    </Collapsible>
  )
}

function RailBody({ risk, index, total, onStep }: { risk: Risk; index: number; total: number; onStep: (i: number) => void }) {
  const back = risk.recurrence
  const lost = risk.lessons.filter(isSevere).length
  const prop = (label: string, value: React.ReactNode) => (
    <div className="min-w-0">
      <dt className="text-[12px] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 truncate text-[13.5px] font-medium tabular-nums">{value}</dd>
    </div>
  )
  return (
    <>
      <div className="flex items-center gap-1">
        <span className="font-mono text-[12px] text-muted-foreground tabular-nums">
          Risk {index + 1} / {total}
        </span>
        <span className="ml-auto flex">
          <Button variant="ghost" size="icon" className="size-8" disabled={index === 0} onClick={() => onStep(index - 1)} aria-label="Previous risk (k)">
            <ChevronUp className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" className="size-8" disabled={index >= total - 1} onClick={() => onStep(index + 1)} aria-label="Next risk (j)">
            <ChevronDown className="size-4" />
          </Button>
        </span>
      </div>
      <h2 className="mt-1 text-[18px] leading-snug font-semibold tracking-[-0.01em]">{risk.failure_mode}</h2>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-[10px] border border-border p-3">
        {prop('Matching lessons', risk.n_lessons)}
        {prop('Centres', risk.centers.length)}
        {prop('Years', yearSpan(risk.years[0], risk.years[1]))}
        {prop('Missions lost', lost || 'None in top lessons')}
      </dl>
      {risk.silo ? (
        <p className="mt-4 text-[14.5px] leading-snug">
          <span className="font-semibold">
            Learned at {risk.silo.centers.length} centres. Linked 0 times.
          </span>
          <span className="mt-1 block text-[13.5px] text-muted-foreground">
            “{risk.silo.component}” lessons at {risk.silo.centers.map(centre).join(', ')}, {yearSpan(risk.silo.first, risk.silo.last)}. None references another.
          </span>
        </p>
      ) : null}
      <LaneGraph risk={risk} />
      <div className="mt-6">
        <div className="mb-2 text-[12.5px] font-medium text-muted-foreground">Strongest lessons</div>
        <ul>
          {risk.lessons.slice(0, 3).map((l) => (
            <li key={l.number} className="border-t border-border first:border-t-0">
              <a href={href(`/lessons/${l.number}`)} className="press -mx-2 block rounded-md px-2 py-2.5 hover:bg-accent">
                <span className="flex flex-wrap items-center gap-2 font-mono text-[12px] text-muted-foreground">
                  LLIS-{l.number} · {l.center} · {l.year}
                  {isSevere(l) && <Chip tone="loss">{l.consequence === 'Injury or fatality' ? 'Injury' : 'Mission lost'}</Chip>}
                </span>
                <span className="mt-0.5 block text-[13.5px] leading-snug font-medium">{l.title}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-4 space-y-0">
        {back && (
          <Section title="Came back" open>
            <p className="text-[13.5px] leading-relaxed text-fg-2">
              <a className="font-mono underline decoration-border-strong underline-offset-2" href={href(`/lessons/${back.earlier}`)}>
                LLIS-{back.earlier}
              </a>{' '}
              ({centre(back.earlier_center)}, {back.earlier_year}) has no evidence its fix worked.{' '}
              <a className="font-mono underline decoration-border-strong underline-offset-2" href={href(`/lessons/${back.later}`)}>
                LLIS-{back.later}
              </a>{' '}
              ({centre(back.later_center)}, {back.later_year}) hit the same “{back.component}” failure.
            </p>
          </Section>
        )}
        {risk.checklist.length > 0 && (
          <Section title="Checks for your review" count={risk.checklist.length}>
            <ul className="space-y-2">
              {risk.checklist.map((c) => (
                <li key={c}>
                  <label className="flex cursor-pointer items-start gap-2.5 text-[13.5px] leading-snug">
                    <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-[var(--foreground)]" />
                    {c}
                  </label>
                </li>
              ))}
            </ul>
          </Section>
        )}
        {!!risk.lessons[0]?.why?.length && (
          <Section title="Why it applies">
            <ul className="space-y-1 text-[13.5px] text-fg-2">
              {risk.lessons[0].why!.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </Section>
        )}
      </div>
    </>
  )
}

function Rail(props: { risk: Risk; index: number; total: number; onStep: (i: number) => void }) {
  return (
    <aside aria-label="Selected risk" className="hidden w-[360px] shrink-0 overflow-y-auto border-l border-border px-5 py-4 xl:block">
      <RailBody {...props} />
    </aside>
  )
}

export function RunView({ run, riskIndex, section, onSearch }: { run: Run | null; riskIndex: number; section: Section; onSearch: () => void }) {
  const risks = run?.result.risks ?? []
  const sel = Math.min(Math.max(riskIndex, 0), Math.max(risks.length - 1, 0))
  const select = (i: number) => run && go(`/runs/${run.id}`, { risk: i + 1 }, true)

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || !risks.length) return
      if (e.key === 'j') select(Math.min(sel + 1, risks.length - 1))
      if (e.key === 'k') select(Math.max(sel - 1, 0))
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  const scores = risks.map((k) => k.score)
  const lo = Math.min(...scores)
  const range = Math.max(...scores) - lo
  const worst = useMemo(() => (risks[0]?.lessons ?? []).filter(isSevere).slice(0, 2), [risks])

  if (!run)
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <PageHeader section={section} onSearch={onSearch} crumbs={[{ label: 'Runs', to: '/runs' }, { label: 'Not found' }]} />
        <div className="mx-auto max-w-[560px] px-6 py-16 text-center">
          <h1 className="text-[20px] font-semibold">This run is not on this device</h1>
          <p className="mt-2 text-[14px] text-muted-foreground">Runs are kept in this browser. Start a new pre-mortem to create one.</p>
          <Button className="mt-5" onClick={() => go('/new')}>
            New pre-mortem
          </Button>
        </div>
      </div>
    )

  const r = run.result
  const actions = (
    <>
      <Button variant="outline" size="sm" className="h-9" onClick={() => navigator.clipboard.writeText(window.location.href).then(() => toast.success('Link copied'), () => toast.error('Could not copy the link'))}>
        <Link2 className="size-4" /> <span className="hidden sm:inline">Share</span>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" className="size-9" aria-label="More actions">
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onSelect={() => download(`premortem-${run.id}.md`, buildMemo(r))}>
            <Download className="size-4" /> Download memo
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => window.print()}>
            <Printer className="size-4" /> Print
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => go('/new', { from: run.id })}>
            <RefreshCcw className="size-4" /> Edit plan and re-run
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => deleteRun(run, () => go('/runs'))}>
            <Trash2 className="size-4" /> Delete run
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <PageHeader section={section} runId={run.id} onSearch={onSearch} crumbs={[{ label: 'Runs', to: '/runs' }, { label: run.title }]} actions={actions} />
      <div className="flex min-h-0 flex-1">
        <main className="min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1080px] px-4 py-8 sm:px-10">
            {r.as_of && (
              <div className="mb-3">
                <Chip tone="back" icon={CalendarClock}>
                  As of {r.as_of}: only lessons written before it
                </Chip>
              </div>
            )}
            {risks.length ? (
              <>
                <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.015em]">Biggest exposure: {risks[0].failure_mode.toLowerCase()}</h1>
                {worst.length > 0 && (
                  <p className="mt-1.5 text-[14px] text-muted-foreground">
                    The failure mode behind{' '}
                    {worst.map((l, i) => (
                      <span key={l.number}>
                        {i > 0 && ' and '}
                        <a href={href(`/lessons/${l.number}`)} className="rounded-[4px] border border-border bg-muted px-1 font-mono text-[12.5px] text-foreground hover:border-border-strong">
                          LLIS-{l.number}
                        </a>
                      </span>
                    ))}
                    , where {worst.length > 1 ? 'missions were' : 'a mission was'} lost or people were hurt.
                  </p>
                )}
                <ol className="mt-7 border-t border-border" aria-label="Ranked risks">
                  {risks.map((k, i) => {
                    const Icon = ICON[k.failure_mode] ?? AlertTriangle
                    const lost = k.lessons.filter(isSevere).length
                    return (
                      <li key={k.failure_mode}>
                        <button
                          type="button"
                          onClick={() => select(i)}
                          aria-current={i === sel}
                          className={cn('grid w-full grid-cols-[28px_20px_minmax(0,1fr)] items-center gap-3 border-b border-border px-3 py-3.5 text-left transition-colors duration-150 hover:bg-accent sm:grid-cols-[28px_20px_minmax(0,1fr)_auto]', i === sel && 'bg-selected hover:bg-selected')}
                        >
                          <span className="font-mono text-[12.5px] text-muted-foreground">{String(i + 1).padStart(2, '0')}</span>
                          <Icon className="size-4 text-fg-2" strokeWidth={1.6} />
                          <span className="min-w-0">
                            <span className="block text-[14.5px] leading-snug font-medium">{k.failure_mode}</span>
                            <span className="block text-[13px] text-muted-foreground tabular-nums">
                              {k.n_lessons} lessons · {k.centers.length} {k.centers.length === 1 ? 'centre' : 'centres'}
                            </span>
                          </span>
                          <span className="col-span-3 flex flex-wrap items-center justify-start gap-1.5 pl-[60px] sm:col-span-1 sm:justify-end sm:pl-0">
                            {k.silo && (
                              <Chip tone="silo" icon={Unlink}>
                                Silo
                              </Chip>
                            )}
                            {k.recurrence && (
                              <Chip tone="back" icon={History}>
                                Came back
                              </Chip>
                            )}
                            {lost > 0 && <Chip tone="loss">{lost === 1 ? '1 mission lost' : `${lost} missions lost`}</Chip>}
                            <span className="ml-1.5 hidden sm:inline-flex">
                              <Strength share={range > 0 ? (k.score - lo) / range : 1} />
                            </span>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ol>
                {risks[sel] && (
                  <section aria-label="Selected risk" className="mt-8 rounded-[10px] border border-border p-4 xl:hidden">
                    <RailBody risk={risks[sel]} index={sel} total={risks.length} onStep={select} />
                  </section>
                )}
                <p className="mt-4 text-[12.5px] text-muted-foreground">
                  Ranked by how strongly past lessons match your plan (shared component, subsystem, phase, programme, text). <kbd className="font-mono">j</kbd>/<kbd className="font-mono">k</kbd> to move.
                </p>
              </>
            ) : (
              <div className="py-10">
                <h1 className="text-[20px] font-semibold">No past lesson matched this plan</h1>
                <p className="mt-2 text-[14px] text-muted-foreground">Add the hardware, software and test phase involved, then run it again.</p>
                <Button className="mt-5" onClick={() => go('/new', { from: run.id })}>
                  Edit plan
                </Button>
              </div>
            )}
          </div>
        </main>
        {risks[sel] && <Rail risk={risks[sel]} index={sel} total={risks.length} onStep={select} />}
      </div>
      <StatusBar queries={r.queries ?? []}>
        {` · ${r.n_matched ?? r.lessons.length} lessons matched · ${r.retrieval}`}
      </StatusBar>
    </div>
  )
}
