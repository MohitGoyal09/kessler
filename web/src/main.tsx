import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// The project was renamed from Hindsight to Kessler: carry saved runs, chats and settings over once.
try {
  for (const k of ['runs', 'chats', 'theme', 'sidebar']) {
    const old = localStorage.getItem(`hindsight-${k}`)
    if (old !== null && localStorage.getItem(`kessler-${k}`) === null) localStorage.setItem(`kessler-${k}`, old)
  }
} catch {
  /* storage blocked: nothing to carry over */
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
