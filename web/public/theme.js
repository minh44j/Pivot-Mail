// The theme (Settings, Theme) before the page is drawn, so there is no flash of the wrong one: Night unless the person chose another.
// The themes and which are always light or dark: src/themes.ts (keep the two the same). A separate file (not inline) so the site's
// security policy can forbid inline scripts entirely.
try {
  var root = document.documentElement
  var known = { night: ['#0b0c24'], graphite: ['#0d0e10', 'dark'], pearl: ['#e4e9f0', 'light'], emerald: ['#04201c'] }
  var h = localStorage.getItem('pm.home')
  var home = h ? h !== '0' : localStorage.getItem('pm.lastuser')
  if (home) root.dataset.home = '' // signed in here before: a phone opens on the colour of the home screen
  var look = home ? localStorage.getItem('pm.look') : null // nobody signed in: the homepage is Night
  if (!Object.prototype.hasOwnProperty.call(known, look)) look = 'night'
  root.dataset.look = look
  root.dataset.theme = known[look][1] || (localStorage.getItem('pm.theme') === 'dark' ? 'dark' : 'light')
  if (look !== 'night') document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.content = known[look][0] })
} catch {
  document.documentElement.dataset.theme = 'light'
}
