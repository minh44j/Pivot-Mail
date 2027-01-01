// The computer's network settings really change while Pivot Mail opens (Minhaj's Mac, 2027-01-01). Linux and root only: an extra address is put on
// and taken off an unused network card, which Chromium sees as a changed network. Run: npm run build; xvfb-run -a node test/netchange.cjs
const { _electron } = require('playwright')
const http2 = require('node:http2'), path = require('node:path'), fs = require('node:fs'), os = require('node:os'), cp = require('node:child_process')
const D = path.resolve(__dirname, '..'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-net-'))
const card = fs.readFileSync('/proc/net/dev', 'utf8').split('\n').map((l) => l.split(':')[0].trim()).find((n) => /^(ifb|dummy|docker)/.test(n)) ?? 'eth0'
const PY = "import socket,struct,fcntl,sys\ns=socket.socket(socket.AF_INET,socket.SOCK_DGRAM)\nfcntl.ioctl(s,0x8916,struct.pack('16sH2s4s8s',sys.argv[1].encode(),socket.AF_INET,b'\\0\\0',socket.inet_aton(sys.argv[2]),b'\\0'*8))"
let up = false
const change = () => { up = !up; cp.spawnSync('python3', ['-c', PY, `${card}:7`, up ? '10.99.9.1' : '0.0.0.0']) }
cp.execSync(`openssl req -x509 -newkey rsa:2048 -nodes -keyout ${T}/k.pem -out ${T}/c.pem -days 2 -subj /CN=localhost 2>/dev/null`)
let bad = 0, pages = 0, hit = 0, protos = []
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, x) }
const srv = http2.createSecureServer({ key: fs.readFileSync(`${T}/k.pem`), cert: fs.readFileSync(`${T}/c.pem`), allowHTTP1: true }, (q, r) => {
  if (q.url.startsWith('/api/')) { r.setHeader('content-type', 'application/json'); return r.end('{}') }
  if (q.url === '/') { pages++; protos.push(q.httpVersion) }
  const go = () => { try { r.setHeader('content-type', 'text/html'); r.end('<!doctype html><title>Pivot Mail</title><h1 id="pm-up">Pivot Mail is here</h1>') } catch {} }
  if (q.url === '/' && hit-- > 0) { change(); setTimeout(go, 2200) } else go()
})
;(async () => {
  await new Promise((r) => srv.listen(0, r))
  const ud = path.join(T, 'data'), env = { ...process.env, PIVOT_MAIL_NO_UPDATES: '1', PIVOT_MAIL_URL: `https://localhost:${srv.address().port}`, PIVOT_MAIL_USER_DATA: ud }
  const open = async (hits) => {
    hit = hits; pages = 0; protos = []
    const a = await _electron.launch({ executablePath: require(path.join(D, 'node_modules', 'electron')), args: ['--no-sandbox', '--ignore-certificate-errors', D], cwd: D, env })
    const w = await a.firstWindow(), seen = new Set(), t = Date.now()
    while (Date.now() - t < 20000 && !(await w.locator('#pm-up').count().catch(() => 0))) { seen.add(await w.locator('h1').first().textContent({ timeout: 50 }).catch(() => '')); await new Promise((r) => setTimeout(r, 80)) }
    const r = { there: (await w.locator('#pm-up').count()) === 1, said: [...seen].filter((x) => x && x !== 'Pivot Mail is here').join(), pages, protos: [...new Set(protos)].join(), ms: Date.now() - t }
    await a.evaluate(({ app }) => { app.emit('before-quit'); app.quit() }).catch(() => {}); await a.close().catch(() => {})
    return r
  }
  const one = await open(4)
  ok('N1 the network changes four times while the page loads: it opens, and never says "No internet connection"', one.there && !one.said && one.pages > 1, JSON.stringify(one))
  ok('N2 ...and this computer is remembered', (JSON.parse(fs.readFileSync(path.join(ud, 'settings.json'), 'utf8')).steadyUntil ?? 0) > Date.now() + 29 * 86400000)
  const two = await open(4)
  ok('N3 from the next start the changes cost nothing: asked once, over a plain connection', two.there && two.pages === 1 && two.protos === '1.1' && !two.said, JSON.stringify(two))
  if (up) change()
  srv.close(); process.exit(bad ? 1 : 0)
})()
