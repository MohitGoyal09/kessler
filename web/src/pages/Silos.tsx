import { Unlink } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Chip, type Section } from '@/components/shell'
import { api, type Silo, type Silos } from '@/lib/api'
import { go, href } from '@/lib/router'
import { SEVERE, consequenceLabel, yearSpan } from '@/lib/utils'
import { Empty, ErrorBox, Filter, Frame, ListHead, ListRow, ListSkeleton, Split, Stat, centre, errText } from './common'

/** One row per centre, a dot per lesson by year (filled = mission lost or injury); dashed arcs join consecutive lessons at
 *  different centres: the references nobody wrote. */
function SiloMap({ lessons }: { lessons: Silo['lessons'] }) {
  const first = (c: string) => Math.min(...lessons.filter((l) => l.center === c).map((l) => l.year))
  const rows = [...new Set(lessons.map((l) => l.center))].sort((a, b) => first(a) - first(b))
  const years = lessons.map((l) => l.year)
  const y0 = Math.min(...years) - 1
  const y1 = Math.max(Math.max(...years) + 1, y0 + 4)
  const W = 860
  const X = (y: number) => 72 + ((y - y0) / (y1 - y0)) * (W - 96)
  const Y = (c: string) => 18 + rows.indexOf(c) * 32
  const H = rows.length * 32 + 34
  const sorted = [...lessons].sort((a, b) => a.year - b.year)
  const seen: Record<string, number> = {}
  const ticks = [...new Set(Array.from({ length: 5 }, (_, i) => Math.round(y0 + ((y1 - y0) * i) / 4)))]
  return (
    <figure className="rounded-xl border border-border p-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${lessons.length} lessons at ${rows.length} centres`}>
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
          return <path key={`${a.number}-${b.number}`} d={`M${X(a.year)},${Y(a.center)} C${X(a.year) + 22},${Y(a.center) - 22} ${X(b.year) - 22},${Y(b.center) - 22} ${X(b.year)},${Y(b.center)}`} fill="none" stroke="var(--muted-foreground)" strokeWidth="1.1" strokeDasharray="3 4" opacity="0.7" />
        })}
        {sorted.map((l) => {
          const k = l.center + l.year
          const dx = (seen[k] = (seen[k] ?? -1) + 1) * 11
          const sev = SEVERE.includes(l.consequence)
          return (
            <a key={l.number} href={href(`/lessons/${l.number}`)} className="cursor-pointer">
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
      <figcaption className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-border pt-3 text-[12px] text-muted-foreground">
        <span>○ a lesson (click to open)</span>
        <span>◉ mission lost or injury</span>
        <span>- - - a reference nobody wrote</span>
      </figcaption>
    </figure>
  )
}

function SiloDetail({ silo }: { silo: Silo }) {
  const linked = silo.links === 0 ? 'Never linked.' : `Linked ${silo.links === 1 ? 'once' : `${silo.links} times`}.`
  const lessons = [...silo.lessons].sort((a, b) => a.year - b.year)
  return (
    <div key={`${silo.component}|${silo.failure_mode}`} className="rise mx-auto w-full max-w-[960px] px-5 py-8 sm:px-10">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone="silo" icon={Unlink}>
          Silo
        </Chip>
        <span className="text-[13px] text-muted-foreground">
          <span className="font-medium text-foreground">{silo.component}</span> · {silo.failure_mode}
        </span>
      </div>
      <h2 className="mt-3 text-[26px] leading-tight font-semibold tracking-[-0.02em] text-balance">
        Learned at {silo.n_centers} centres. {linked}
      </h2>
      <p className="mt-2 max-w-[68ch] text-[14.5px] leading-relaxed text-pretty text-muted-foreground">
        {silo.n_lessons} lessons about “{silo.component}” and {silo.failure_mode.toLowerCase()}, written at {silo.centers.map(centre).slice(0, 4).join(', ')}
        {silo.centers.length > 4 ? ` and ${silo.centers.length - 4} more` : ''} between {yearSpan(silo.first, silo.last)}. {silo.links === 0 ? 'None of them cites a lesson from another centre.' : `Only ${silo.links} of them cite${silo.links === 1 ? 's' : ''} another centre.`}
      </p>
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Centres" value={silo.n_centers} />
        <Stat label="Lessons" value={silo.n_lessons} />
        <Stat label="Years" value={yearSpan(silo.first, silo.last)} />
        <Stat label="Cross-references" value={silo.links} hint="between centres" />
      </div>
      <h3 className="mt-9 mb-3 text-[13px] font-medium text-muted-foreground">Who learned it, and when</h3>
      <SiloMap lessons={silo.lessons} />
      <h3 className="mt-9 mb-2 text-[13px] font-medium text-muted-foreground">
        The lessons{silo.lessons.length < silo.n_lessons && ` (first ${silo.lessons.length} of ${silo.n_lessons})`}
      </h3>
      <ul className="divide-y divide-border rounded-xl border border-border">
        {lessons.map((l) => (
          <li key={l.number}>
            <a href={href(`/lessons/${l.number}`)} className="flex items-center gap-4 px-4 py-3 hover:bg-accent/60">
              <span className="w-12 shrink-0 font-mono text-[12.5px] text-muted-foreground tabular-nums">{l.year}</span>
              <span className="w-14 shrink-0 font-mono text-[12.5px] text-fg-2">{l.center}</span>
              <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{l.title}</span>
              {SEVERE.includes(l.consequence) && <Chip tone="loss">{consequenceLabel(l.consequence)}</Chip>}
              <span className="hidden w-[78px] shrink-0 text-right font-mono text-[12px] text-muted-foreground sm:block">LLIS-{l.number}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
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
  const silos = data?.silos ?? []
  const silo = silos[index] ?? silos[0]
  const list = (
    <>
      <ListHead title="Silos" description="The same component failing the same way at three or more NASA centres, with no lesson citing another.">
        <Filter value={component} placeholder="Filter: connector, battery, valve" onSubmit={(c) => go('/silos', { c })} />
      </ListHead>
      {error && <ErrorBox message={error} retry={load} />}
      {!data && !error && <ListSkeleton />}
      {data && !silos.length && <p className="px-5 py-8 text-[14px] text-muted-foreground">No silo for “{component}”. Try a broader word, such as “valve”.</p>}
      <ul className="space-y-px p-2">
        {silos.map((s, i) => (
          <ListRow key={`${s.component}|${s.failure_mode}`} selected={s === silo} onSelect={() => go('/silos', { c: component, i }, true)}>
            <span className="flex items-start gap-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{s.component}</span>
                <span className="block truncate text-[13px] text-muted-foreground">{s.failure_mode}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-[15px] font-semibold tabular-nums">{s.n_centers}</span>
                <span className="block text-[11.5px] text-muted-foreground">centres</span>
              </span>
            </span>
            <span className="mt-1.5 block font-mono text-[11.5px] text-muted-foreground">
              {s.n_lessons} lessons · {yearSpan(s.first, s.last)} · {s.links} link{s.links === 1 ? '' : 's'}
            </span>
          </ListRow>
        ))}
      </ul>
    </>
  )
  return (
    <Frame section={section} onSearch={onSearch} crumbs={[{ label: 'Silos' }]} queries={data?.queries ?? []} status={data ? ` · ${silos.length} silos` : ''}>
      <Split list={list} detail={silo ? <SiloDetail silo={silo} /> : <Empty icon={<Unlink className="size-6" />} title={data ? 'Nothing to show' : 'Loading silos…'} />} />
    </Frame>
  )
}
