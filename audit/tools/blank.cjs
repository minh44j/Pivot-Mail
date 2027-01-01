// Never a blank window (2027-01-01): NODE_PATH=$(npm root -g) node audit/tools/blank.cjs  (needs vite preview on 4173)
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();let bad=0
const run=async(name,mode)=>{const c=await b.newContext({viewport:{width:1300,height:800},serviceWorkers:'block'});const p=await c.newPage();let n=0
await c.route('**/api/**',r=>{const q=new URL(r.request().url()).pathname;r.fulfill({status:q.includes('config')?200:401,contentType:'application/json',body:q.includes('config')?'{"configured":true,"company":"scl","companies":[{"id":"scl","name":"Pivot Shipping","domain":"pivotscl.com"}]}':'{"user":null}'})})
await c.route(/\/assets\/index-[^/]+\.js$/,r=>{n++;if(mode==='once'&&n===1)return r.abort('failed');if(mode==='always')return r.abort('failed');if(mode==='crash')return r.fulfill({contentType:'text/javascript',body:'throw new Error("boom")'});r.continue()})
await p.goto('http://localhost:4173/',{waitUntil:'commit'});const t=Date.now()
try{if(mode==='once'||mode==='fine')await p.locator('.hp-hero h1').waitFor({timeout:15000});else await p.getByText('Open again').waitFor({timeout:40000})
if(mode==='fine'){await p.waitForTimeout(6000);if(n!==1)throw new Error('reloaded '+n)}
console.log('PASS',name,((Date.now()-t)/1000).toFixed(1)+'s, loads',n)}catch(e){bad++;console.log('FAIL',name,e.message.split('\n')[0])}await c.close()}
await Promise.all([run('the program is lost once: opens by itself','once'),run('never arrives: says so','always'),run('breaks on start: says so','crash'),run('all well: untouched','fine')]);await b.close();process.exitCode=bad?1:0})()
