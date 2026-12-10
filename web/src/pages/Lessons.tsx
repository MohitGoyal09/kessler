import { BookOpen, ExternalLink, Maximize2, Unlink } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Chip, type Section } from '@/components/shell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { api, type Health, type Lesson, type LessonDetail } from '@/lib/api'
import { go, href } from '@/lib/router'
import { CENTER_NAMES, SEVERE, cn, consequenceLabel, fmtInt } from '@/lib/utils'
import { Empty, ErrorBox, Filter, Frame, ListRow, ListSkeleton, Prose, Split, centre, errText } from './common'

function useLessonDetail(number: string | undefined) {
  const [d, setD] = useState<LessonDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!number) return
    setD(null)
    setError(null)
    api.lesson(number).then(setD, (e) => setError(errText(e)))
  }, [number])
  return { d, error }
}

const TAGS: [string, string][] = [
  ['INVOLVES', 'Components'],
  ['FAILED_BY', 'Failure modes'],
  ['CAUSED_BY', 'Causes'],
  ['DURING', 'Phase'],
  ['AFFECTS', 'Subsystems'],
]

function Prop({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)] items-baseline gap-3 py-1.5">
      <dt className="text-[12.5px] text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-[13.5px]">{children}</dd>
    </div>
  )
}

/** The properties panel (pattern: Productboard, Jasper knowledge items): facts first, then the graph tags as links. */
function Properties({ d, wide = false }: { d: LessonDetail; wide?: boolean }) {
  const l = d.lesson
  return (
    <div className={cn(wide && 'grid gap-x-8 md:grid-cols-2 md:[&>div:first-of-type]:mt-0 md:[&>div:first-of-type]:border-t-0 md:[&>div:first-of-type]:pt-0')}>
      <dl>
        <Prop label="Centre">{centre(l.center)}</Prop>
        <Prop label="Date">
          <span className="font-mono text-[12.5px]">{l.date ?? l.year}</span>
        </Prop>
        {l.event_type && <Prop label="Type">{l.event_type}</Prop>}
        {l.consequence && <Prop label="Outcome">{SEVERE.includes(l.consequence) ? <Chip tone="loss">{consequenceLabel(l.consequence)}</Chip> : consequenceLabel(l.consequence)}</Prop>}
        <Prop label="Fix">{l.recurrence_control ? <Chip tone="ok">Verified</Chip> : <Chip tone="back">No evidence it worked</Chip>}</Prop>
      </dl>
      {TAGS.filter(([k]) => d.tags?.[k]?.length).map(([k, label]) => (
        <div key={k} className="mt-4 border-t border-border pt-3">
          <div className="mb-2 text-[12.5px] text-muted-foreground">{label}</div>
          <div className="flex flex-wrap gap-1.5">
            {d.tags[k].map((t) => (
              <a key={t} href={href('/lessons', { q: t })} className="press inline-flex h-6 max-w-full items-center truncate rounded-md border border-border px-2 text-[12.5px] text-fg-2 hover:border-border-strong hover:text-foreground">
                {t}
              </a>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function Section_({ title, text }: { title: string; text?: string }) {
  if (!text) return null
  return (
    <section className="mt-9">
      <h2 className="mb-2.5 text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
      <Prose text={text} className="text-[15px] leading-[1.7] text-fg-2" />
    </section>
  )
}

function Related({ d }: { d: LessonDetail }) {
  if (!d.related.length) return null
  return (
    <section className="mt-12">
      <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Same component and failure, elsewhere</h2>
      <p className="mt-1 mb-3 text-[13px] text-muted-foreground">Lessons the graph connects to this one. “Not linked” means neither cites the other.</p>
      <ul className="divide-y divide-border rounded-xl border border-border">
        {d.related.map((r) => (
          <li key={r.number}>
            <a href={href(`/lessons/${r.number}`)} className="flex items-center gap-4 px-4 py-3 hover:bg-accent/60">
              <span className="w-12 shrink-0 font-mono text-[12.5px] text-muted-foreground">{r.year}</span>
              <span className="w-14 shrink-0 font-mono text-[12.5px] text-fg-2">{r.center}</span>
              <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{r.title}</span>
              {!r.linked && r.center !== d.lesson.center && (
                <Chip tone="silo" icon={Unlink}>
                  Not linked
                </Chip>
              )}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Body({ d }: { d: LessonDetail }) {
  const l = d.lesson
  return (
    <>
      <Section_ title="What happened" text={l.driving_event || l.abstract} />
      <Section_ title="The lesson" text={l.lesson} />
      <Section_ title="What NASA recommended" text={l.recommendation} />
      {l.recurrence_control && <Section_ title="Evidence the fix worked" text={l.evidence} />}
      <Related d={d} />
    </>
  )
}

function Title({ d, size = 'lg' }: { d: LessonDetail; size?: 'lg' | 'md' }) {
  const l = d.lesson
  return (
    <header>
      <div className="font-mono text-[12.5px] text-muted-foreground">
        LLIS-{l.number} · {centre(l.center)} · {l.year}
      </div>
      <h1 className={cn('mt-2 leading-tight font-semibold tracking-[-0.02em] text-balance', size === 'lg' ? 'text-[30px]' : 'text-[24px]')}>{l.title}</h1>
    </header>
  )
}

function ArticleSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-9 w-4/5" />
      <Skeleton className="mt-8 h-40 w-full" />
    </div>
  )
}

/** Inline preview in the Lessons split view. */
function Preview({ number }: { number: string }) {
  const { d, error } = useLessonDetail(number)
  return (
    <div className="mx-auto w-full max-w-[820px] px-5 py-8 sm:px-10">
      {error && <ErrorBox message={error} />}
      {!d && !error && <ArticleSkeleton />}
      {d && (
        <article key={number} className="rise">
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <Title d={d} size="md" />
            </div>
            <Button variant="outline" size="sm" className="h-9 shrink-0 gap-1.5" onClick={() => go(`/lessons/${number}`)}>
              <Maximize2 className="size-3.5" /> Open
            </Button>
          </div>
          <div className="mt-5 rounded-xl border border-border px-4 py-3">
            <Properties d={d} wide />
          </div>
          <Body d={d} />
        </article>
      )}
    </div>
  )
}

/** First visit: a centred search with ways in, so the page is never a blank box. */
function Browse() {
  const [h, setH] = useState<Health | null>(null)
  useEffect(() => {
    api.health().then(setH, () => {})
  }, [])
  const modes = h?.stats.failure_modes.slice(0, 14) ?? []
  const centres = h?.stats.centers.slice(0, 12) ?? []
  return (
    <main className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[880px] px-4 py-14 sm:px-8">
        <div className="text-center">
          <BookOpen className="mx-auto size-7 text-muted-foreground" strokeWidth={1.5} />
          <h1 className="mt-4 text-[30px] font-semibold tracking-[-0.02em]">2,117 NASA lessons</h1>
          <p className="mt-2 text-[14.5px] text-muted-foreground">Search by lesson number, mission, hardware or topic. Every lesson is a node in the Relate graph.</p>
        </div>
        <div className="mt-8">
          <Filter large value="" placeholder="641, Genesis, o-ring, thermal vacuum…" onSubmit={(v) => v && go('/lessons', { q: v })} />
        </div>
        <section className="mt-12" aria-labelledby="fm-h">
          <h2 id="fm-h" className="mb-3 text-[13px] font-medium text-muted-foreground">
            Browse by failure mode
          </h2>
          <div className="flex flex-wrap gap-2">
            {!h && Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="h-8 w-40 rounded-full" />)}
            {modes.map((m) => (
              <a key={m.name} href={href('/lessons', { q: m.name })} className="press inline-flex h-8 items-center gap-2 rounded-full border border-border pr-2.5 pl-3 text-[13px] text-fg-2 hover:border-border-strong hover:text-foreground">
                {m.name}
                <span className="font-mono text-[11.5px] text-muted-foreground tabular-nums">{fmtInt(m.lessons)}</span>
              </a>
            ))}
          </div>
        </section>
        <section className="mt-10" aria-labelledby="ctr-h">
          <h2 id="ctr-h" className="mb-3 text-[13px] font-medium text-muted-foreground">
            By centre
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {!h && Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-[58px] rounded-xl" />)}
            {centres.map((c) => (
              <a key={c.abr} href={href('/lessons', { q: c.name === c.abr.toLowerCase() ? (CENTER_NAMES[c.abr] ?? c.abr) : c.name, c: c.abr })} className="press rounded-xl border border-border px-3.5 py-2.5 hover:border-border-strong hover:bg-accent/60">
                <span className="block truncate text-[13.5px] font-medium">{c.name === c.abr.toLowerCase() ? (CENTER_NAMES[c.abr] ?? c.abr) : c.name}</span>
                <span className="block font-mono text-[12px] text-muted-foreground">
                  {c.abr} · {fmtInt(c.lessons)}
                </span>
              </a>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}

export function LessonsPage({ section, onSearch, q, n, c }: { section: Section; onSearch: () => void; q: string; n?: string; c?: string }) {
  const [rows, setRows] = useState<Lesson[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = () => {
    if (!q) return
    setRows(null)
    setError(null)
    api.search(q, 30, c).then((r) => setRows(r.results), (e) => setError(errText(e)))
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [q, c])
  if (!q)
    return (
      <Frame section={section} onSearch={onSearch} crumbs={[{ label: 'Lessons' }]}>
        <Browse />
      </Frame>
    )
  const sel = n ?? rows?.[0]?.number
  const list = (
    <>
      <div className="sticky top-0 z-10 border-b border-border bg-background/95 px-4 py-4 backdrop-blur">
        <Filter value={q} placeholder="Search lessons" onSubmit={(v) => go('/lessons', v ? { q: v } : {})} />
        <p className="mt-2.5 text-[12.5px] text-muted-foreground">{!rows ? 'Searching the graph…' : rows.length ? `${rows.length} best matches${c ? ` at ${centre(c)}` : ''} for “${q}”` : `No lesson matches “${q}”`}</p>
      </div>
      {error && <ErrorBox message={error} retry={load} />}
      {!rows && !error && <ListSkeleton n={8} />}
      <ul className="space-y-px p-2">
        {rows?.map((l) => (
          <ListRow key={l.number} selected={l.number === sel} onSelect={() => go('/lessons', { q, c, n: l.number }, true)}>
            <span className="block font-mono text-[11.5px] text-muted-foreground">
              LLIS-{l.number} · {l.center} · {l.year}
            </span>
            <span className="mt-0.5 line-clamp-2 block text-[14px] leading-snug font-medium">{l.title}</span>
          </ListRow>
        ))}
      </ul>
    </>
  )
  return (
    <Frame section={section} onSearch={onSearch} crumbs={[{ label: 'Lessons', to: '/lessons' }, { label: `“${q}”` }]}>
      <Split
        list={list}
        detail={
          sel ? (
            <Preview number={sel} />
          ) : rows ? (
            <Empty icon={<BookOpen className="size-6" />} title="No results">
              Try a shorter word, a lesson number, or a mission name.
            </Empty>
          ) : (
            <div className="mx-auto w-full max-w-[820px] px-5 py-8 sm:px-10">
              <ArticleSkeleton />
            </div>
          )
        }
      />
    </Frame>
  )
}

export function LessonPage({ section, onSearch, number }: { section: Section; onSearch: () => void; number: string }) {
  const { d, error } = useLessonDetail(number)
  const l = d?.lesson
  return (
    <Frame
      section={section}
      onSearch={onSearch}
      crumbs={[{ label: 'Lessons', to: '/lessons' }, { label: `LLIS-${number}` }]}
      queries={d?.queries ?? []}
      actions={
        l?.url && (
          <Button variant="outline" size="sm" className="h-9 gap-1.5" asChild>
            <a href={l.url} target="_blank" rel="noreferrer">
              <ExternalLink className="size-4" /> Open on llis.nasa.gov
            </a>
          </Button>
        )
      }
    >
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto grid w-full max-w-[1180px] gap-10 px-4 py-10 sm:px-8 xl:grid-cols-[minmax(0,1fr)_300px] xl:gap-14">
          <article className="min-w-0 xl:max-w-[740px]">
            {error && <ErrorBox message={error} />}
            {!d && !error && <ArticleSkeleton />}
            {d && (
              <div key={number} className="rise">
                <Title d={d} />
                <div className="mt-6 rounded-xl border border-border px-4 py-3 xl:hidden">
                  <Properties d={d} />
                </div>
                <Body d={d} />
              </div>
            )}
          </article>
          {d && (
            <aside className="hidden xl:block" aria-label="Lesson properties">
              <div className="sticky top-10 rounded-xl border border-border px-4 py-3">
                <Properties d={d} />
              </div>
            </aside>
          )}
        </div>
      </main>
    </Frame>
  )
}
