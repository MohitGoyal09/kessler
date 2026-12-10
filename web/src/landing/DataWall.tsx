import { useEffect, useRef, useState } from 'react'
import { CENTER_NAMES, shorten } from '@/lib/utils'

type LessonRow = [string, number, string, 0 | 1]
type SiloLesson = { number: string; center: string; year: number; title: string }

const Y0 = 1972
const Y1 = 2025
const SPAN = Y1 - Y0 + 1
// Perspective of the tilted plane: depth from the nearest row (1) to the farthest (FAR).
const FAR = 3.4
const NEAR_Y = 0.8 // nearest row, as a share of the canvas height
const FAR_Y = 0.1
const SPREAD = 1.18 // nearest row's width, as a share of the canvas width (bleeds off both edges)
// One loop (ms): the silo lights in date order, links that never existed are drawn, then it fades.
const LIGHT_FROM = 900
const LIGHT_MS = 6200
const HOLD_TO = 11200
const LOOP = 12400
const CYAN = '76,201,228'

type Dot = { u: number; v: number; silo: number } // silo = order in the silo, or -1

/** Lays the lessons out: one row per centre (biggest nearest), x by year, same-year lessons stacked. */
function layout(lessons: LessonRow[], silo: SiloLesson[]) {
  const counts = new Map<string, number>()
  for (const l of lessons) counts.set(l[2], (counts.get(l[2]) ?? 0) + 1)
  const rows = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c).filter((c) => (counts.get(c) ?? 0) > 1)
  const order = new Map(silo.map((l, i) => [l.number, i]))
  const cell = new Map<string, number>()
  const dots: Dot[] = []
  for (const [n, year, centre] of lessons) {
    const r = rows.indexOf(centre)
    if (!year || r < 0) continue
    const key = `${centre}:${year}`
    const k = cell.get(key) ?? 0
    cell.set(key, k + 1)
    const u = (year - Y0 + 0.5 + ((k % 4) - 1.5) * 0.2) / SPAN
    const v = (r + Math.floor(k / 4) * 0.09) / (rows.length - 1)
    dots.push({ u, v, silo: order.get(n) ?? -1 })
  }
  return { rows, dots }
}

/**
 * The hero image: every NASA lesson as a dot on a tilted timeline (1972 to 2025, one row per centre).
 * One real silo lights up lesson by lesson; a caption names each one; then the links that were never
 * written are drawn between them.
 */
export function DataWall({ lessons, silo, className }: { lessons: LessonRow[]; silo: SiloLesson[]; className?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [cap, setCap] = useState<{ x: number; y: number; i: number } | null>(null)

  useEffect(() => {
    const el = canvas.current, wrap = box.current
    if (!el || !wrap) return
    const ctx = el.getContext('2d')
    if (!ctx) return
    const sorted = [...silo].sort((a, b) => a.year - b.year)
    const { rows, dots } = layout(lessons, sorted)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0, h = 0, raf = 0, visible = true, start = performance.now(), lastCap = -2

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = wrap.clientWidth
      h = wrap.clientHeight
      el.width = w * dpr
      el.height = h * dpr
      el.style.width = `${w}px`
      el.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    // Real perspective: x shrinks and y rises with depth z = 1..FAR.
    const b = ((NEAR_Y - FAR_Y) / (1 - 1 / FAR))
    const a = NEAR_Y - b
    const project = (u: number, v: number) => {
      const z = 1 + v * (FAR - 1)
      const spread = w < 640 ? 2.3 : SPREAD
      return { x: w * 0.5 + ((u - 0.5) * w * spread) / z, y: h * (a + b / z), s: 1 / z }
    }
    const pts = dots.map((d) => ({ ...d, ...project(d.u, d.v) }))
    const siloPts = sorted.map((_, i) => pts.find((p) => p.silo === i)!).filter(Boolean)

    const draw = (now: number) => {
      const t = reduce ? HOLD_TO - 1 : (now - start) % LOOP
      const lit = t < LIGHT_FROM ? 0 : Math.min(siloPts.length, Math.floor(((t - LIGHT_FROM) / LIGHT_MS) * siloPts.length) + 1)
      const fade = t > HOLD_TO ? 1 - (t - HOLD_TO) / (LOOP - HOLD_TO) : 1
      ctx.clearRect(0, 0, w, h)

      // Year ticks along the nearest edge
      ctx.font = '500 11px Instrument Sans, system-ui'
      ctx.textAlign = 'center'
      for (let y = 1975; y <= Y1; y += 10) {
        const p = project((y - Y0 + 0.5) / SPAN, 0)
        ctx.fillStyle = 'rgba(255,255,255,0.32)'
        ctx.fillText(String(y), p.x, p.y + 20)
        const q = project((y - Y0 + 0.5) / SPAN, 1)
        ctx.strokeStyle = 'rgba(255,255,255,0.05)'
        ctx.beginPath()
        ctx.moveTo(p.x, p.y + 8)
        ctx.lineTo(q.x, q.y)
        ctx.stroke()
      }
      // Centre names at the row starts
      ctx.textAlign = 'right'
      rows.forEach((c, r) => {
        if (w < 640) return
        const p = project(0, r / (rows.length - 1))
        p.x = Math.max(p.x, 96)
        ctx.fillStyle = `rgba(255,255,255,${0.12 + 0.2 * p.s})`
        ctx.font = `500 ${Math.round(9 + 4 * p.s)}px Instrument Sans, system-ui`
        ctx.fillText(CENTER_NAMES[c] ?? c, p.x - 10, p.y + 4)
      })

      // Every lesson
      for (const p of pts) {
        const on = p.silo >= 0 && p.silo < lit
        if (on) continue
        const r = 0.7 + 2.1 * p.s
        ctx.fillStyle = `rgba(255,255,255,${0.16 + 0.34 * p.s})`
        ctx.fillRect(p.x - r / 2, p.y - r / 2, r, r)
      }

      // The links nobody wrote: dashed lines between consecutive silo lessons once all are lit
      if (lit >= siloPts.length && t < LOOP) {
        const k = Math.min(1, (t - LIGHT_FROM - LIGHT_MS) / 1400)
        ctx.setLineDash([3, 5])
        ctx.strokeStyle = `rgba(${CYAN},${0.35 * fade})`
        ctx.lineWidth = 1
        ctx.beginPath()
        const n = Math.max(1, Math.floor(k * (siloPts.length - 1)))
        for (let i = 0; i <= n; i++) {
          const p = siloPts[i]
          if (i === 0) ctx.moveTo(p.x, p.y)
          else ctx.lineTo(p.x, p.y)
        }
        ctx.stroke()
        ctx.setLineDash([])
      }

      // The silo, lit in date order
      for (let i = 0; i < lit; i++) {
        const p = siloPts[i]
        const age = Math.min(1, (t - LIGHT_FROM - (i / siloPts.length) * LIGHT_MS) / 500)
        const r = 2 + 3.4 * p.s
        ctx.fillStyle = `rgba(${CYAN},${(0.18 * (1 - age) + 0.1) * fade})`
        ctx.beginPath()
        ctx.arc(p.x, p.y, r * (2.6 - age), 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = `rgba(${CYAN},${fade})`
        ctx.beginPath()
        ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2)
        ctx.fill()
      }

      const ci = lit >= siloPts.length && t > LIGHT_FROM + LIGHT_MS + 300 ? -1 : lit - 1
      if (ci !== lastCap) {
        lastCap = ci
        const p = ci >= 0 ? siloPts[ci] : null
        setCap(p ? { x: p.x, y: p.y, i: ci } : ci === -1 && lit > 0 && t < HOLD_TO ? { x: 0, y: 0, i: -1 } : null)
      }
      if (t > HOLD_TO && lastCap !== -3) {
        lastCap = -3
        setCap(null)
      }
      if (!reduce && visible) raf = requestAnimationFrame(draw)
    }

    resize()
    const ro = new ResizeObserver(() => {
      resize()
      pts.splice(0, pts.length, ...dots.map((d) => ({ ...d, ...project(d.u, d.v) })))
      siloPts.splice(0, siloPts.length, ...sorted.map((_, i) => pts.find((p) => p.silo === i)!).filter(Boolean))
      if (reduce) draw(performance.now())
    })
    ro.observe(wrap)
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      cancelAnimationFrame(raf)
      if (visible) raf = requestAnimationFrame(draw)
    })
    io.observe(wrap)
    start = performance.now()
    raf = requestAnimationFrame(draw)
    return () => (cancelAnimationFrame(raf), ro.disconnect(), io.disconnect())
  }, [lessons, silo])

  const sorted = [...silo].sort((a, b) => a.year - b.year)
  const l = cap && cap.i >= 0 ? sorted[cap.i] : null
  const left = cap ? Math.max(12, Math.min(cap.x + 14, (box.current?.clientWidth ?? 0) - 312)) : 0
  return (
    <div ref={box} className={className} aria-hidden>
      <canvas ref={canvas} className="absolute inset-0" />
      {l && (
        <div className="pointer-events-none absolute w-[300px] rounded-xl border border-[#4cc9e4]/35 bg-[#050608]/90 px-3.5 py-2.5 shadow-[0_16px_40px_rgba(0,0,0,0.6)] backdrop-blur-sm" style={{ left, top: Math.max(8, cap!.y - 76) }}>
          <div className="font-mono text-[11.5px] text-[#4cc9e4]">
            LLIS-{l.number} · {CENTER_NAMES[l.center] ?? l.center} · {l.year}
          </div>
          <div className="mt-1 text-[13px] leading-[1.35] text-white/85">{shorten(l.title, 70)}</div>
        </div>
      )}
      {cap && cap.i === -1 && (
        <div className="pointer-events-none absolute top-[14%] right-[6%] rounded-xl border border-[#4cc9e4]/35 bg-[#050608]/90 px-4 py-3 text-[13px] text-white/80 backdrop-blur-sm">
          <span className="font-medium text-white">Valve, hazardous energy.</span> {silo.length} lessons · {new Set(silo.map((s) => s.center)).size} centres ·{' '}
          <span className="text-[#4cc9e4]">0 cross-references</span>
        </div>
      )}
    </div>
  )
}
