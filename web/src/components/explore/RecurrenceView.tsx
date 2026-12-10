import { ArrowRight, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, type Recurrences } from '../../lib/api'
import { CENTER_NAMES, consequenceLabel, consequenceTone, shorten } from '../../lib/utils'
import { Kicker, Spinner, ToneBadge } from '../ui'

interface Props {
  onResult: (r: Recurrences, title: string) => void
  onLesson: (n: string) => void
}

/** Earlier lesson with no verified fix -> later mishap of the same kind. */
export function RecurrenceView({ onResult, onLesson }: Props) {
  const [component, setComponent] = useState('')
  const [data, setData] = useState<Recurrences | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = (c?: string) => {
    setLoading(true)
    setError(null)
    api
      .recurrences(c ? { component: c } : {})
      .then((r) => (setData(r), onResult(r, c ? `Came back: ${c}` : 'Problems that came back')))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load recurrences'))
      .finally(() => setLoading(false))
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => load(), [])

  const card = (n: string, title: string, center: string, year: number, extra?: React.ReactNode) => (
    <button type="button" onClick={() => onLesson(n)} className="press min-w-0 flex-1 rounded-xl border border-rule bg-surface px-3 py-2.5 text-left shadow-card hover:border-rule-strong">
      <div className="font-mono text-[11.5px] text-muted tabular-nums">
        <span className="text-ink-2">LLIS-{n}</span> · {CENTER_NAMES[center] ?? center} · {year}
      </div>
      <div className="mt-0.5 line-clamp-2 font-serif text-[14.5px] leading-snug text-ink">{shorten(title, 120)}</div>
      {extra}
    </button>
  )

  return (
    <div>
      <header className="rise">
        <Kicker>Recurrences</Kicker>
        <h1 className="mt-2 text-[30px] leading-[1.15] font-semibold tracking-[-0.02em] text-ink">Fixed on paper, then it came back</h1>
        <p className="mt-2 max-w-[60ch] text-[15px] text-ink-2">
          LLIS records whether there is evidence a lesson's fix actually worked. Here, an earlier lesson has none, and a later mishap hit the same component the same way.
        </p>
      </header>
      <form
        className="mt-5 flex items-center gap-2 rounded-xl border border-rule bg-surface px-3 shadow-card focus-within:ring-2 focus-within:ring-focus/15"
        onSubmit={(e) => (e.preventDefault(), load(component.trim() || undefined))}
      >
        <Search className="size-4 text-faint" />
        <input
          value={component}
          onChange={(e) => setComponent(e.target.value)}
          aria-label="Filter by component"
          placeholder="Filter by component: battery, connector, flight software…"
          className="h-11 flex-1 bg-transparent text-[14.5px] text-ink outline-none focus-visible:outline-none placeholder:text-faint"
        />
        {loading && <Spinner className="text-muted" />}
      </form>
      {error && <p className="mt-3 text-[13px] text-danger">{error}</p>}
      {data && !data.recurrences.length && <p className="mt-6 text-muted">No recurrences for that component.</p>}
      <ol className="mt-6 space-y-4">
        {data?.recurrences.map((r) => (
          <li key={`${r.earlier}-${r.later}`} className="rounded-2xl border border-rule bg-paper-2/60 p-3">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
              <span className="font-medium text-ink-2">
                “{r.components.join('”, “')}” · {r.failures.join(', ')}
              </span>
              {!r.later_cites_earlier && <ToneBadge tone="warn">later lesson does not cite the earlier one</ToneBadge>}
            </div>
            <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
              {card(r.earlier, r.earlier_title, r.earlier_center, r.earlier_year, <div className="mt-1 text-[11.5px] text-warn">No evidence the fix worked</div>)}
              <div className="flex shrink-0 flex-col items-center px-1 text-[11.5px] text-warn tabular-nums">
                <ArrowRight className="size-4 max-sm:rotate-90" />
                {r.later_year - r.earlier_year} yrs
              </div>
              {card(
                r.later,
                r.later_title,
                r.later_center,
                r.later_year,
                r.later_consequence && (
                  <ToneBadge tone={consequenceTone(r.later_consequence)} className="mt-1">
                    {consequenceLabel(r.later_consequence)}
                  </ToneBadge>
                ),
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
