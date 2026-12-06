'use strict';
// Control funcional end-to-end del banco de Griego I (UD1-14) en la web y el HTML autónomo.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(__dirname,'..');
const server=http.createServer((request,response)=>{
 const name=decodeURIComponent(new URL(request.url,'http://localhost').pathname).replace(/^\/+/, '')||'index.html';
 const file=path.resolve(root,name);
 if(!file.startsWith(root+path.sep)){response.writeHead(403).end();return}
 fs.readFile(file,(error,bytes)=>{
  if(error){response.writeHead(404).end();return}
  response.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=utf-8':
   file.endsWith('.json')?'application/json; charset=utf-8':'application/javascript; charset=utf-8');
  response.end(bytes);
 });
});
const snapshot=page=>page.evaluate(()=>({
 lines:[...document.querySelectorAll('#paper [data-sentence-slot]')].map(x=>x.textContent),
 ids:[...document.querySelectorAll('#paper [data-sentence-slot]')].map(x=>
  approvedSentenceBank.find(row=>row.course==='greek1'&&row.text===x.textContent)?.id||null),
 units:sentenceExamUnits(),mode:sentenceSelection().mode,difficulty:sentenceSelection().difficulty,
 custom:sentenceSelection().units,
 locked:[...document.querySelectorAll('#paper [data-sentence-slot]')].map(x=>x.hasAttribute('data-sentence-locked')),
 glossary:document.querySelector('#examSentenceGlossary')?.textContent||'',
 points:window.ExaminaScoring.rows().map(({key,points})=>[key,points])
}));
async function test(browser,file,lang){
 const label=file+'/'+lang,context=await browser.newContext({viewport:{width:1366,height:900},acceptDownloads:true});
 if(file==='offline.html')await context.route('**/*',route=>
  new URL(route.request().url()).pathname==='/offline.html'?route.continue():route.abort());
 const page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 try{
  await page.goto('http://127.0.0.1:'+server.address().port+'/'+file);
  await page.waitForFunction(()=>approvedSentenceBank.length===1300&&window.ExaminaScoring?.rows);
  const loaded=await page.evaluate(lang=>{
   $('course').value='greek1';$('course').dispatchEvent(new Event('change',{bubbles:true}));
   $('model').value='complete';$('model').dispatchEvent(new Event('change',{bubbles:true}));
   $('lang').value=lang;$('lang').dispatchEvent(new Event('change',{bubbles:true}));
   document.querySelectorAll('#unitChoices .unit-choice').forEach(x=>x.checked=units[Number(x.value)]==='UD8');
   $('count-sent').value='5';examSelectionCache.clear();generate();
   return {bank:approvedSentenceBank.filter(x=>x.course==='greek1').length,
    controls:$('approvedSentenceControls').hidden,
    unitOptions:[...$('approvedSentenceControls').querySelectorAll('[data-sentence-unit]')].map(x=>Number(x.value)),
    units:sentenceExamUnits()};
  },lang);
  assert.equal(loaded.bank,350,label+': no hay 350 oraciones cargadas');
  assert.equal(loaded.controls,false,label+': los controles no aparecen en Griego I');
  assert.deepEqual(loaded.unitOptions,Array.from({length:14},(_,i)=>i+1),label+': faltan UD1-14');
  assert.deepEqual(loaded.units,[8]);
  await page.evaluate(()=>{
   const mode=$('approvedSentenceControls').querySelector('[data-mode]');
   mode.value='automatic';mode.dispatchEvent(new Event('change',{bubbles:true}));
   $('approvedSentenceControls').querySelector('[data-reroll]').click();
   window.ExaminaFlushSentenceGlossary?.();
  });
  const first=await snapshot(page);
  assert.equal(first.lines.length,5,label+': cinco oraciones');
  assert(first.ids.every(Boolean),label+': texto ajeno al banco');
  assert(first.ids.every(x=>Number(x.split('-')[1].split('.')[0])<=8),label+': unidad anticipada');
  assert.equal(new Set(first.lines).size,5,label+': repetición exacta');

  const baseline=await page.evaluate(()=>({
   required:JSON.stringify(examRequired.filter(x=>x.course==='greek1')),
   selected:JSON.stringify(selectedUnits(false)),
   other:JSON.stringify(window.ExaminaScoring.rows().map(({key,points})=>[key,points]))
  }));
  await page.evaluate(()=>{
   const inputs=$('approvedSentenceControls').querySelectorAll('[data-sentence-unit]');
   for(const input of inputs)input.checked=[9,14].includes(Number(input.value));
   inputs[0].dispatchEvent(new Event('change',{bubbles:true}));
  });
  const selected=await snapshot(page);
  assert.deepEqual(selected.units,[9,14],label+': selección gramatical');
  assert.deepEqual(selected.lines,first.lines,label+': cambiar unidades regeneró textos');
  assert.equal(await page.evaluate(()=>JSON.stringify(examRequired.filter(x=>x.course==='greek1'))),baseline.required,label+': cambió exigibilidad');
  assert.equal(await page.evaluate(()=>JSON.stringify(selectedUnits(false))),baseline.selected,label+': cambió selección léxica');
  await page.evaluate(()=>$('approvedSentenceControls').querySelector('[data-reroll]').click());
  const later=await snapshot(page);
  assert(later.ids.some(id=>id.startsWith('greek1-14.')),label+': no se representan UD14');
  assert(later.ids.every(Boolean),label+': frase ajena al banco tras regenerar');

  const manual='ὁ μαθητὴς τὴν σοφίαν φιλεῖ.';
  await page.evaluate(manual=>{
   const panel=$('approvedSentenceControls'),field=panel.querySelector('[data-rows] [data-sentence-editor]');
   field.value=manual;field.dispatchEvent(new InputEvent('input',{bubbles:true}));
   panel.querySelectorAll('[data-rows] input[type="checkbox"]')[1].click();
  },manual);
  const prepared=await snapshot(page);
  assert.equal(prepared.lines[0],manual,label+': edición manual no reflejada');
  assert(prepared.locked[1],label+': no se bloquea la segunda');
  await page.evaluate(()=>$('approvedSentenceControls').querySelectorAll('[data-rows] button')[2].click());
  const replaced=await snapshot(page);
  assert.equal(replaced.lines[0],manual,label+': sustitución altera edición manual');
  assert.equal(replaced.lines[1],prepared.lines[1],label+': sustitución altera bloqueada');
  assert.notEqual(replaced.lines[2],prepared.lines[2],label+': no sustituye la tercera');
  assert.deepEqual(replaced.points,first.points,label+': cambian puntuaciones');
  await page.evaluate(()=>$('saveDraft').click());
  await page.reload();
  await page.waitForFunction(()=>approvedSentenceBank.length===1300);
  await page.evaluate(()=>$('restoreDraft').click());
  const restored=await snapshot(page);
  assert.deepEqual(restored.lines,replaced.lines,label+': borrador no restaura frases');
  assert.deepEqual(restored.locked,replaced.locked,label+': borrador no restaura bloqueos');
  assert.deepEqual(restored.custom,[9,14],label+': borrador no restaura unidades');
  assert.equal(restored.mode,'automatic',label+': borrador no restaura modo');
  assert.deepEqual(errors,[],label+': errores Javascript');
  console.log(label+': UD1-14, selección, filtros, edición, bloqueo, glosario y borradores OK');
 }finally{await context.close()}
}
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  for(const file of ['index.html','offline.html'])for(const lang of ['es','va'])await test(browser,file,lang);
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1});
