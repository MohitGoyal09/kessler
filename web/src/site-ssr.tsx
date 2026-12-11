import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Landing } from '@/landing/Landing'

/** Prerender entry: the landing as static HTML, so the H1 and copy paint before any JS (scripts/prerender.mjs). */
export function render(): string {
  return renderToString(
    <StrictMode>
      <TooltipProvider delayDuration={300}>
        <Landing />
      </TooltipProvider>
    </StrictMode>,
  )
}
