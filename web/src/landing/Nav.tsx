import { ArrowRight } from 'lucide-react'
import { motion, useMotionValueEvent, useScroll } from 'motion/react'
import { useState } from 'react'
import { KesslerMark } from '@/components/brand/KesslerMark'
import { href } from '@/lib/router'
import { cn } from '@/lib/utils'

const LINKS = [
  ['How it works', '#how'],
  ['Silos', '#silos'],
  ['Ask', '#ask'],
  ['Graph', '#graph'],
  ['Eval', '#eval'],
] as const

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.4-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  )
}

/** Floating navigation (pattern: Modal's pill nav; landing-page-craft §19 resizable pill): a full-width transparent bar
 *  at the top that tightens into a centred, blurred pill once the page scrolls. */
export function Nav({ repo }: { repo: string }) {
  const { scrollY } = useScroll()
  const [pill, setPill] = useState(false)
  useMotionValueEvent(scrollY, 'change', (y) => setPill(y > 40))
  return (
    <header className="fixed inset-x-0 top-0 z-40 flex justify-center px-3 pt-3">
      <motion.nav
        aria-label="Main"
        layout
        transition={{ type: 'spring', stiffness: 260, damping: 32 }}
        className={cn(
          'flex h-14 w-full items-center gap-6 rounded-full px-3 pl-5 transition-[background-color,border-color,box-shadow] duration-300',
          pill ? 'max-w-[880px] border border-white/12 bg-[#0b0d10]/75 shadow-[0_12px_40px_-16px_rgba(0,0,0,0.8)] backdrop-blur-xl' : 'max-w-[1320px] border border-transparent',
        )}
      >
        <a href={href('/')} className="flex items-center gap-2 text-[17px] font-semibold tracking-[-0.02em]" aria-label="Kessler home">
          <KesslerMark className="size-7" />
          Kessler
        </a>
        <div className="mx-auto hidden items-center gap-1 md:flex">
          {LINKS.map(([label, to]) => (
            <a key={to} href={to} className="rounded-full px-3 py-1.5 text-[14px] text-white/65 transition-colors hover:bg-white/8 hover:text-white">
              {label}
            </a>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-1.5 md:ml-0">
          <a href={repo} aria-label="Source on GitHub" className="grid size-10 place-items-center rounded-full text-white/70 hover:bg-white/8 hover:text-white">
            <GitHubIcon className="size-[18px]" />
          </a>
          <a href={href('/new')} className="press inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[14px] font-medium text-black hover:bg-white/90">
            Open the app <ArrowRight className="size-4" />
          </a>
        </div>
      </motion.nav>
    </header>
  )
}
