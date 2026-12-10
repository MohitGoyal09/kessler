import { useEffect, useState } from 'react'

export interface Route {
  path: string[]
  query: URLSearchParams
}

function parse(): Route {
  const raw = window.location.hash.replace(/^#/, '') || '/'
  const [p, q = ''] = raw.split('?')
  return { path: p.split('/').filter(Boolean), query: new URLSearchParams(q) }
}

/** Hash routes, so the static build served by FastAPI needs no server-side routes. Reload, Back and shared links work. */
export function useRoute(): Route {
  const [route, setRoute] = useState(parse)
  useEffect(() => {
    const on = () => setRoute(parse())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

export function href(path: string, query?: Record<string, string | number | null | undefined>): string {
  const q = new URLSearchParams(Object.entries(query ?? {}).filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => [k, String(v)])).toString()
  return `#${path}${q ? `?${q}` : ''}`
}

export function go(path: string, query?: Record<string, string | number | null | undefined>, replace = false): void {
  const target = href(path, query)
  if (replace) window.history.replaceState(null, '', target)
  else window.location.hash = target.slice(1)
  if (replace) window.dispatchEvent(new HashChangeEvent('hashchange'))
}
