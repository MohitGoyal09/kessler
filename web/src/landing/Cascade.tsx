import { useEffect, useRef } from 'react'

type LessonRow = [number: string, year: number, centre: string, severe: 0 | 1]

interface Particle {
  n: string
  c: string
  y: number
  severe: boolean
  r: number // orbit radius, by year: older lessons on inner rings
  a: number // angle
  w: number // angular speed
  flash: number // 0..1 hit glow
}
interface Fragment {
  x: number
  y: number
  vx: number
  vy: number
  life: number
}
interface Label {
  text: string
  x: number
  y: number
  life: number
}

const hash = (s: string) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7)

/**
 * The Kessler cascade, drawn with the real record: one particle per NASA lesson (2,117), on orbital rings by year.
 * Every few seconds a lesson is struck; its fragments hit the nearest neighbours, which flash and shed fragments in
 * turn, up to three hops. Lessons that recorded a loss of mission or injury are red. Pauses off screen; under reduced
 * motion it draws one still frame.
 */
export function Cascade({ lessons, className, targets, onStrike }: {
  lessons: LessonRow[]
  className?: string
  /** Lessons to strike first, in turn, when they are in view (real recurrences); others are random. */
  targets?: string[]
  onStrike?: (e: { n: string; x: number; y: number }) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const onStrikeRef = useRef(onStrike)
  onStrikeRef.current = onStrike
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const y0 = Math.min(...lessons.map((l) => l[1] || 9999))
    const y1 = Math.max(...lessons.map((l) => l[1]))
    let W = 0
    let H = 0
    let cx = 0
    let cy = 0
    let R = 0
    const ps: Particle[] = lessons.map(([n, y, c, s]) => {
      const h = hash(n)
      const t = ((y || y0) - y0) / Math.max(1, y1 - y0)
      return { n, c, y, severe: s === 1, r: 0.34 + t * 0.66 + ((h % 100) / 100) * 0.05, a: ((h % 3600) / 3600) * Math.PI * 2, w: 0, flash: 0 }
    })
    ps.forEach((p) => (p.w = (0.018 + 0.05 / (p.r * p.r)) * 0.06 * ((hash(p.n) % 2) * 0.4 + 0.8)))
    const timers: number[] = []
    let frags: Fragment[] = []
    let labels: Label[] = []
    const pos = (p: Particle) => ({ x: cx + Math.cos(p.a) * p.r * R, y: cy + Math.sin(p.a) * p.r * R * 0.38 })

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      W = canvas.clientWidth
      H = canvas.clientHeight
      canvas.width = W * dpr
      canvas.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const wide = W > 900
      cx = wide ? W * 0.62 : W * 0.5
      cy = wide ? H * 0.42 : H * 0.3
      R = wide ? Math.min(W * 0.62, H * 1.3) : W * 0.95
    }

    // One strike: the particle flashes, leaves a label with its real lesson number, and sheds fragments that seek the
    // three nearest particles, which then strike in turn (depth-limited).
    const strike = (p: Particle, depth: number) => {
      p.flash = 1
      const { x, y } = pos(p)
      if (depth >= 3) return
      const near = ps
        .filter((q) => q !== p && q.flash < 0.2)
        .map((q) => {
          const b = pos(q)
          return { q, d: (b.x - x) ** 2 + (b.y - y) ** 2 }
        })
        .sort((u, v) => u.d - v.d)
        .slice(0, 2 + (depth === 0 ? 1 : 0))
      for (const { q } of near) {
        const b = pos(q)
        const steps = 38
        frags.push({ x, y, vx: (b.x - x) / steps, vy: (b.y - y) / steps, life: steps })
        timers.push(window.setTimeout(() => strike(q, depth + 1), steps * 16))
        if (timers.length > 60) timers.splice(0, 30)
      }
      for (let i = 0; i < 6; i++) {
        const ang = Math.random() * Math.PI * 2
        frags.push({ x, y, vx: Math.cos(ang) * 1.4, vy: Math.sin(ang) * 0.7, life: 26 })
      }
    }

    const draw = () => {
      ctx.clearRect(0, 0, W, H)
      // Orbital rings, one per decade, as a faint frame of reference.
      ctx.strokeStyle = 'rgba(255,255,255,0.08)'
      ctx.lineWidth = 1
      for (let k = 0; k <= 5; k++) {
        const r = (0.34 + (k / 5) * 0.66) * R
        ctx.beginPath()
        ctx.ellipse(cx, cy, r, r * 0.38, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      for (const p of ps) {
        const { x, y } = pos(p)
        if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue
        const front = Math.sin(p.a) > 0 // lower half of the ellipse reads as nearer
        const base = p.severe ? 'rgba(255,110,84,' : 'rgba(250,250,250,'
        const alpha = (front ? 0.8 : 0.42) + p.flash * 0.2
        ctx.fillStyle = base + alpha + ')'
        const s = (front ? 2.1 : 1.4) + (p.severe ? 0.6 : 0) + p.flash * 3
        ctx.fillRect(x - s / 2, y - s / 2, s, s)
        if (p.flash > 0.05) {
          ctx.strokeStyle = `rgba(255,106,77,${p.flash * 0.8})`
          ctx.beginPath()
          ctx.arc(x, y, 4 + (1 - p.flash) * 18, 0, Math.PI * 2)
          ctx.stroke()
        }
      }
      ctx.fillStyle = 'rgba(255,170,150,0.9)'
      for (const f of frags) ctx.fillRect(f.x - 0.8, f.y - 0.8, 1.6, 1.6)
      ctx.font = '11px "JetBrains Mono", ui-monospace, monospace'
      for (const l of labels) {
        ctx.fillStyle = `rgba(250,250,250,${Math.min(1, l.life * 1.6) * 0.85})`
        ctx.fillText(l.text, l.x + 10, l.y - 8)
      }
    }

    let raf = 0
    let visible = true
    let last = performance.now()
    let nextStrike = 1400
    let turn = 0
    const targetPs = (targets ?? []).map((n) => ps.find((p) => p.n === n)).filter((p): p is Particle => !!p)
    const tick = (t: number) => {
      const dt = Math.min(50, t - last)
      last = t
      for (const p of ps) {
        p.a += p.w * (dt / 16)
        p.flash = Math.max(0, p.flash - dt / 1400)
      }
      frags = frags.filter((f) => ((f.x += f.vx), (f.y += f.vy), (f.life -= dt / 16), f.life > 0))
      labels = labels.filter((l) => (l.life -= dt / 3200) > 0)
      nextStrike -= dt
      if (nextStrike <= 0) {
        const inView = (p: Particle, pad: number) => {
          const { x, y } = pos(p)
          return x > W * (W > 900 ? 0.5 : 0.08) && x < W - pad && y > 90 && y < H * (W > 900 ? 0.72 : 0.5)
        }
        let start: Particle | undefined
        for (let k = 0; k < targetPs.length && !start; k++) {
          const p = targetPs[(turn + k) % targetPs.length]
          if (inView(p, 300)) {
            start = p
            turn = (turn + k + 1) % targetPs.length
          }
        }
        if (start) {
          const { x, y } = pos(start)
          onStrikeRef.current?.({ n: start.n, x, y })
        } else {
          const candidates = ps.filter((p) => inView(p, 40))
          start = candidates[Math.floor(Math.random() * candidates.length)]
        }
        if (start) strike(start, 0)
        nextStrike = 4200
      }
      draw()
      if (visible) raf = requestAnimationFrame(tick)
    }

    resize()
    if (reduce) {
      draw()
    } else {
      raf = requestAnimationFrame(tick)
    }
    const ro = new ResizeObserver(() => (resize(), reduce && draw()))
    ro.observe(canvas)
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && !reduce) {
        last = performance.now()
        cancelAnimationFrame(raf)
        raf = requestAnimationFrame(tick)
      }
    })
    io.observe(canvas)
    return () => {
      cancelAnimationFrame(raf)
      timers.forEach(clearTimeout)
      ro.disconnect()
      io.disconnect()
    }
  }, [lessons, targets])
  return <canvas ref={ref} className={className} aria-hidden />
}
