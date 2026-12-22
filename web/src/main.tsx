import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist/index.css'
import './index.css'
import './look.css'
import App from './App.tsx'
import { installMenuKeys } from './menukeys'
import { installModalFocus } from './modalfocus'
import { registerShell } from './shell'

installModalFocus()
installMenuKeys()
registerShell()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
