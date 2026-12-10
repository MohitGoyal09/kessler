import { useEffect, useMemo, useRef, useState } from 'react'

type LessonRow = [number: string, year: number, centre: string, severe: 0 | 1]

/**
 * Every lesson as one cell, in order of year, on the colour field. The 16 real REFERENCES edges are drawn as arcs
 * whose length follows scroll progress through the section: the whole archive, and how little of it is linked.
 */
export function LinkGrid({ lessons, refs }: { lessons: LessonRow[]; refs: [string, string][] }) {
  const box = useRef<HTMLDivElement>(null)
  const [progress, setProgress] = useState(0)
  const [cols, setCols] = useState(73)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const fit = () => setCols(el.clientWidth < 560 ? 37 : el.clientWidth < 900 ? 53 : 73)
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    if (reduce) {
      setProgress(1)
      return () => ro.disconnect()
    }
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect()
        const vh = window.innerHeight
        setProgress(Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.25))))
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true, capture: true })
    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll, { capture: true })
    }
  }, [])
  const index = useMemo(() => new Map(lessons.map((l, i) => [l[0], i])), [lessons])
  const linked = useMemo(() => new Set(refs.flat()), [refs])
  const CELL = 11
  const rows = Math.ceil(lessons.length / cols)
  const at = (n: string) => {
    const i = index.get(n) ?? 0
    return { x: (i % cols) * CELL + 4, y: Math.floor(i / cols) * CELL + 4 }
  }
  return (
    <div ref={box} className="w-full">
      <svg viewBox={`0 0 ${cols * CELL} ${rows * CELL}`} className="w-full" role="img" aria-label={`${lessons.length} lessons as cells; ${refs.length} links between them`}>
        {lessons.map((l, i) => (
          <rect
            key={l[0]}
            x={(i % cols) * CELL}
            y={Math.floor(i / cols) * CELL}
            width={8}
            height={8}
            rx={1.5}
            fill="#04161b"
            opacity={linked.has(l[0]) ? 1 : l[3] ? 0.5 : 0.22}
          />
        ))}
        {refs.map(([a, b], k) => {
          const p = at(a)
          const q = at(b)
          const lift = Math.max(24, Math.abs(q.x - p.x) * 0.35 + Math.abs(q.y - p.y) * 0.2)
          const d = `M${p.x},${p.y} C${p.x},${p.y - lift} ${q.x},${q.y - lift} ${q.x},${q.y}`
          // Arcs start one after another as the section scrolls through.
          const t = Math.min(1, Math.max(0, progress * 1.5 - k * 0.035))
          return <path key={`${a}-${b}`} d={d} fill="none" stroke="#04161b" strokeWidth={2} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - t} />
        })}
      </svg>
    </div>
  )
}
