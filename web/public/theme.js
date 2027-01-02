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
  var dark = root.dataset.theme === 'dark'
  var first = out ? '#ffffff' : (dark && known[look][1]) || known[look][0]
  root.style.setProperty('--first', first) // the first picture (index.html)
  root.style.setProperty('--first-sheet', dark ? '#19191c' : '#ffffff')
  // An iPhone shows a picture of its own while it opens an app from the Home Screen: plain white if the page names none. It takes the one named
  // at the moment the app is added. Made by audit/tools/launch.py for every iPhone; nobody signed in yet: by the phone's light or dark.
  if (/iPhone|iPod/.test(navigator.userAgent)) {
    var file = '/launch/' + Math.min(screen.width, screen.height) + 'x' + Math.max(screen.width, screen.height) + '-' + devicePixelRatio + '-'
    var launch = function (name, media) {
      var l = document.createElement('link')
      l.rel = 'apple-touch-startup-image'
      if (media) l.media = media
      l.href = file + name + '.png'
      document.head.appendChild(l)
    }
    if (home) launch(look + '-' + (dark ? 'dark' : 'light'))
    else {
      launch('pearl-light', '(prefers-color-scheme: light)')
      launch('night-dark', '(prefers-color-scheme: dark)')
    }
  }
  document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.content = first })
} catch {
  document.documentElement.dataset.theme = 'light'
}

// Never a blank window (Minhaj, 2027-01-01: "installed new app, but its blank"). If the app's own program does not arrive (the line drops
// while it loads) it is fetched again; if it still shows nothing, a button says so. A slow line is left to finish.
;(function () {
  var KEY = 'pm.blank'
  var empty = function () {
    var r = document.getElementById('root')
    return !r || !r.firstChild
  }
  var tries = function () {
    try {
      return Number(sessionStorage.getItem(KEY)) || 0
    } catch {
      return 9 // no storage: no reloading by itself, which could not be counted
    }
  }
  var say = function () {
    if (!empty() || !document.body || document.getElementById('pm-blank')) return
    var box = document.createElement('div')
    box.id = 'pm-blank'
    box.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;gap:14px;align-items:center;justify-content:center;background:var(--first-sheet, #fff);font:15px -apple-system,Segoe UI,sans-serif;color:' + (document.documentElement.dataset.theme === 'dark' ? '#fff' : '#1c1c1e')
    var line = document.createElement('div')
    line.textContent = 'Pivot Mail did not finish opening.'
    var go = document.createElement('button')
    go.type = 'button'
    go.textContent = 'Open again'
    go.style.cssText = 'border:0;border-radius:22px;padding:12px 26px;background:#0b0b0d;color:#fff;font:600 15px inherit;cursor:pointer'
    go.addEventListener('click', function () { location.reload() })
    box.appendChild(line)
    box.appendChild(go)
    document.body.appendChild(box)
  }
  var again = function (lost) {
    if (!empty()) return
    var n = tries()
    if (n >= 3) {
      say()
      if (lost === true) window.setTimeout(function () { location.reload() }, 10000) // only the line: it keeps trying
      return
    }
    try { sessionStorage.setItem(KEY, String(n + 1)) } catch { return say() }
    window.setTimeout(function () { location.reload() }, [800, 2500, 6000][n])
  }
  var isApp = function (t) { return t && (t.tagName === 'SCRIPT' || t.tagName === 'LINK') && String(t.src || t.href).indexOf('/assets/') >= 0 }
  window.addEventListener('error', function (e) { if (isApp(e.target)) again(true) }, true)
  window.addEventListener('load', function () {
    window.setTimeout(function () {
      if (empty()) return again()
      try { sessionStorage.removeItem(KEY) } catch { /* no storage */ }
    }, 4000)
  })
  window.setTimeout(say, 10000) // nothing after ten seconds, and no error either: say so, the load carries on
  // Taken up again after the phone had frozen it half way: what was on its way may never come.
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') window.setTimeout(function () { if (document.visibilityState === 'visible') again() }, 3000)
  })
})()
