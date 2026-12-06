'use strict';
// Fase 2: controles reales de edición, cantidades y conservación literal.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const playwright=require(process.env.PLAYWRIGHT_PATH||'playwright');
const engine=process.env.EXAM_TEST_BROWSER||'chromium';
const root=path.resolve(__dirname,'..');
const server=http.createServer((request,response)=>{
 const name=decodeURIComponent(new URL(request.url,'http://localhost').pathname).replace(/^\/+/,'')||'index.html';
 const file=path.resolve(root,name);
 if(!file.startsWith(root+path.sep)){response.writeHead(403).end();return}
 fs.readFile(file,(error,bytes)=>{
  if(error){response.writeHead(404).end();return}
  response.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.json')?'application/json; charset=utf-8':file.endsWith('.js')?'text/javascript; charset=utf-8':'application/octet-stream');
  response.end(bytes);
 });
});
async function configure(page,course,model){
 await page.evaluate(({course,model})=>{
  for(const [id,value] of [['course',course],['model',model]]){
   const el=$(id);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));
  }
  const controls=[...document.querySelectorAll('#unitChoices .unit-choice')];
  for(const el of controls)el.checked=units[Number(el.value)]==='UD7';
  controls.find(el=>el.checked)?.dispatchEvent(new Event('change',{bubbles:true}));
  examSelectionCache.clear();generate();
 },{course,model});
}
async function morph(page,course,model,value){
 await configure(page,course,model);
 const result=await page.evaluate(value=>{
  const toggle=document.querySelector('#examQuestionMenus [data-question="forms"] > summary input');
  if(toggle&&!toggle.checked)toggle.click();
  const target=document.querySelector('#paper [data-exam-editor-key*="/forms:"]');
  if(!target)throw Error('Falta el estímulo de análisis');
  const field=document.querySelector('#examQuestionMenus input[data-exam-editor-link="'+target.dataset.examEditorLink+'"]');
  if(!field)throw Error('Falta el campo enlazado');
  const attrs=Object.fromEntries(['lang','spellcheck','autocorrect','autocapitalize','autocomplete'].map(key=>[key,field.getAttribute(key)]));
  const others=[...document.querySelectorAll('#paper [data-exam-editor-link]')].filter(n=>n!==target);
  const old=others.map(n=>n.textContent);
  const sheet=document.querySelector('#paper .exam-sheet');
  function edit(text){
   field.value=text;field.dispatchEvent(new InputEvent('input',{bubbles:true}));
   return target.textContent;
  }
  const typed=edit(value),empty=edit('');
  const stale=target.nextElementSibling?.matches('.exam-form-enunciation,[data-manual-morph-enunciation]')&&target.nextElementSibling.textContent;
  const preserved=others.every((n,i)=>n.isConnected&&n.textContent===old[i])&&sheet===document.querySelector('#paper .exam-sheet');
  return {attrs,typed,empty,stale,preserved};
 },value);
 assert.deepEqual(result.attrs,{lang:course==='greek1'?'grc':'la',spellcheck:'false',autocorrect:'off',autocapitalize:'none',autocomplete:'off'});
 assert.equal(result.typed,value,'El estímulo debe conservar exactamente la escritura');
 assert.equal(result.empty,'','Borrar no equivale a regenerar');
 assert(!result.stale,'Enunciado léxico obsoleto tras borrar');
 assert(result.preserved,'Se modificaron otros términos o se reconstruyó la hoja');

 const quotas=await page.evaluate(()=>{
  let field=$('quota-nouns');
  if(!field)throw Error('Falta la cuota');
  function change(v){field=$('quota-nouns');field.value=v;field.dispatchEvent(new Event('change',{bubbles:true}))}
  change('2');field=$('quota-nouns');
  const sheet=document.querySelector('#paper .exam-sheet');
  const before=sheet.querySelectorAll('[data-analysis-slot]').length;
  const rejected=[];
  for(const invalid of ['', '-1','1.5','31']){
   change(invalid);field=$('quota-nouns');
   rejected.push([field.value,examQuotaMemory.nouns,sheet===document.querySelector('#paper .exam-sheet'),sheet.querySelectorAll('[data-analysis-slot]').length]);
  }
  change('0');
  return {before,rejected,zero:examQuotaMemory.nouns};
 });
 assert(quotas.rejected.every(([v,m,stable,n])=>v==='2'&&m===2&&stable&&n===quotas.before),'Cuota inválida modificó el examen');
 assert.equal(quotas.zero,0,'El cero explícito es una cuota válida');
}
async function sentences(page,course,model,text){
 await configure(page,course,model);
 const result=await page.evaluate(text=>{
  const panel=$('approvedSentenceControls'),mode=panel.querySelector('[data-mode]');
  const change=el=>el.dispatchEvent(new Event('change',{bubbles:true}));
  mode.value='manual';change(mode);
  const count=$('count-sent');count.value='3';change(count);
  const bulk=$('newSentences');
  const slots=()=>[...$('paper').querySelectorAll('[data-sentence-slot]')];
  const manual=[text,'',text+' III'];
  bulk.value=manual.join('\n');bulk.dispatchEvent(new InputEvent('input',{bubbles:true}));
  const manualActual=slots().map(n=>n.textContent);
  // El campo vacío del centro es una posición real, no se compacta.
  bulk.value=[text,text+' II',text+' III'].join('\n');
  bulk.dispatchEvent(new InputEvent('input',{bubbles:true}));
  mode.value='automatic';change(mode);
  const first=panel.querySelector('[data-sentence-editor="0"]');
  if(!first)throw Error('Falta el editor de banco');
  const attrs={tag:first.tagName,lang:first.lang,spellcheck:first.getAttribute('spellcheck'),autocorrect:first.getAttribute('autocorrect'),autocapitalize:first.getAttribute('autocapitalize')};
  const snapshot=slots().map(n=>n.textContent);
  first.value=text+'\n'+text;first.dispatchEvent(new InputEvent('input',{bubbles:true}));
  const multiline=[first.value,slots()[0].textContent];
  first.value='';first.dispatchEvent(new InputEvent('input',{bubbles:true}));
  const cleared=slots().map(n=>n.textContent);
  const node=slots()[0];node.textContent=text;node.dispatchEvent(new InputEvent('input',{bubbles:true}));
  const reverse=first.value;
  const list=node.closest('ol'),current=slots().map(n=>n.textContent);
  const rejected=[];
  for(const invalid of ['', '0','2.5','16']){
   count.value=invalid;change(count);
   rejected.push({value:count.value,same:list===slots()[0]?.closest('ol'),sameText:JSON.stringify(current)===JSON.stringify(slots().map(n=>n.textContent))});
  }
  return {manual,manualActual,attrs,snapshot,multiline,cleared,reverse,rejected,bulkHidden:bulk.hidden};
 },text);
 assert.deepEqual(result.manualActual,result.manual,'El editor manual perdió un hueco o alteró caracteres');
 assert.deepEqual(result.attrs,{tag:'TEXTAREA',lang:course==='greek1'?'grc':'la',spellcheck:'false',autocorrect:'off',autocapitalize:'none'});
 assert.deepEqual(result.multiline,[text+' '+text,text+' '+text]);
 assert.deepEqual(result.cleared,['',...result.snapshot.slice(1)]);
 assert.equal(result.reverse,text,'Edición inversa desincronizada');
 assert(result.rejected.every(r=>r.value==='3'&&r.same&&r.sameText),'Cantidad inválida cambió oraciones');
 assert(result.bulkHidden,'No deben coexistir dos editores visibles del mismo contenido');
}
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await playwright[engine].launch({headless:true});
 try{
  for(const file of ['index.html','offline.html']){
   const context=await browser.newContext({viewport:{width:1180,height:900}});
   await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    return url.hostname==='127.0.0.1'&&(file!=='offline.html'||url.pathname==='/offline.html')?route.continue():route.abort();
   });
   const page=await context.newPage(),errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   try{
    await page.goto('http://127.0.0.1:'+server.address().port+'/'+file);
    await page.waitForFunction(()=>approvedSentenceBank.length===1300&&!!window.ExaminaOfflineLemmatizer.currentData());
    await morph(page,'latin1','morf','pœtæ ācu\u0304s');
    await morph(page,'greek1','morphology','ἄνθρωπος θεο\u0301ς');
    await sentences(page,'latin1','mixto','Pœta æquōra videt.');
    await sentences(page,'greek1','complete','ἄνθρωπος καὶ θεο\u0301ς.');
    assert.deepEqual(errors,[],file+': errores JS');
    console.log(engine+' '+file+': campos clásicos, vacíos, cantidades y oraciones OK');
   }finally{await context.close()}
  }
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
})().catch(error=>{console.error(error);process.exitCode=1});
