import { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { api, type LessonDetail } from '@/lib/api'
import { CENTER_NAMES, LLIS_RE, SEVERE, consequenceLabel } from '@/lib/utils'

const CITE = 'cite:'
const cache = new Map<string, Promise<LessonDetail>>()
const lessonOnce = (n: string) => {
  if (!cache.has(n)) cache.set(n, api.lesson(n))
  return cache.get(n)!
}

/** Turn every LLIS-<number> into a markdown link the renderer shows as a clickable lesson chip. */
function linkCitations(md: string) {
  return md.replace(LLIS_RE, (_m, n: string) => `[LLIS-${n}](${CITE}${n})`)
}

// Only our own chip links and plain web links survive; anything else is dropped.
const safeUrl = (url: string) => (url.startsWith(CITE) || /^https?:\/\//.test(url) ? url : '')

/** Hover or focus a citation to preview the lesson before opening it. */
function Preview({ n }: { n: string }) {
  const [d, setD] = useState<LessonDetail | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    lessonOnce(n).then(setD, () => setFailed(true))
  }, [n])
  if (failed) return <p className="text-[13px] text-muted-foreground">Could not load LLIS-{n}.</p>
  if (!d) return <p className="text-[13px] text-muted-foreground">Loading LLIS-{n}…</p>
  const l = d.lesson
  return (
    <div>
      <div className="font-mono text-[12px] text-muted-foreground">
        LLIS-{l.number} · {CENTER_NAMES[l.center] ?? l.center} · {l.year}
      </div>
      <div className="mt-1 text-[14px] leading-snug font-medium">{l.title}</div>
      {l.consequence && <div className={`mt-1.5 text-[12.5px] ${SEVERE.includes(l.consequence) ? 'text-risk' : 'text-muted-foreground'}`}>{consequenceLabel(l.consequence)}</div>}
      {l.risk && <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-fg-2">{l.risk}</p>}
      <div className="mt-2 text-[12px] text-muted-foreground">Click to open the lesson</div>
    </div>
  )
}

export function Answer({ text, onCite }: { text: string; onCite: (citation: string) => void }) {
  return (
    <div className="prose-answer">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={safeUrl}
        // Model output never renders images: an injected image URL could leak data when the browser fetches it.
        disallowedElements={['img']}
        unwrapDisallowed
        components={{
          a: ({ href, children }) => {
            if (href?.startsWith(CITE)) {
              const n = decodeURIComponent(href.slice(CITE.length))
              return (
                <HoverCard openDelay={250} closeDelay={80}>
                  <HoverCardTrigger asChild>
                    <button
                      type="button"
                      onClick={() => onCite(n)}
                      className="press mx-0.5 inline-flex translate-y-[-1px] items-center rounded-[5px] border border-border bg-muted px-1 align-baseline font-mono text-[12.5px] text-foreground hover:border-border-strong hover:bg-accent"
                    >
                      {children}
                    </button>
                  </HoverCardTrigger>
                  <HoverCardContent side="top" align="start" className="w-80">
                    <Preview n={n} />
                  </HoverCardContent>
                </HoverCard>
              )
            }
            return (
              <a href={href} target="_blank" rel="noreferrer" className="underline decoration-border-strong underline-offset-2 hover:decoration-foreground">
                {children}
              </a>
            )
          },
        }}
      >
        {linkCitations(text)}
      </ReactMarkdown>
    </div>
  )
}
