import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './index.css'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Landing } from '@/landing/Landing'

// The public landing page, built on its own (npm run build:site): static, no API, no routing into the app.
const root = document.getElementById('root')!
const app = (
  <StrictMode>
    <TooltipProvider delayDuration={300}>
      <Landing />
    </TooltipProvider>
  </StrictMode>
)
// The build prerenders the page into #root (scripts/prerender.mjs); hydrate it. The dev server serves an empty #root.
if (root.hasChildNodes()) hydrateRoot(root, app)
else createRoot(root).render(app)
