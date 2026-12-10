// Real browser qualification, explicitly invoked with a staged local pilot.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium,webkit}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const [site,name='chromium',greekFile]=process.argv.slice(2);
if(!site||!['chromium','webkit'].includes(name))throw Error('Usage: node pilots/lexicon-core/browser-smoke.mjs /staged/site chromium|webkit [/private/eulexis-local.json]');
const root=resolve(site),mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.gz':'application/octet-stream'};
let denied=false;const rejected=[];
const server=createServer(async(req,res)=>{
 if(denied){rejected.push({method:req.method,path:req.url,worker:req.headers['service-worker']??null});res.writeHead(503).end();return;}
 const path=new URL(req.url,'http://127.0.0.1').pathname;
 if(!path.startsWith('/pilot/')){res.writeHead(404).end();return;}
 const file=resolve(root,path.slice(7)||'index.html');
 if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}
 try{res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-store'});res.end(await readFile(file));}
 catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/pilot/';
let browser;
try{
 browser=await ({chromium,webkit}[name]).launch();const ctx=await browser.newContext(),page=await ctx.newPage(),outside=[],errors=[];
 ctx.on('request',r=>{if(!r.url().startsWith(url)&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))outside.push(r.url())});
 page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(url);
 const task=async id=>{await page.locator('#'+id).click();await page.waitForFunction(()=>!document.querySelector('#latin').disabled);assert.match(await page.locator('#status').textContent(),/Operación terminada/);return JSON.parse(await page.locator('#result').textContent());};
 await task('offline');await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 assert.equal((await task('latin')).installed,true);
 if(greekFile){await page.locator('#greek').setInputFiles(resolve(greekFile));assert.equal((await task('installGreek')).lemmas,98518);}
 async function query(word,language,lemmas){
  await page.locator('#language').selectOption(language);await page.locator('#word').fill(word);
  await page.locator('#query button').click();await page.waitForFunction(()=>!document.querySelector('#latin').disabled);
  assert.match(await page.locator('#status').textContent(),/Operación terminada/);
  const x=JSON.parse(await page.locator('#result').textContent());
  assert.equal(x.core.status,'ok');assert.equal(x.selected,null);assert.equal(x.certified,false);
  for(const lemma of lemmas)assert(x.core.candidates.some(c=>c.lemma?.normalize('NFD').replace(/[\u0304\u0306]/gu,'').normalize('NFC')===lemma),word+' '+lemma);
  assert(x.legacy.length>0,word+' legacy missing');return x;
 }
 const lat=[['oppugnent',['oppugno']],['oppugnarent',['oppugno']],['duxissent',['duco']],['essem',['sum']],['afficerentur',['adficio']]];
 const grc=[['θριξί',['θρίξ']],['ἐπέβαλον',['ἐπιβάλλω']],['ἀπολιπεῖν',['ἀπολείπω']]];
 for(const [w,l] of lat)await query(w,'la',l);
 if(greekFile)for(const [w,l] of grc)await query(w,'grc',l);
 denied=true;await page.reload();await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 for(const [w,l] of lat)await query(w,'la',l);
 if(greekFile)for(const [w,l] of grc)await query(w,'grc',l);
 // Browser-managed SW update checks can bypass the active service worker on navigation.
 // All requests still receive 503; no application asset or data may reach the server.
 const maintenance=rejected.filter(x=>x.method==='GET'&&x.path==='/pilot/sw.js');
 const application=rejected.filter(x=>!maintenance.includes(x));
 assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);assert.deepEqual(application,[],JSON.stringify(rejected));
 console.log(JSON.stringify({browser:name,latin:lat.length,greek:greekFile?grc.length:0,restartOffline:true,outside:outside.length,serverRequestsOffline:application.length,rejectedServiceWorkerUpdates:maintenance}));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
