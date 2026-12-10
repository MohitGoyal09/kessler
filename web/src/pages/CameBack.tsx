import { ArrowUpRight, History } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Chip, type Section } from '@/components/shell'
import { Skeleton } from '@/components/ui/skeleton'
import { api, type LessonDetail, type Recurrence, type Recurrences } from '@/lib/api'
import { go, href } from '@/lib/router'
import { SEVERE, consequenceLabel, shorten } from '@/lib/utils'
import { Empty, ErrorBox, Filter, Frame, ListHead, ListRow, ListSkeleton, Split, centre, errText } from './common'

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
const key = (r: Recurrence) => `${r.earlier}-${r.later}`

function useLesson(n: string) {
  const [d, setD] = useState<LessonDetail | null>(null)
  useEffect(() => {
    setD(null)
    api.lesson(n).then(setD, () => {})
  }, [n])
  return d
}

/** One end of the pair: the lesson card on the timeline, with the excerpt that matters for that end. */
function Point({ n, title, center, year, label, excerptLabel, excerpt, chip }: { n: string; title: string; center: string; year: number; label: string; excerptLabel: string; excerpt?: string; chip: React.ReactNode }) {
  return (
    <div className="relative pl-10">
      <span aria-hidden className="absolute top-1 left-[11px] grid size-[18px] place-items-center rounded-full border-2 border-foreground bg-background" />
      <div className="font-mono text-[12px] text-muted-foreground">
        {label} · {year} · {centre(center)}
      </div>
      <a href={href(`/lessons/${n}`)} className="group mt-1 flex items-start gap-1.5 text-[17px] leading-snug font-semibold tracking-[-0.01em] hover:underline hover:decoration-border-strong hover:underline-offset-4">
        {title}
        <ArrowUpRight className="mt-1 size-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
      </a>
      <div className="mt-2">{chip}</div>
      <div className="mt-4 rounded-xl border border-border bg-card px-4 py-3">
        <div className="text-[12px] font-medium text-muted-foreground">{excerptLabel}</div>
        {excerpt === undefined ? (
          <div className="mt-2 space-y-1.5">
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-4/5" />
          </div>
        ) : (
          <p className="mt-1 text-[14px] leading-relaxed text-fg-2">{excerpt ? shorten(excerpt, 420) : 'Not recorded in the lesson.'}</p>
        )}
      </div>
    </div>
  )
}

function PairDetail({ r }: { r: Recurrence }) {
  const a = useLesson(r.earlier)
  const b = useLesson(r.later)
  const gap = r.later_year - r.earlier_year
  const sev = !!r.later_consequence && SEVERE.includes(r.later_consequence)
  return (
    <div key={key(r)} className="rise mx-auto w-full max-w-[860px] px-5 py-8 sm:px-10">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone="back" icon={History}>
          Came back
        </Chip>
        <span className="text-[13px] text-muted-foreground">{r.failures.join(' · ')}</span>
      </div>
      <h2 className="mt-3 text-[26px] leading-tight font-semibold tracking-[-0.02em] text-balance">
        {cap(r.components.join(', '))} failed again {gap} year{gap === 1 ? '' : 's'} later.
      </h2>
      <p className="mt-2 max-w-[66ch] text-[14.5px] leading-relaxed text-pretty text-muted-foreground">
        The {r.earlier_year} lesson gave a fix but no evidence that it worked. In {r.later_year} the same component failed the same way{sev ? `, with ${consequenceLabel(r.later_consequence).toLowerCase()}` : ''}.
        {!r.later_cites_earlier && ' The later lesson does not cite the earlier one.'}
      </p>
      <div className="relative mt-9 space-y-10">
        <span aria-hidden className="absolute top-3 bottom-24 left-5 w-px bg-border-strong" />
        <Point
          n={r.earlier}
          title={r.earlier_title}
          center={r.earlier_center}
          year={r.earlier_year}
          label="First learned"
          excerptLabel="The fix it recommended"
          excerpt={a ? a.lesson.recommendation || a.lesson.lesson : undefined}
          chip={
            <Chip tone="back" icon={History}>
              No evidence the fix worked
            </Chip>
          }
        />
        <div className="relative pl-10 font-mono text-[12.5px] text-muted-foreground">
          {gap} years{!r.later_cites_earlier && ' · never cited'}
        </div>
        <Point
          n={r.later}
          title={r.later_title}
          center={r.later_center}
          year={r.later_year}
          label="Came back"
          excerptLabel="What happened"
          excerpt={b ? b.lesson.driving_event || b.lesson.abstract : undefined}
          chip={sev ? <Chip tone="loss">{consequenceLabel(r.later_consequence)}</Chip> : <Chip tone="plain">{consequenceLabel(r.later_consequence) || 'Mishap'}</Chip>}
        />
      </div>
    </div>
  )
}

export function CameBackPage({ section, onSearch, component, index }: { section: Section; onSearch: () => void; component: string; index: number }) {
  const [data, setData] = useState<Recurrences | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = () => {
    setData(null)
    setError(null)
    api.recurrences(component ? { component } : {}).then(setData, (e) => setError(errText(e)))
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [component])
  const rows = data?.recurrences ?? []
  const sel = rows[index] ?? rows[0]
  const list = (
    <>
      <ListHead title="Came back" description="A lesson whose fix was never shown to work, then a later mishap with the same component and failure.">
        <Filter value={component} placeholder="Filter: battery, connector, crane" onSubmit={(c) => go('/came-back', { c })} />
      </ListHead>
      {error && <ErrorBox message={error} retry={load} />}
      {!data && !error && <ListSkeleton />}
      {data && !rows.length && <p className="px-5 py-8 text-[14px] text-muted-foreground">Nothing came back for “{component}”.</p>}
      <ul className="space-y-px p-2">
        {rows.map((r, i) => (
          <ListRow key={key(r)} selected={r === sel} onSelect={() => go('/came-back', { c: component, i }, true)}>
            <span className="flex items-start gap-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{r.components.join(', ')}</span>
                <span className="block truncate text-[13px] text-muted-foreground">{r.later_title}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-[15px] font-semibold tabular-nums">{r.later_year - r.earlier_year}</span>
                <span className="block text-[11.5px] text-muted-foreground">years</span>
              </span>
            </span>
            <span className="mt-1.5 flex items-center gap-2 font-mono text-[11.5px] text-muted-foreground">
              {r.earlier_year} {r.earlier_center} → {r.later_year} {r.later_center}
              {r.later_consequence && SEVERE.includes(r.later_consequence) && <span className="rounded bg-risk-soft px-1.5 font-sans text-[11px] text-risk">{consequenceLabel(r.later_consequence)}</span>}
            </span>
          </ListRow>
        ))}
      </ul>
    </>
  )
  return (
    <Frame section={section} onSearch={onSearch} crumbs={[{ label: 'Came back' }]} queries={data?.queries ?? []} status={data ? ` · ${rows.length} pairs` : ''}>
      <Split list={list} detail={sel ? <PairDetail r={sel} /> : <Empty icon={<History className="size-6" />} title={data ? 'Nothing to show' : 'Loading…'} />} />
    </Frame>
  )
}
