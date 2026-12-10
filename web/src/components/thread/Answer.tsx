import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { LLIS_RE } from '../../lib/utils'

const CITE = 'cite:'

/** Turn every LLIS-<number> into a markdown link the renderer shows as a clickable lesson chip. */
function linkCitations(md: string) {
  return md.replace(LLIS_RE, (_m, n: string) => `[LLIS-${n}](${CITE}${n})`)
}

// Only our own chip links and plain web links survive; anything else is dropped.
const safeUrl = (url: string) => (url.startsWith(CITE) || /^https?:\/\//.test(url) ? url : '')

interface Props {
  text: string
  onCite: (citation: string) => void
}

export function Answer({ text, onCite }: Props) {
  return (
    <div className="prose-answer">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={safeUrl}
        // Model output never renders images: an injected image URL could leak data when the browser fetches it.
        disallowedElements={['img']}
        unwrapDisallowed
        components={{
          a: ({ href, children }) =>
            href?.startsWith(CITE) ? (
              <button
                type="button"
                onClick={() => onCite(decodeURIComponent(href.slice(CITE.length)))}
                className="press mx-0.5 inline-flex translate-y-[-1px] items-center rounded-md border border-border bg-card px-1.5 py-px align-baseline font-mono text-[13px] text-foreground shadow-card hover:border-link hover:text-link"
                title="Open this lesson"
              >
                {children}
              </button>
            ) : (
              <a href={href} target="_blank" rel="noreferrer" className="underline decoration-border-strong underline-offset-2 hover:decoration-foreground">
                {children}
              </a>
            ),
        }}
      >
        {linkCitations(text)}
      </ReactMarkdown>
    </div>
  )
}
