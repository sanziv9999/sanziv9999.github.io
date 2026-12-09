import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { applyMode, readStoredMode } from './hooks/useSuitMode'
import { loadIron } from './iron/loadIron'

// Apply the saved mode before first paint; start fetching Iron mode early.
const savedMode = readStoredMode()
applyMode(savedMode)
if (savedMode === 'iron') loadIron().catch(() => {})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
