'use strict';
// El vocabulario debe seguir las ediciones reales y las sustituciones del
// banco, conservando elecciones docentes y entradas añadidas manualmente.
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
  response.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.json')?'application/json; charset=utf-8':'text/javascript; charset=utf-8');
  response.end(bytes);
 });
});

async function snapshot(page){
 return page.evaluate(()=>({
  entries:[...document.querySelectorAll('#examSentenceGlossary .gloss-item')].map(node=>node.textContent),
  selected:[...document.querySelectorAll('#examGlossSelected .exam-gloss-selected .exam-review-line')].map(node=>node.textContent),
  choices:JSON.stringify(examGlossDecisions),
  sentences:[...document.querySelectorAll('[data-sentence-slot]')].map(node=>node.textContent)
 }));
}
const head=text=>text.normalize('NFD').replace(/\p{M}/gu,'').trim().split(/[,\s]/u)[0].toLowerCase();
const heads=state=>state.entries.map(head);

async function run(browser,file,courseId){
 const label=file+'/'+courseId;
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 if(file==='offline.html')await context.route('**/*',route=>
  new URL(route.request().url()).pathname==='/offline.html'?route.continue():route.abort());
 const page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 try{
  await page.goto('http://127.0.0.1:'+server.address().port+'/'+file);
  await page.waitForFunction(()=>approvedSentenceBank.length===1300&&!!window.ExaminaOfflineLemmatizer.currentData());
  const generated=await page.evaluate(courseId=>{
   for(const[id,value]of[['course',courseId],['model','tablas'],['lang','es']]){
    const control=$(id);control.value=value;control.dispatchEvent(new Event('change',{bubbles:true}));
   }
   document.querySelectorAll('#unitChoices .unit-choice').forEach(box=>box.checked=units[Number(box.value)]==='UD8');
   $('count-sent').value='3';examSelectionCache.clear();generate();
   const mode=$('approvedSentenceControls').querySelector('[data-mode]');
   mode.value='automatic';mode.dispatchEvent(new Event('change',{bubbles:true}));
   return [...$('paper').querySelectorAll('[data-sentence-slot]')].map(slot=>slot.textContent);
  },courseId);
  assert.equal(generated.length,3,label+': generación automática');
  assert(generated.every(Boolean),label+': hay oraciones vacías');

  const contextTest=await page.evaluate(()=>{
   const course=currentCourse(),bank=examMorphologyBank(course);
   const phrase='Galli a Romanis semper vincebantur.';
   const row=analyzeExamMorphology(phrase,course,bank)[0];
   const resolved=analyzeExamVocabulary(phrase,course,bank).find(x=>x.lemma==='galli');
   const untouched=r=>examGalliCitation(r,course)===r;
   return {entry:resolved?.entry,ambiguous:untouched({...row,context:'Galli pugnant'}),
    noEvidence:untouched({...row,candidates:row.candidates.map(c=>({...c,attested:false}))}),
    duplicate:untouched({...row,candidates:row.candidates.concat(row.candidates)}),
    manual:untouched({...row,status:'manual'}),edited:untouched({...row,teacherEdited:true})};
  });
  assert.match(contextTest.entry,/^Galli,\s*[-–]orum$/u,label+JSON.stringify(contextTest));
  for(const key of ['ambiguous','noEvidence','duplicate','manual','edited'])
   assert.equal(contextTest[key],true,label+' Galli '+key);

  // Tres ediciones del examen (no del corpus): una elección léxica docente,
  // una frase que se cambiará y otra frase que debe conservar su vocabulario.
  await page.evaluate(()=>{
   const fields=$('approvedSentenceControls').querySelectorAll('[data-rows] [data-sentence-editor]');
   ['Galli pugnant.','Puella rosas portat.','Puer librum legit.'].forEach((text,index)=>{
    fields[index].value=text;fields[index].dispatchEvent(new InputEvent('input',{bubbles:true}));
   });
   $('glossHideRequired').checked=false;
   $('glossHideRequired').dispatchEvent(new Event('change',{bubbles:true}));
   $('examExtra').value='aurum';$('examExtra').dispatchEvent(new InputEvent('input',{bubbles:true}));
   $('approvedSentenceControls').querySelectorAll('[data-rows] .sentence-lock')[0].click();
   $('approvedSentenceControls').querySelectorAll('[data-rows] .sentence-lock')[2].click();
  });
  const galli=page.locator('#examGlossPending .exam-gloss-review-choice').filter({
   has:page.locator('.exam-review-form').filter({hasText:/^Galli$/})
  });
  await galli.waitFor({state:'attached'});
  const noun=await galli.locator('option').filter({hasText:/Galli,.*orum/}).getAttribute('value');
  assert.notEqual(noun,null,label+': falta la lectura nominal docente de Galli');
  await galli.locator('select').evaluate((node,value)=>{
   node.value=value;node.dispatchEvent(new Event('change',{bubbles:true}));
  },noun);
  const before=await snapshot(page);
  for(const lemma of ['galli','rosa','liber','aurum'])assert(heads(before).includes(lemma),label+': falta '+lemma+' antes de editar');
  assert(before.selected.some(text=>text.includes('Galli')),label+': la elección docente no se refleja');

  // Editar desde la vista previa debe añadir las palabras nuevas y retirar
  // las que ya no están, sin regenerar las otras oraciones ni su lectura.
  await page.evaluate(()=>{
   const slot=$('paper').querySelectorAll('[data-sentence-slot]')[1];
   slot.textContent='Nauta stellas videt.';
   slot.dispatchEvent(new InputEvent('input',{bubbles:true}));
  });
  const edited=await snapshot(page);
  for(const lemma of ['stella','nauta','video','galli','liber','aurum'])assert(heads(edited).includes(lemma),label+': falta '+lemma+' después de editar');
  for(const lemma of ['rosa','puella','porto'])assert(!heads(edited).includes(lemma),label+': quedó vocabulario antiguo: '+lemma);
  assert.equal(edited.choices,before.choices,label+': editar otra oración cambió una elección docente');
  assert.deepEqual(edited.selected,before.selected,label+': se pierde la lectura elegida');

  await page.evaluate(()=>$('approvedSentenceControls').querySelectorAll('[data-rows] .sentence-regenerate')[1].click());
  const replaced=await snapshot(page);
  assert.notEqual(replaced.sentences[1],edited.sentences[1],label+': «Otra» no sustituyó la oración');
  const replacementUnit=await page.evaluate(text=>approvedSentenceBank.find(row=>row.course===currentCourse()&&row.text===text)?.unit,replaced.sentences[1]);
  assert.equal(replacementUnit,8,label+': la sustitución debe priorizar la unidad examinada');
  assert(!heads(replaced).includes('stella'),label+': «Otra» mantuvo el vocabulario de la frase anterior');
  for(const lemma of ['galli','liber','aurum'])assert(heads(replaced).includes(lemma),label+': «Otra» eliminó el vocabulario conservado: '+lemma);
  assert.equal(replaced.choices,before.choices,label+': «Otra» cambió la elección docente');
  assert.deepEqual(replaced.selected,before.selected,label+': «Otra» perdió la lectura docente visible');

  await page.evaluate(()=>$('saveDraft').click());
  await page.evaluate(()=>$('sentenceReroll').click());
  const regenerated=await snapshot(page);
  assert.equal(regenerated.sentences[0],'Galli pugnant.');
  assert.equal(regenerated.sentences[2],'Puer librum legit.');
  assert.equal(regenerated.choices,before.choices,label+': regenerar cambió las decisiones léxicas');
  await page.evaluate(()=>$('restoreDraft').click());
  const restored=await snapshot(page);
  assert.deepEqual(restored.sentences,replaced.sentences,label+': el borrador no recuperó sus oraciones');
  assert.deepEqual(restored.entries,replaced.entries,label+': el borrador no recuperó su vocabulario');
  assert.deepEqual(restored.selected,before.selected,label+': el borrador no conservó la lectura docente');
  assert.equal(restored.choices,before.choices,label+': el borrador alteró las decisiones léxicas');
  // Simula una lectura inequívoca del lector y otra con dos candidatos.
  await page.evaluate(()=>{
   queryExamReader=async (_reader,jobs)=>jobs.map(({words,index,pair})=>{
    if(pair)return {readings:[]};
    if(words[index].toLowerCase()==='testivam')return {readings:[{lemme:'silva'}],
     winner:{lemme:'silva',citation:'silva, –ae',lang:'es',trad:'bosque'}};
    return {readings:[{lemme:'sum'},{lemme:'edo'}]};
   });
   const field=$('approvedSentenceControls').querySelectorAll('[data-rows] [data-sentence-editor]')[1];
   field.value='Testivam testovam videt.';
   field.dispatchEvent(new InputEvent('input',{bubbles:true}));
  });
  await page.waitForFunction(()=>[...document.querySelectorAll('#examSentenceGlossary .gloss-item')]
   .some(node=>/s[iīĭ]lva, –æ/iu.test(node.textContent)));
  assert.equal(await page.locator('#examContextGlossDialog').count(),0);
  assert(await page.evaluate(()=>!Object.entries(examGlossDecisions)
   .some(([identity,choice])=>identity.toLowerCase().includes(',"testovam",')&&choice.automatic)));
  assert((await snapshot(page)).selected.some(line=>line.includes('Galli')),
   label+': la consulta de fondo sustituyó la decisión docente');
  if(courseId==='latin1'){
   // Una glosa propia de una frase revisada se ofrece incluso sin lector.
   await page.evaluate(()=>{
    $('glossHideRequired').checked=false;$('glossVerbs').checked=true;$('glossScope').value='all';
    const field=$('approvedSentenceControls').querySelectorAll('[data-rows] [data-sentence-editor]')[1];
    field.value='Reginæ filius ægrotat.';field.dispatchEvent(new InputEvent('input',{bubbles:true}));
    window.ExaminaFlushSentenceGlossary();
   });
   const witness=page.locator('#examSentenceGlossary [data-exam-gloss-edit]').filter({hasText:/ægroto/i});
   await witness.waitFor();
   assert.match(await witness.textContent(),/estar enfermo/i,label+': glosa contextual española ausente');
   assert(await page.evaluate(()=>[...reviewGlossRows.values()].some(x=>x.source==='exam-bank'&&x.meaning_va==='estar malalt')),label+': glosa valenciana ausente');
   await witness.click();
   await page.locator('#externalGlossMeaning').fill('padecer una enfermedad');
   await page.locator('#examExternalGlossDialog [type=submit]').click();
   await page.waitForFunction(()=>document.querySelector('#examSentenceGlossary').textContent.includes('padecer una enfermedad'));
   await page.evaluate(()=>$('saveDraft').click());
   await page.evaluate(()=>{
    const field=$('approvedSentenceControls').querySelectorAll('[data-rows] [data-sentence-editor]')[1];
    field.value='Reginæ servus ægrotat.';field.dispatchEvent(new InputEvent('input',{bubbles:true}));
    window.ExaminaFlushSentenceGlossary();
   });
   assert(await page.evaluate(()=>![...reviewGlossRows.values()].some(x=>x.source==='exam-bank')),label+': la glosa se ha propagado a texto modificado');
   await page.evaluate(()=>$('restoreDraft').click());
   await page.waitForFunction(()=>document.querySelector('#examSentenceGlossary').textContent.includes('padecer una enfermedad'));
  }
  assert.deepEqual(errors,[],label+': errores JavaScript');
  console.log(label+': vocabulario actualizado al editar y sustituir, elección docente y añadido manual conservados, borrador OK');
 }finally{await context.close()}
}

(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  for(const file of ['index.html','offline.html'])for(const course of ['latin4','latin1'])
   await run(browser,file,course);
 }finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
})().catch(error=>{console.error(error);process.exitCode=1});
