// Real editor, two real engines, no private dictionary or teacher state.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {createRequire} from 'node:module';
import {inflateRawSync} from 'node:zlib';
const require=createRequire(import.meta.url),{chromium,webkit}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const [site,name='chromium',greekFile,mode]=process.argv.slice(2);
if(!site||!greekFile||!['chromium','webkit'].includes(name))throw Error('Usage: editor-browser-smoke.mjs /staged/site chromium|webkit /local/eulexis-local.json');
const root=resolve(site),prefix='/editor/',mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.woff2':'font/woff2'};
let denied=false;const rejected=[],outside=[],errors=[],checks=[];
const server=createServer(async(req,res)=>{
 if(denied){rejected.push({method:req.method,path:req.url});res.writeHead(503).end();return;}
 const path=new URL(req.url,'http://127.0.0.1').pathname;
 if(!path.startsWith(prefix)){res.writeHead(404).end();return;}
 const file=resolve(root,path.slice(prefix.length)||'index.html');
 if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}
 try{const b=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(b);}
 catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port,url=origin+prefix;
function zipEntry(bytes,wanted){
 // Read central directory (works with data descriptors and both common methods).
 let e=bytes.length-22;while(e>=Math.max(0,bytes.length-65557)&&bytes.readUInt32LE(e)!==0x06054b50)e--;
 if(e<0||bytes.readUInt32LE(e)!==0x06054b50)throw Error('ZIP end not found');
 const n=bytes.readUInt16LE(e+10);let p=bytes.readUInt32LE(e+16);
 for(let i=0;i<n;i++){
  assert.equal(bytes.readUInt32LE(p),0x02014b50);
  const method=bytes.readUInt16LE(p+10),size=bytes.readUInt32LE(p+20),len=bytes.readUInt16LE(p+28),extra=bytes.readUInt16LE(p+30),comment=bytes.readUInt16LE(p+32),local=bytes.readUInt32LE(p+42);
  if(bytes.toString('utf8',p+46,p+46+len)===wanted){
   const start=local+30+bytes.readUInt16LE(local+26)+bytes.readUInt16LE(local+28),data=bytes.subarray(start,start+size);
   if(method===0)return data.toString('utf8');if(method===8)return inflateRawSync(data).toString('utf8');throw Error('Unexpected compression');
  }
  p+=46+len+extra+comment;
 }
 throw Error('Missing document.xml');
}
let browser;
try{
 browser=await ({chromium,webkit}[name]).launch();
 const ctx=await browser.newContext({viewport:{width:820,height:1180},isMobile:true,hasTouch:true,acceptDownloads:true});
 await ctx.route(u=>/^https?:$/u.test(u.protocol)&&u.origin!==origin,r=>{outside.push(r.request().url());return r.abort();});
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(url,{waitUntil:'load'});
 await page.waitForFunction(()=>!!window.ExaminaLexiconShadow);
 assert.equal(await page.locator('#lexiconShadowOn').isChecked(),false);
 await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 // Open by DOM because mobile configuration may be in a separate tab.
 await page.locator('#lexiconShadowPilot').evaluate(n=>n.open=true);
 const install=async id=>{
  await page.locator('#'+id).evaluate(n=>n.click());
  await page.waitForFunction(()=>document.getElementById('lexiconShadowStatus').textContent!=='Desactivado.'&&!document.getElementById('lexiconShadowLatin').disabled,{},{timeout:180000});
  assert.equal(await page.locator('#lexiconShadowStatus').textContent(),'Motor preparado.');
 };
 await install('lexiconShadowLatin');
 await page.locator('#lexiconShadowGreek').setInputFiles(resolve(greekFile));
 // Status is updated only after completion, so require disabled flag to clear.
 await page.evaluate(()=>document.getElementById('lexiconShadowStatus').textContent='Preparando…');
 await page.locator('#lexiconShadowGreekInstall').evaluate(n=>n.click());
 await page.waitForFunction(()=>document.getElementById('lexiconShadowStatus').textContent!=='Preparando…'&&!document.getElementById('lexiconShadowGreekInstall').disabled,{},{timeout:180000});
 assert.equal(await page.locator('#lexiconShadowStatus').textContent(),'Motor preparado.');
 const snapshot=()=>page.evaluate(()=>ExaminaLexiconShadow.snapshot());
 const toggle=async enabled=>{
  await page.locator('#lexiconShadowOn').evaluate((n,v)=>{n.checked=v;n.dispatchEvent(new Event('change',{bubbles:true}));},enabled);
  assert.equal((await snapshot()).requests,0);
 };
 async function directCases(){
  for(const [reader,word] of [['Collatinus','flagitaverint'],['Collatinus','essem'],['Eulexis','θριξί'],['Eulexis','ἀπολιπεῖν']]){
   const baseline=await page.evaluate(([r,w])=>ExaminaMorphologyReaders.query(r,w),[reader,word]);
   assert(baseline.length,word);const before=(await snapshot()).comparisons;
   const result=await page.evaluate(([r,w])=>queryExamReader(r,w),[reader,word]);
   assert.deepEqual(result,baseline,word+' original result changed');
   await page.waitForFunction(n=>ExaminaLexiconShadow.snapshot().comparisons>n,before,{timeout:60000});
   assert.equal((await snapshot()).status.unavailable??0,0);
  }
  const jobs=[{words:['οἱ','λόγοι'],index:1},{pair:['γεγραμμένοι','εἰσίν']}];
  const base=await page.evaluate(j=>ExaminaMorphologyReaders.query('Eulexis',j),jobs);
  const before=(await snapshot()).comparisons;
  const observed=await page.evaluate(j=>queryExamReader('Eulexis',j),jobs);
  assert.deepEqual(observed,base);assert.equal(base.length,2);
  await page.waitForFunction(n=>ExaminaLexiconShadow.snapshot().comparisons>n,before);
  assert.equal((await snapshot()).comparisons,before+1);
  const saved=await snapshot(),multi=await page.evaluate(()=>queryExamReader('Eulexis','γεγραμμένοι εἰσίν'));
  assert(multi.length);assert.equal((await snapshot()).comparisons,saved.comparisons);assert((await snapshot()).skipped>saved.skipped);
 }
 async function configure(course,model,unit){
  await page.evaluate(({course,model,unit})=>{
   for(const [id,value] of [['course',course],['model',model]]){
    const c=document.getElementById(id);c.value=value;c.dispatchEvent(new Event('change',{bubbles:true}));
   }
   const opts=[...document.querySelectorAll('#unitChoices .unit-choice')],target=opts.find(el=>units[Number(el.value)]===unit);
   if(!target)throw Error('Unknown unit');
   for(const el of opts)el.checked=el===target;
   target.dispatchEvent(new Event('change',{bubbles:true}));
   document.getElementById('examFinalMode').checked=false;generate();
  },{course,model,unit});
 }
 async function edit(word,expected,formsOnly,menu){
  const forms='#paper [data-analysis-slot] > i[data-exam-editor-link],#paper [data-greek-form-surface][data-exam-editor-link]';
  const verbs='#paper .reference-verb-table tbody td:first-child > i[data-exam-editor-link]';
  const id=await page.locator(formsOnly?forms:verbs+','+forms).first().getAttribute('data-exam-editor-link');
  const preview=page.locator('#paper [data-exam-editor-link='+JSON.stringify(id)+']'),input=page.locator('input[data-exam-editor-link='+JSON.stringify(id)+']');
  await (menu?input:preview).evaluate((target,value)=>{
   if(target.tagName==='INPUT')target.value=value;else target.textContent=value;
   target.dispatchEvent(new InputEvent('input',{data:value,bubbles:true,inputType:'insertText'}));
  },word);
  assert.equal(await input.inputValue(),word);assert.equal(await preview.textContent(),word);
  await page.evaluate(()=>ExaminaFlushManualMorphology());
  await page.waitForFunction(({id,source})=>new RegExp(source,'u').test(document.querySelector('#paper [data-exam-editor-link='+JSON.stringify(id)+']')?.nextElementSibling?.textContent.normalize('NFC')||''),{id,source:expected.source});
  return preview.locator('xpath=following-sibling::*[1]').textContent();
 }
 async function download(pdf){
  const waiting=page.waitForEvent('download',{timeout:60000});
  const done=page.evaluate(pdf=>pdf?ExaminaPdfExport.generate():exportWord(),pdf);
  const file=await waiting;await done;return readFile(await file.path());
 }
 async function editorCase(course,model,unit,word,expected,alternate,altExpected,greek){
  await toggle(false);await configure(course,model,unit);
  const baseline=await edit(word,expected,greek,true);
  assert.equal((await snapshot()).requests,0);
  const baselineDoc=zipEntry(await download(false),'word/document.xml');
  await edit(alternate,altExpected,greek,false);
  await toggle(true);
  const after=await edit(word,expected,greek,true);
  assert.equal(after,baseline);
  await page.waitForFunction(()=>ExaminaLexiconShadow.snapshot().comparisons>0,{},{timeout:60000});
  assert.equal((await snapshot()).status.unavailable??0,0);
  const xml=zipEntry(await download(false),'word/document.xml');
  assert.equal(xml,baselineDoc,'Observer changed exported exam');
  assert.match(xml.normalize('NFC'),expected);
  assert(!/Lexicon Core|Solucionario/u.test(xml));
  const pdf=await download(true);assert.equal(pdf.toString('ascii',0,4),'%PDF');assert(pdf.length>1000);
  checks.push({course,manualEdit:true,menuPreviewSync:true,wordXmlUnchanged:true,pdfBytes:pdf.length,stats:await snapshot()});
 }
 await toggle(true);await directCases();checks.push({onlineDirect:true,stats:await snapshot()});
 await editorCase('latin4','tablas','UD6','flagitaverint',/flagito/u,'dissimulavissem',/dissimulo/u,false);
 await editorCase('greek1','morphology','UD8','ἀπολιπεῖν',/ἀπολείπω/u,'θριξί',/θρίξ/u,true);
 async function paradigmCases(){
  if(mode!=='paradigms')return;
  await toggle(true);
  for(const [reader,word,id,total] of [['Collatinus','amem','1273','264'],['Eulexis','ἔλυσα','59590','573']]){
   await page.evaluate(([r,w])=>queryExamReader(r,w),[reader,word]);
   await page.waitForFunction(({word,id})=>document.querySelector('#lexiconParadigmWord')?.selectedOptions[0]?.textContent===word&&[...document.querySelectorAll('#lexiconParadigmIdentity option')].some(o=>o.textContent.endsWith('ID '+id)),{word,id},{timeout:60000});
   const panel=page.locator('#lexiconParadigmPilot');await panel.evaluate(n=>{n.parentElement.open=true;n.open=true;});
   const select=page.locator('#lexiconParadigmIdentity');assert.equal(await select.inputValue(),'');
   const value=await select.locator('option').filter({hasText:new RegExp('ID '+id+'$')}).getAttribute('value');await select.selectOption(value);
   await page.locator('#lexiconParadigmRead').click();await page.waitForFunction(t=>document.querySelector('#lexiconParadigmResult')?.textContent.includes('Registros: '+t),total,{timeout:60000});
  }
  await toggle(false);assert.equal(await page.locator('#lexiconParadigmResult').textContent(),'');checks.push({automaticParadigms:true,offline:denied});
 }
 await paradigmCases();
 denied=true;await page.reload({waitUntil:'load'});await page.waitForFunction(()=>!!navigator.serviceWorker.controller&&!!window.ExaminaLexiconShadow);
 assert.equal(await page.locator('#lexiconShadowOn').isChecked(),false);
 await toggle(true);await directCases();checks.push({offlineDirect:true,stats:await snapshot()});
 await toggle(false);await configure('greek1','morphology','UD8');await toggle(true);
 await edit('ἀπολιπεῖν',/ἀπολείπω/u,true,true);
 await page.waitForFunction(()=>ExaminaLexiconShadow.snapshot().comparisons>0);
 assert.equal((await snapshot()).status.unavailable??0,0);checks.push({offlineEditor:true,stats:await snapshot()});
 console.log(JSON.stringify({browser:name,completedChecks:checks,rejected,outside,errors},null,2));
 await paradigmCases();
 // SW update checks are browser maintenance, not application requests.
 assert.deepEqual(rejected.filter(r=>r.method!=='GET'||r.path!==prefix+'sw.js'),[],JSON.stringify(rejected));
 assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({browser:name,checks,rejectedServiceWorkerUpdates:rejected.length,applicationRequestsOffline:0,externalRequests:0},null,2));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
