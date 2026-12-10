import { ArrowRight, ExternalLink, FileText, History, Search, Unlink } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { RunMenu } from '@/components/RunMenu'
import { Chip, PageHeader, StatusBar, type Section } from '@/components/shell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { api, type Lesson, type LessonDetail, type Query, type Recurrences, type Silos } from '@/lib/api'
import { go, href } from '@/lib/router'
import { ago, useRuns } from '@/lib/runs'
import { CENTER_NAMES, SEVERE, cn, consequenceLabel, yearSpan } from '@/lib/utils'

const centre = (c: string) => CENTER_NAMES[c] ?? c
const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong')

function Page({ section, crumbs, onSearch, queries, status, children, actions }: { section: Section; crumbs: { label: string; to?: string }[]; onSearch: () => void; queries?: Query[]; status?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <PageHeader section={section} crumbs={crumbs} onSearch={onSearch} actions={actions} />
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="max-w-[960px] px-4 py-7 sm:px-8">{children}</div>
      </main>
      {queries && <StatusBar queries={queries}>{status}</StatusBar>}
    </div>
  )
}

function Filter({ value, placeholder, onSubmit }: { value: string; placeholder: string; onSubmit: (v: string) => void }) {
  const [v, setV] = useState(value)
  useEffect(() => {
    setV(value)
  }, [value])
  return (
    <form className="flex h-10 items-center gap-2 rounded-lg border border-input px-3 focus-within:ring-3 focus-within:ring-ring/15" onSubmit={(e) => (e.preventDefault(), onSubmit(v.trim()))}>
      <Search className="size-4 shrink-0 text-muted-foreground" />
      <label className="sr-only" htmlFor="filter">
        {placeholder}
      </label>
      <input id="filter" value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} className="h-full min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-muted-foreground focus-visible:outline-none" />
      {value && (
        <button type="button" className="text-[12.5px] text-muted-foreground hover:text-foreground" onClick={() => onSubmit('')}>
          Clear
        </button>
      )}
    </form>
  )
}

function Rows({ n = 5 }: { n?: number }) {
  return (
    <div className="mt-6 space-y-2">
      {Array.from({ length: n }, (_, i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  )
}

function ErrorLine({ message, retry }: { message: string; retry: () => void }) {
  return (
    <p role="alert" className="mt-6 flex items-center gap-3 text-[13.5px] text-risk">
      {message}
      <Button variant="outline" size="sm" onClick={retry}>
        Retry
      </Button>
    </p>
  )
}

// ---------------------------------------------------------------- runs

export function RunsPage({ section, onSearch }: { section: Section; onSearch: () => void }) {
  const all = useRuns()
  return (
    <Page section={section} onSearch={onSearch} crumbs={[{ label: 'Runs' }]} actions={<Button size="sm" className="h-9" onClick={() => go('/new')}>New pre-mortem</Button>}>
      <h1 className="text-[24px] font-semibold tracking-[-0.015em]">Runs</h1>
      <p className="mt-1.5 text-[14px] text-muted-foreground">Pre-mortems you ran in this browser.</p>
      {all.length === 0 ? (
        <div className="mt-10 rounded-[10px] border border-dashed border-border-strong px-6 py-12 text-center">
          <FileText className="mx-auto size-5 text-muted-foreground" />
          <p className="mt-3 text-[14px] font-medium">No runs yet</p>
          <p className="mt-1 text-[13.5px] text-muted-foreground">Paste a plan and Hindsight checks it against 2,117 NASA lessons.</p>
          <Button className="mt-5" onClick={() => go('/new')}>
            New pre-mortem
          </Button>
        </div>
      ) : (
        <table className="mt-7 w-full text-left text-[13.5px]">
          <thead className="text-[12px] text-muted-foreground">
            <tr className="border-b border-border">
              <th className="py-2 font-medium">Plan</th>
              <th className="py-2 font-medium">Top risk</th>
              <th className="hidden py-2 font-medium sm:table-cell">Flags</th>
              <th className="py-2 text-right font-medium">When</th>
              <th className="w-10 py-2">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {all.map((r) => {
              const silos = r.result.risks.filter((k) => k.silo).length
              const back = r.result.risks.filter((k) => k.recurrence).length
              return (
                <tr key={r.id} className="cursor-pointer border-b border-border hover:bg-accent" onClick={() => go(`/runs/${r.id}`)}>
                  <td className="py-3 pr-3">
                    <a href={href(`/runs/${r.id}`)} className="font-medium">
                      {r.title}
                    </a>
                    {r.asOf && <span className="ml-2 font-mono text-[12px] text-muted-foreground">as of {r.asOf}</span>}
                  </td>
                  <td className="py-3 pr-3 text-fg-2">{r.result.risks[0]?.failure_mode ?? 'No match'}</td>
                  <td className="hidden py-3 pr-3 sm:table-cell">
                    <span className="flex gap-1.5">
                      {silos > 0 && <Chip tone="silo">{silos} silo{silos > 1 ? 's' : ''}</Chip>}
                      {back > 0 && <Chip tone="back">{back} came back</Chip>}
                    </span>
                  </td>
                  <td className="py-3 text-right font-mono text-[12.5px] text-muted-foreground">{ago(r.createdAt)}</td>
                  <td className="w-10 py-3 pl-2 text-right">
                    <RunMenu run={r} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </Page>
  )
}

// ---------------------------------------------------------------- silos

/** One row per centre, a dot per lesson by year (filled = mission lost or injury); dashed arcs join consecutive lessons at
 *  different centres: the references nobody wrote. */
function SiloMap({ lessons }: { lessons: Silos['silos'][number]['lessons'] }) {
  const first = (c: string) => Math.min(...lessons.filter((l) => l.center === c).map((l) => l.year))
  const rows = [...new Set(lessons.map((l) => l.center))].sort((a, b) => first(a) - first(b))
  const years = lessons.map((l) => l.year)
  const y0 = Math.min(...years) - 1
  const y1 = Math.max(Math.max(...years) + 1, y0 + 4)
  const W = 860
  const X = (y: number) => 72 + ((y - y0) / (y1 - y0)) * (W - 90)
  const Y = (c: string) => 16 + rows.indexOf(c) * 30
  const H = rows.length * 30 + 34
  const sorted = [...lessons].sort((a, b) => a.year - b.year)
  const seen: Record<string, number> = {}
  const ticks = Array.from({ length: 5 }, (_, i) => Math.round(y0 + ((y1 - y0) * i) / 4))
  return (
    <figure className="mt-5 overflow-x-auto rounded-[10px] border border-border p-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="min-w-[640px]" role="img" aria-label={`${lessons.length} lessons at ${rows.length} centres`}>
        {rows.map((c) => (
          <g key={c}>
            <text x={0} y={Y(c) + 4} fontSize="12" className="fill-[var(--muted-foreground)] font-mono">
              {c}
            </text>
            <line x1={56} x2={W - 8} y1={Y(c)} y2={Y(c)} stroke="var(--border)" />
          </g>
        ))}
        {ticks.map((t) => (
          <text key={t} x={X(t)} y={H - 4} textAnchor="middle" fontSize="11" className="fill-[var(--muted-foreground)] font-mono">
            {t}
          </text>
        ))}
        {sorted.slice(1).map((b, i) => {
          const a = sorted[i]
          if (a.center === b.center) return null
          return <path key={`${a.number}-${b.number}`} d={`M${X(a.year)},${Y(a.center)} C${X(a.year) + 22},${Y(a.center) - 22} ${X(b.year) - 22},${Y(b.center) - 22} ${X(b.year)},${Y(b.center)}`} fill="none" stroke="var(--muted-foreground)" strokeWidth="1.1" strokeDasharray="3 4" opacity="0.8" />
        })}
        {sorted.map((l) => {
          const k = l.center + l.year
          const dx = (seen[k] = (seen[k] ?? -1) + 1) * 11
          const sev = SEVERE.includes(l.consequence)
          return (
            <a key={l.number} href={href(`/lessons/${l.number}`)}>
              <title>{`LLIS-${l.number} (${centre(l.center)}, ${l.year}): ${l.title}`}</title>
              {sev ? (
                <>
                  <circle cx={X(l.year) + dx} cy={Y(l.center)} r={6.5} fill="var(--foreground)" />
                  <circle cx={X(l.year) + dx} cy={Y(l.center)} r={2.5} fill="var(--background)" />
                </>
              ) : (
                <circle cx={X(l.year) + dx} cy={Y(l.center)} r={5.5} fill="var(--background)" stroke="var(--foreground)" strokeWidth={1.8} />
              )}
            </a>
          )
        })}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-4 text-[12px] text-muted-foreground">
        <span>○ lesson (click to open)</span>
        <span>◉ mission lost or injury</span>
        <span>- - - reference nobody wrote</span>
      </figcaption>
    </figure>
  )
}

export function SilosPage({ section, onSearch, component, index }: { section: Section; onSearch: () => void; component: string; index: number }) {
  const [data, setData] = useState<Silos | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = () => {
    setData(null)
    setError(null)
    api.silos(component ? { component } : {}).then(setData, (e) => setError(errText(e)))
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [component])
  const silo = data?.silos[index] ?? data?.silos[0]
  return (
    <Page section={section} onSearch={onSearch} crumbs={[{ label: 'Silos' }]} queries={data?.queries ?? []} status={data ? ` · ${data.silos.length} silos shown` : ''}>
      <h1 className="text-[24px] font-semibold tracking-[-0.015em]">Silos</h1>
      <p className="mt-1.5 max-w-[64ch] text-[14px] text-muted-foreground">The same component failing the same way at three or more NASA centres, where no lesson references another.</p>
      <div className="mt-5">
        <Filter value={component} placeholder="Filter by component: connector, battery, valve" onSubmit={(c) => go('/silos', { c })} />
      </div>
      {error && <ErrorLine message={error} retry={load} />}
      {!data && !error && <Rows />}
      {data && !data.silos.length && <p className="mt-8 text-[14px] text-muted-foreground">No silos for “{component}”. Try a broader word such as “valve”.</p>}
      {silo && (
        <section className="mt-8" aria-labelledby="silo-h">
          <h2 id="silo-h" className="text-[18px] font-semibold tracking-[-0.01em]">
            Learned at {silo.n_centers} centres. Linked {silo.links === 0 ? '0 times' : silo.links === 1 ? 'once' : `${silo.links} times`}.
          </h2>
          <p className="mt-1 text-[13.5px] text-muted-foreground">
            “{silo.component}” · {silo.failure_mode} · {silo.n_lessons} lessons, {yearSpan(silo.first, silo.last)}
            {silo.lessons.length < silo.n_lessons && ` · first ${silo.lessons.length} shown`}
          </p>
          <SiloMap lessons={silo.lessons} />
        </section>
      )}
      {data && data.silos.length > 1 && (
        <table className="mt-8 w-full text-left text-[13.5px]">
          <thead className="text-[12px] text-muted-foreground">
            <tr className="border-b border-border">
              <th className="py-2 font-medium">Component · failure mode</th>
              <th className="hidden py-2 font-medium md:table-cell">Centres</th>
              <th className="py-2 text-right font-medium">Years</th>
            </tr>
          </thead>
          <tbody>
            {data.silos.map((s, i) => (
              <tr key={`${s.component}|${s.failure_mode}`} aria-selected={s === silo} className={cn('cursor-pointer border-b border-border hover:bg-accent', s === silo && 'bg-selected hover:bg-selected')} onClick={() => go('/silos', { c: component, i }, true)}>
                <td className="py-3 pr-3">
                  <span className="font-medium">{s.component}</span> <span className="text-muted-foreground">· {s.failure_mode}</span>
                </td>
                <td className="hidden max-w-[300px] truncate py-3 pr-3 text-muted-foreground md:table-cell">
                  {s.n_centers} · {s.centers.join(', ')}
                </td>
                <td className="py-3 text-right font-mono text-[12.5px] text-muted-foreground">{yearSpan(s.first, s.last)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Page>
  )
}

// ---------------------------------------------------------------- came back

export function CameBackPage({ section, onSearch, component }: { section: Section; onSearch: () => void; component: string }) {
  const [data, setData] = useState<Recurrences | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = () => {
    setData(null)
    setError(null)
    api.recurrences(component ? { component } : {}).then(setData, (e) => setError(errText(e)))
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [component])
  const card = (n: string, title: string, c: string, y: number, extra: ReactNode) => (
    <a href={href(`/lessons/${n}`)} className="press min-w-0 flex-1 rounded-[10px] border border-border px-4 py-3 hover:border-border-strong hover:bg-accent">
      <span className="font-mono text-[12px] text-muted-foreground">
        LLIS-{n} · {centre(c)} · {y}
      </span>
      <span className="mt-1 line-clamp-2 block text-[14px] leading-snug font-medium">{title}</span>
      <span className="mt-2 block">{extra}</span>
    </a>
  )
  return (
    <Page section={section} onSearch={onSearch} crumbs={[{ label: 'Came back' }]} queries={data?.queries ?? []} status={data ? ` · ${data.recurrences.length} pairs` : ''}>
      <h1 className="text-[24px] font-semibold tracking-[-0.015em]">Came back</h1>
      <p className="mt-1.5 max-w-[64ch] text-[14px] text-muted-foreground">An earlier lesson with no evidence its fix worked, then a later mishap with the same component and failure.</p>
      <div className="mt-5">
        <Filter value={component} placeholder="Filter by component: battery, connector, flight software" onSubmit={(c) => go('/came-back', { c })} />
      </div>
      {error && <ErrorLine message={error} retry={load} />}
      {!data && !error && <Rows />}
      {data && !data.recurrences.length && <p className="mt-8 text-[14px] text-muted-foreground">Nothing came back for “{component}”.</p>}
      <ol className="mt-7 space-y-6">
        {data?.recurrences.map((r) => (
          <li key={`${r.earlier}-${r.later}`}>
            <p className="mb-2 text-[13.5px] text-fg-2">
              <span className="font-medium text-foreground">{r.components.join(', ')}</span> · {r.failures.join(', ')}
              {!r.later_cites_earlier && <span className="text-muted-foreground"> · the later lesson does not cite the earlier one</span>}
            </p>
            <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
              {card(r.earlier, r.earlier_title, r.earlier_center, r.earlier_year, <Chip tone="back" icon={History}>No evidence the fix worked</Chip>)}
              <span className="flex shrink-0 items-center justify-center gap-1 px-1 font-mono text-[12.5px] text-muted-foreground sm:flex-col">
                <ArrowRight className="size-4 max-sm:rotate-90" />
                {r.later_year - r.earlier_year} yrs
              </span>
              {card(r.later, r.later_title, r.later_center, r.later_year, r.later_consequence && SEVERE.includes(r.later_consequence) ? <Chip tone="loss">{consequenceLabel(r.later_consequence)}</Chip> : <Chip tone="plain">{consequenceLabel(r.later_consequence) || 'Mishap'}</Chip>)}
            </div>
          </li>
        ))}
      </ol>
    </Page>
  )
}

// ---------------------------------------------------------------- lessons

export function LessonsPage({ section, onSearch, q }: { section: Section; onSearch: () => void; q: string }) {
  const [rows, setRows] = useState<Lesson[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!q) return setRows(null)
    setRows(null)
    setError(null)
    api.search(q, 25).then((r) => setRows(r.results), (e) => setError(errText(e)))
  }, [q])
  return (
    <Page section={section} onSearch={onSearch} crumbs={[{ label: 'Lessons' }]}>
      <h1 className="text-[24px] font-semibold tracking-[-0.015em]">Lessons</h1>
      <p className="mt-1.5 text-[14px] text-muted-foreground">Search 2,117 NASA lessons by number, mission, hardware or topic.</p>
      <div className="mt-5">
        <Filter value={q} placeholder="e.g. 641, Genesis, o-ring, thermal vacuum" onSubmit={(v) => go('/lessons', { q: v })} />
      </div>
      {!q && <p className="mt-8 text-[13.5px] text-muted-foreground">Results show here. Try “battery”, “Mars Climate Orbiter” or a lesson number.</p>}
      {error && <p className="mt-6 text-[13.5px] text-risk">{error}</p>}
      {q && !rows && !error && <Rows n={8} />}
      {rows && !rows.length && <p className="mt-8 text-[14px] text-muted-foreground">No lesson matches “{q}”.</p>}
      {rows && rows.length > 0 && (
        <table className="mt-7 w-full table-fixed text-left text-[13.5px]">
          <thead className="text-[12px] text-muted-foreground">
            <tr className="border-b border-border">
              <th className="w-[100px] py-2 font-medium">Lesson</th>
              <th className="py-2 font-medium">Title</th>
              <th className="hidden w-[130px] py-2 font-medium md:table-cell">Centre</th>
              <th className="w-[64px] py-2 text-right font-medium">Year</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.number} className="cursor-pointer border-b border-border hover:bg-accent" onClick={() => go(`/lessons/${l.number}`)}>
                <td className="py-3 font-mono text-[12.5px] text-muted-foreground">LLIS-{l.number}</td>
                <td className="py-3 pr-3">
                  <a href={href(`/lessons/${l.number}`)} className="line-clamp-2 font-medium">
                    {l.title}
                  </a>
                </td>
                <td className="hidden py-3 text-muted-foreground md:table-cell">{centre(l.center)}</td>
                <td className="py-3 text-right font-mono text-[12.5px] text-muted-foreground">{l.year}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Page>
  )
}

/** A lesson section; past ~1,200 characters it collapses behind "Show more". */
function LongText({ title, text }: { title: string; text: string }) {
  const [open, setOpen] = useState(false)
  const long = text.length > 1200
  return (
    <section className="mt-7">
      <h2 className="mb-1.5 text-[12.5px] font-medium text-muted-foreground">{title}</h2>
      <p className={cn('max-w-[70ch] text-[15px] leading-relaxed', long && !open && 'line-clamp-[10]')}>{text}</p>
      {long && (
        <button type="button" onClick={() => setOpen(!open)} className="mt-1.5 text-[13px] font-medium text-fg-2 underline decoration-border-strong underline-offset-2 hover:text-foreground">
          {open ? 'Show less' : 'Show more'}
        </button>
      )}
    </section>
  )
}

export function LessonPage({ section, onSearch, number }: { section: Section; onSearch: () => void; number: string }) {
  const [d, setD] = useState<LessonDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    setD(null)
    setError(null)
    api.lesson(number).then(setD, (e) => setError(errText(e)))
  }, [number])
  const l = d?.lesson
  const block = (title: string, text?: string) => (text ? <LongText key={title} title={title} text={text} /> : null)
  return (
    <Page
      section={section}
      onSearch={onSearch}
      crumbs={[{ label: 'Lessons', to: '/lessons' }, { label: `LLIS-${number}` }]}
      queries={d?.queries ?? []}
      actions={
        l?.url && (
          <Button variant="outline" size="sm" className="h-9" asChild>
            <a href={l.url} target="_blank" rel="noreferrer">
              <ExternalLink className="size-4" /> llis.nasa.gov
            </a>
          </Button>
        )
      }
    >
      {error && <p className="text-[14px] text-risk">{error}</p>}
      {!d && !error && (
        <div className="space-y-3">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-32 w-full" />
        </div>
      )}
      {l && (
        <article>
          <div className="font-mono text-[12.5px] text-muted-foreground">
            LLIS-{l.number} · {centre(l.center)} · {l.date ?? l.year}
          </div>
          <h1 className="mt-1 max-w-[40ch] text-[24px] leading-tight font-semibold tracking-[-0.015em]">{l.title}</h1>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {l.consequence && <Chip tone={SEVERE.includes(l.consequence) ? 'loss' : 'plain'}>{consequenceLabel(l.consequence)}</Chip>}
            {l.event_type && <Chip tone="plain">{l.event_type}</Chip>}
            <Chip tone={l.recurrence_control ? 'ok' : 'back'}>{l.recurrence_control ? 'Fix verified' : 'No evidence the fix worked'}</Chip>
          </div>
          {block('What happened', l.driving_event || l.abstract)}
          {block('Lesson', l.lesson)}
          {block('Recommendation', l.recommendation)}
          {l.recurrence_control && block('Evidence the fix worked', l.evidence)}
          {d.related.length > 0 && (
            <section className="mt-9">
              <h2 className="mb-2 text-[12.5px] font-medium text-muted-foreground">Same component and failure, other lessons</h2>
              <ul className="border-t border-border">
                {d.related.map((r) => (
                  <li key={r.number} className="border-b border-border">
                    <a href={href(`/lessons/${r.number}`)} className="flex items-center gap-3 px-1 py-3 hover:bg-accent">
                      <span className="w-[86px] shrink-0 font-mono text-[12.5px] text-muted-foreground">LLIS-{r.number}</span>
                      <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">{r.title}</span>
                      {!r.linked && r.center !== l.center && (
                        <Chip tone="silo" icon={Unlink}>
                          Not linked
                        </Chip>
                      )}
                      <span className="w-[110px] shrink-0 text-right text-[12.5px] text-muted-foreground">
                        {centre(r.center)} {r.year}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>
      )}
    </Page>
  )
}
