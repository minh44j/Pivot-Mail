// The theme (Settings, Theme) before the page is drawn, so there is no flash of the wrong one: Pearl unless the person chose another (or had dark mail in Night).
// The themes: src/themes.ts (keep the two the same). [ground, ground with dark mail, what it starts as when it remembers its own choice] A separate file (not inline) so the site's
// security policy can forbid inline scripts entirely.
try {
  var root = document.documentElement
  var known = { night: ['#0b0c24'], graphite: ['#0d0e10', '', 'dark'], pearl: ['#e4e9f0', '#222a37', 'light'], emerald: ['#04201c'] }
  var h = localStorage.getItem('pm.home')
  var home = h ? h !== '0' : localStorage.getItem('pm.lastuser')
  if (home) root.dataset.home = '' // signed in here before: a phone opens on the colour of the home screen
  var out = !home && !/PivotMailDesktop/.test(navigator.userAgent) // nobody signed in: the homepage and the sign-in page are plain white
  if (out) root.setAttribute('data-out', '')
  var look = home ? localStorage.getItem('pm.look') : null
  if (!Object.prototype.hasOwnProperty.call(known, look)) look = home && localStorage.getItem('pm.theme') === 'dark' ? 'night' : 'pearl'
  root.dataset.look = look
  var own = known[look][2]
  var shade = localStorage.getItem(own ? 'pm.theme.' + look : 'pm.theme')
  root.dataset.theme = out ? 'light' : shade === 'dark' || shade === 'light' ? shade : own || 'light'
  document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.content = out ? '#ffffff' : (root.dataset.theme === 'dark' && known[look][1]) || known[look][0] })
} catch {
  document.documentElement.dataset.theme = 'light'
}
