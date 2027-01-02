import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist/index.css'
import './tokens.css'
import './index.css'
import './look.css'
import './phone/phone.css'
import './desk/desk.css'
import './performance.css'
import './agents.css'
import './filters.css'
import './themes.css'
import App from './App.tsx'
import { Safe } from './Safe'
import { installMenuKeys } from './menukeys'
import { installModalFocus } from './modalfocus'
import { installArabicFont } from './arabicFont'
import { installZoomKeys } from './zoomkeys'
import { installLeaving, installRest } from './motion'
import { registerShell } from './shell'
import { installSheetDrag } from './phone/drag'
import { installPhoneViewport } from './phone/viewport'

installModalFocus()
installMenuKeys()
installLeaving()
installRest()
installSheetDrag()
installZoomKeys()
installArabicFont()
installPhoneViewport()
registerShell()

// How wide a scroll bar is here (0 on a Mac that hides them): the reading pane lines its mails up with the subject by it.
{
  const box = document.createElement('div')
  box.style.cssText = 'position:absolute;visibility:hidden;width:60px;height:60px;overflow:auto;scrollbar-gutter:stable'
  document.body.append(box)
  document.documentElement.style.setProperty('--scrollbar', `${box.offsetWidth - box.clientWidth}px`)
  box.remove()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Safe>
      <App />
    </Safe>
  </StrictMode>,
)
