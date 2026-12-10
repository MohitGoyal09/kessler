import { Link2Off, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, type Silo, type Silos } from '../../lib/api'
import { CENTER_NAMES, cn, consequenceLabel, consequenceTone, toneVar, yearSpan } from '../../lib/utils'
import { Kicker, Spinner } from '../ui'

interface Props {
  onResult: (r: Silos, title: string) => void
  onLesson: (n: string) => void
}

/** One row per centre, one dot per lesson, placed by year: the same problem, written up again and again. */
function SiloMap({ silo, onLesson }: { silo: Silo; onLesson: (n: string) => void }) {
  const centers = [...new Set(silo.lessons.map((l) => l.center))].sort(
    (a, b) => Math.min(...silo.lessons.filter((l) => l.center === a).map((l) => l.year)) - Math.min(...silo.lessons.filter((l) => l.center === b).map((l) => l.year)),
  )
  const y0 = silo.first - 1
  const y1 = Math.max(silo.last + 1, y0 + 4)
  const W = 640
  const LEFT = 92
  const ROW = 34
  const H = centers.length * ROW + 28
  const x = (year: number) => LEFT + ((year - y0) / (y1 - y0)) * (W - LEFT - 16)
  const ticks = Array.from({ length: 5 }, (_, i) => Math.round(y0 + ((y1 - y0) * i) / 4))
  return (
    <figure className="rounded-xl border border-rule bg-surface p-3 shadow-card">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${silo.n_lessons} lessons at ${silo.n_centers} centres`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={4} y2={H - 20} stroke="var(--rule)" />
            <text x={x(t)} y={H - 6} textAnchor="middle" className="fill-[var(--faint)] font-mono text-[11px]">
              {t}
            </text>
          </g>
        ))}
        {centers.map((c, i) => (
          <g key={c}>
            <text x={0} y={i * ROW + ROW / 2 + 8} className="fill-[var(--ink-2)] text-[12px]">
              {CENTER_NAMES[c] ?? c}
            </text>
            <line x1={LEFT} x2={W - 16} y1={i * ROW + ROW / 2 + 4} y2={i * ROW + ROW / 2 + 4} stroke="var(--rule)" strokeDasharray="2 4" />
            {silo.lessons
              .filter((l) => l.center === c)
              .map((l, k) => (
                <g key={l.number} className="cursor-pointer" onClick={() => onLesson(l.number)}>
                  <title>{`LLIS-${l.number} (${l.year}): ${l.title}`}</title>
                  <circle cx={x(l.year) + k * 3} cy={i * ROW + ROW / 2 + 4} r={7} fill="var(--surface)" stroke={toneVar[consequenceTone(l.consequence)]} strokeWidth={2} />
                  <circle cx={x(l.year) + k * 3} cy={i * ROW + ROW / 2 + 4} r={3} fill={toneVar[consequenceTone(l.consequence)]} />
                </g>
              ))}
          </g>
        ))}
      </svg>
      <figcaption className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
        <span>Each dot is a lesson. Click one to read it.</span>
        {(['danger', 'warn', 'neutral'] as const).map((t) => (
          <span key={t} className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full" style={{ background: toneVar[t] }} />
            {t === 'danger' ? 'Severe mishap' : t === 'warn' ? 'Damage or degraded' : 'Close call or guidance'}
          </span>
        ))}
      </figcaption>
    </figure>
  )
}

export function SiloView({ onResult, onLesson }: Props) {
  const [component, setComponent] = useState('')
  const [data, setData] = useState<Silos | null>(null)
  const [active, setActive] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = (c?: string) => {
    setLoading(true)
    setError(null)
    api
      .silos(c ? { component: c } : {})
      .then((r) => {
        setData(r)
        setActive(0)
        onResult(r, c ? `Silos: ${c}` : 'Silos across NASA centres')
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load silos'))
      .finally(() => setLoading(false))
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => load(), [])

  const silo = data?.silos[active]
  return (
    <div>
      <header className="rise">
        <Kicker>Silos</Kicker>
        <h1 className="mt-2 text-[30px] leading-[1.15] font-semibold tracking-[-0.02em] text-ink">Learned again and again, never linked</h1>
        <p className="mt-2 max-w-[60ch] text-[15px] text-ink-2">
          The same component failing the same way, written up at several NASA centres, where none of the lessons references another. A search engine shows you documents; only the graph can show
          you what is missing between them.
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
          placeholder="Filter by component: connector, battery, valve, o-ring…"
          className="h-11 flex-1 bg-transparent text-[14.5px] text-ink outline-none focus-visible:outline-none placeholder:text-faint"
        />
        {loading && <Spinner className="text-muted" />}
      </form>
      {error && <p className="mt-3 text-[13px] text-danger">{error}</p>}
      {data && !data.silos.length && <p className="mt-6 text-muted">No silos for that component.</p>}
      {silo && (
        <section className="mt-6 space-y-3">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h2 className="text-[18px] font-semibold text-ink">
              “{silo.component}” · {silo.failure_mode}
            </h2>
            <span className="text-[13px] text-muted tabular-nums">
              {silo.n_lessons} lessons · {silo.n_centers} centres · {yearSpan(silo.first, silo.last)} · {silo.links} cross-references
            </span>
          </div>
          <SiloMap silo={silo} onLesson={onLesson} />
        </section>
      )}
      <ol className="mt-6 divide-y divide-rule rounded-2xl border border-rule bg-surface shadow-card">
        {data?.silos.map((s, i) => (
          <li key={`${s.component}|${s.failure_mode}`}>
            <button type="button" onClick={() => setActive(i)} className={cn('press flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-paper-2', i === active && 'bg-paper-2')}>
              <span className="w-6 font-mono text-[13px] text-faint tabular-nums">{String(i + 1).padStart(2, '0')}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] font-medium text-ink">
                  “{s.component}” · {s.failure_mode}
                </span>
                <span className="block truncate text-[12.5px] text-muted">{s.centers.map((c) => CENTER_NAMES[c] ?? c).join(', ')}</span>
              </span>
              <span className="shrink-0 text-right text-[12.5px] text-muted tabular-nums">
                <span className="block text-ink-2">{s.n_centers} centres</span>
                {yearSpan(s.first, s.last)}
              </span>
              {s.links === 0 && <Link2Off className="size-4 shrink-0 text-warn" aria-label="no cross-references" />}
            </button>
          </li>
        ))}
      </ol>
      {silo && (
        <ul className="mt-4 space-y-1 text-[12.5px] text-muted">
          {silo.lessons.slice(0, 6).map((l) => (
            <li key={l.number}>
              <button type="button" className="hover:text-ink" onClick={() => onLesson(l.number)}>
                <span className="font-mono">LLIS-{l.number}</span> {l.center} {l.year} · {l.title} {l.consequence && `· ${consequenceLabel(l.consequence)}`}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
