import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Landing } from '@/landing/Landing'

// The public landing page, built on its own (npm run build:site): static, no API, no routing into the app.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TooltipProvider delayDuration={300}>
      <Landing />
    </TooltipProvider>
  </StrictMode>,
)
