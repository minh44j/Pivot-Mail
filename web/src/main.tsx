import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist/index.css'
import './index.css'
import './look.css'
import App from './App.tsx'
import { installModalFocus } from './modalfocus'
import { registerShell } from './shell'

installModalFocus()
registerShell()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
