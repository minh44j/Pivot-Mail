// The window is never left white (Minhaj, 2027-01-02: "it's not loading … on windows and mac app"). The real app, a small server that can fall
// silent. Run: npm run build; xvfb-run -a node test/white.cjs [only]
const { _electron } = require('playwright')
const http = require('node:http'), path = require('node:path'), fs = require('node:fs'), os = require('node:os')
const D = path.resolve(__dirname, '..'), only = process.argv[2]
const EXE = process.env.PIVOT_MAIL_EXE ? path.resolve(D, process.env.PIVOT_MAIL_EXE) : null
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, x) }
const run = async (name, f) => {
  if (only && name.split(' ')[0] !== only) return
  const s = { silent: null, pages: 0, notes: [] }
  const srv = http.createServer((q, r) => {
    const p = q.url.split('?')[0]
    if (p === '/api/activity') { let b = ''; q.on('data', (c) => (b += c)); q.on('end', () => { s.notes.push([q.headers.origin, b]); r.end('{}') }); return }
    if (p.startsWith('/api/')) { r.setHeader('content-type', 'application/json'); return r.end('{}') }
    if (p === '/') s.pages++
    if (p === '/file') { r.setHeader('content-disposition', 'attachment; filename="a.txt"'); return r.end('a') }
    if (s.silent === p) return
    r.setHeader('content-type', p === '/p.js' ? 'text/javascript' : 'text/html')
    r.end(p === '/p.js' ? 'document.getElementById("root").innerHTML="<h1 id=pm-up>Pivot Mail is here</h1>"' : '<!doctype html><title>Pivot Mail</title><div id="root"></div><script src="/p.js"></script>')
  })
  await new Promise((r) => srv.listen(0, r))
  const base = `http://localhost:${srv.address().port}`, ud = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-white-'))
  const a = await _electron.launch({ executablePath: EXE ?? require(path.join(D, 'node_modules', 'electron')), args: [...(process.platform === 'linux' ? ['--no-sandbox'] : []), ...(EXE ? [] : [D])], cwd: D, env: { ...process.env, PIVOT_MAIL_NO_UPDATES: '1', PIVOT_MAIL_URL: base, PIVOT_MAIL_USER_DATA: ud, PIVOT_MAIL_QUICK: '1' } })
  // (asked from the app's own side: a page that is gone cannot answer for itself)
  const see = () => a.evaluate(async ({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; if (!w) return 'no window'; if (w.webContents.isCrashed()) return 'WHITE: gone'; const say = await Promise.race([w.webContents.executeJavaScript('document.querySelector("h1")?.textContent ?? "WHITE: empty"').catch(() => 'WHITE: no page'), new Promise((r) => setTimeout(() => r('WHITE: no answer'), 800))]); return (w.isVisible() ? '' : '(hidden) ') + say })
  const until = async (re, ms) => { let x = ''; for (const e = Date.now() + ms; Date.now() < e; await wait(200)) if (re.test((x = await see()))) return x; return x }
  const js = (c) => a.evaluate(({ BrowserWindow }, c) => void BrowserWindow.getAllWindows()[0].webContents.executeJavaScript(c).catch(() => {}), c)
  try { await f({ a, s, see, until, js, t: (c, x) => ok(name, c, x) }) } catch (e) { ok(name, false, e.message.split('\n')[0]) }
  await a.evaluate(({ app }) => { app.emit('before-quit'); app.exit() }).catch(() => {}); await a.close().catch(() => {}); srv.closeAllConnections(); srv.close()
}
const HERE = /^Pivot Mail is here/
;(async () => {
  await run('W1 the part that draws the page falls over: it is there again by itself, and a note is written', async ({ a, s, until, t }) => { await until(HERE, 15000); await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.forcefullyCrashRenderer()); await wait(700); const x = await until(HERE, 8000); await wait(500); t(HERE.test(x) && s.notes.some(([o, b]) => /localhost/.test(o) && /"stage":"app"/.test(b)), x + ' ' + JSON.stringify(s.notes)) })
  await run('W2 ...while it is closed to the tray: there when it is opened', async ({ a, until, t }) => { await until(HERE, 15000); await a.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.hide(); w.webContents.forcefullyCrashRenderer() }); await wait(4000); await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].show()); const x = await until(HERE, 3000); t(HERE.test(x), x) })
  await run('W3 the server takes the call and never answers: it says so and keeps trying', async ({ a, s, until, t }) => { await until(HERE, 15000); s.silent = '/'; await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].reload()); await wait(9000); const x = await until(/connect|answer|moment|internet/i, 9000); s.silent = null; const y = await until(HERE, 12000); t(!/WHITE/.test(x) && !HERE.test(x) && HERE.test(y), `${x} > ${y}`) })
  await run('W4 the page is there but its program never arrives: asked again', async ({ a, s, until, t }) => { await until(HERE, 15000); s.silent = '/p.js'; await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].reload()); await wait(1500); s.silent = null; const x = await until(HERE, 12000); t(HERE.test(x), x) })
  await run('W5 the page is stuck for good: started anew', async ({ a, until, js, t }) => { await until(HERE, 15000); await js('setTimeout(() => { for (;;); }, 50)'); await wait(1500); await a.evaluate(({ BrowserWindow }) => void BrowserWindow.getAllWindows()[0].webContents.emit('unresponsive')); /* (Chromium gives this sign after 15 s without an answer to a click, but never while a test tool is attached) */ const x = await until(HERE, 20000); t(HERE.test(x), x) })
  await run('W6 busy for a while is not stuck: left alone', async ({ s, until, js, t }) => { await until(HERE, 15000); const n = s.pages; await js('setTimeout(() => { const e = Date.now() + 2500; while (Date.now() < e); }, 50)'); await wait(6000); const x = await until(HERE, 2000); t(HERE.test(x) && s.pages === n, `${x}, asked again ${s.pages - n} times`) })
  await run('W8 an open print window is not stuck: left alone', async ({ a, s, until, js, t }) => { await until(HERE, 15000); const n = s.pages; await a.evaluate(({ BrowserWindow }) => void BrowserWindow.getAllWindows()[0].webContents.emit('unresponsive')); await wait(9000); const x = await until(HERE, 2000); t(HERE.test(x) && s.pages === n, `${x}, asked again ${s.pages - n} times`) })
  await run('W9 a mail in a window of its own: that one opens again too', async ({ a, until, js, t }) => { await until(HERE, 15000); await js('window.open("/#compose=p1", "_blank", "popup=yes")'); await wait(2500); const other = () => a.evaluate(async ({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('#compose=')); return !w ? 'no window' : w.webContents.isCrashed() ? 'WHITE: gone' : w.webContents.executeJavaScript('document.querySelector("h1")?.textContent') }); const x = await other(); await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('#compose=')).webContents.forcefullyCrashRenderer()); await wait(3000); const y = await other(); t(HERE.test(x) && HERE.test(y), `${x} > ${y}`) })
  await run('W10 a download is not a page that fails to come: left alone', async ({ a, s, until, js, t }) => { await until(HERE, 15000); const n = s.pages; await a.evaluate(({ session }) => session.defaultSession.on('will-download', (e) => e.preventDefault())); await js('location.href = "/file"'); let x; for (let i = 0; i < 8; i++) { await wait(1000); x = await until(/./, 300); if (!HERE.test(x)) break } t(HERE.test(x) && s.pages === n, `${x}, asked again ${s.pages - n} times`) })
  await run('W7 it falls over again and again: it stops trying, and says so', async ({ a, s, until, see, t }) => { await until(HERE, 15000); for (let i = 0; i < 5; i++) { await a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.forcefullyCrashRenderer()); await wait(1800) } const x = await see(); t(!/WHITE/.test(x), x) })
  console.log(bad ? bad + ' fail' : 'all pass'); process.exit(bad)
})()
