import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { motion, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'
import { KesslerLogo } from '@/components/brand/KesslerMark'
import { Probe } from '@/components/Probe'

/** Footer: structure ported from Méschac Irung's Tailark footer on 21st.dev (brand column, link groups, bottom row),
 *  set on the dark stage, with a closing call to action and a wordmark that rises as you reach the end. */
export function Footer({ repo }: { repo: string }) {
  const box = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: box, offset: ['start end', 'end end'] })
  const wordY = useTransform(scrollYProgress, [0, 1], ['45%', '0%'])
  const GROUPS: { title: string; links: [string, string, boolean?][] }[] = [
    {
      title: 'Product',
      links: [
        ['The film', '#film'],
        ['How it works', '#how'],
        ['Silos', '#silos'],
        ['Ask the lessons', '#ask'],
        ['Knowledge graph', '#graph'],
        ['Run it locally', '#run'],
      ],
    },
    {
      title: 'Project',
      links: [
        ['Source on GitHub', repo, true],
        ['README', `${repo}#readme`, true],
        ['Eval results', `${repo}/blob/main/eval/RESULTS.md`, true],
        ['The Relate store', `${repo}/tree/main/data`, true],
      ],
    },
    {
      title: 'Sources',
      links: [
        ['NASA Lessons Learned', 'https://llis.nasa.gov', true],
        ['GAO-02-195', 'https://www.gao.gov/products/gao-02-195', true],
        ['NASA OIG IG-12-012', 'https://oig.nasa.gov/docs/IG-12-012.pdf', true],
        ['Relate by Neo4j', 'https://relatedb.ai', true],
      ],
    },
  ]
  return (
    <footer ref={box} data-theme="dark" className="relative overflow-hidden bg-[#050608] text-white">
      <div className="mx-auto max-w-[1320px] px-5 pt-28 sm:px-8">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="max-w-[16ch] text-[clamp(2.4rem,1.4rem+3.4vw,4.5rem)] leading-[0.98] font-semibold tracking-[-0.045em]">
              Read the record <span className="text-white/45">before you add to it.</span>
            </h2>
            <div className="mt-9 flex flex-wrap gap-3">
              <a href="#run" className="press inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-medium text-black hover:bg-white/90">
                Run it locally <ArrowRight className="size-4" />
              </a>
              <a href={repo} className="press inline-flex h-12 items-center gap-2 rounded-full border border-white/20 px-6 text-[15px] font-medium hover:border-white/50">
                Read the code <ArrowUpRight className="size-4" />
              </a>
            </div>
          </div>
          <Probe size={128} className="hidden text-white lg:block" />
        </div>

        <div className="mt-24 grid gap-12 border-t border-white/10 pt-14 md:grid-cols-5">
          <div className="md:col-span-2">
            <a href="#top" className="flex items-center gap-2.5 text-[20px] font-semibold tracking-[-0.02em]">
              <KesslerLogo className="h-7 w-auto" />
            </a>
            <p className="mt-4 max-w-[34ch] text-[14.5px] leading-[1.6] text-white/55">
              A pre-mortem for mission plans, built on 2,117 NASA lessons learned in one Relate graph file. Named after Donald J. Kessler's 1978 cascade.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-3">
            {GROUPS.map((g) => (
              <div key={g.title} className="space-y-3 text-[14px]">
                <div className="font-medium text-white">{g.title}</div>
                {g.links.map(([label, to, ext]) => (
                  <a key={label} href={to} {...(ext ? { target: '_blank', rel: 'noreferrer' } : {})} className="group flex items-center gap-1 text-white/55 transition-colors duration-150 hover:text-white">
                    {label}
                    {ext && <ArrowUpRight className="size-3 opacity-0 transition-opacity group-hover:opacity-100" />}
                  </a>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-16 flex flex-col gap-3 border-t border-white/10 pt-6 pb-10 text-[13px] leading-[1.6] text-white/60 md:flex-row md:items-start md:justify-between md:gap-10">
          <p>
            Designed and built by{' '}
            <a href="https://mohitx.in" className="text-white/80 underline underline-offset-4 hover:text-white">Mohit Goyal</a>
            {' '}for the Relate by Neo4j hackathon.
          </p>
          <p className="max-w-[62ch] md:text-right">
            Lesson data: NASA Lessons Learned Information System, a US Government work. Film: archive photos by NASA; narration is a synthetic voice (ElevenLabs).
          </p>
        </div>
      </div>
      <motion.div aria-hidden style={{ y: wordY }} className="pointer-events-none -mb-[3vw] flex justify-center leading-[0.75] font-semibold tracking-[-0.06em] text-white/[0.06] select-none">
        <span data-word="KESSLER" className="before:content-[attr(data-word)]" style={{ fontSize: 'clamp(5rem, 23vw, 24rem)' }} />
      </motion.div>
    </footer>
  )
}
