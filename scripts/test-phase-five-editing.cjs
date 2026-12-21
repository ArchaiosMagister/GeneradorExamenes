'use strict';
// Reproducir pulsaciones reales consecutivas, enlaces rehidratados y edición
// táctil de lecturas ya aceptadas, sin depender de un lector remoto.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright'),engine=process.env.EXAM_TEST_BROWSER||'chromium';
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
async function configure(page,course,model,unit){
 await page.evaluate(({course,model,unit})=>{
  for(const [id,value] of [['course',course],['model',model],['lang','es']]){
   const control=$(id);control.value=value;control.dispatchEvent(new Event('change',{bubbles:true}));
  }
  const boxes=[...document.querySelectorAll('#unitChoices .unit-choice')];
  for(const input of boxes)input.checked=units[Number(input.value)]===unit;
  boxes.find(input=>input.checked)?.dispatchEvent(new Event('change',{bubbles:true}));
  examSelectionCache.clear();if(course==='greek1')greekExamState=null;
  generate();
 },{course,model,unit});
}
async function checkTyping(page,kind,word,other){
 const initial=page.locator('#paper [data-exam-editor-key*="/'+kind+':"]').first();
 const key=await initial.getAttribute('data-exam-editor-key');
 assert(key,kind+': falta clave estable');
 const target=page.locator('#paper [data-exam-editor-key="'+key+'"]');
 const input=page.locator('#examQuestionMenus input[data-exam-editor-key="'+key+'"]');
 assert.equal(await input.count(),1,kind+': campo único');
 await page.locator('#examPanelShortcuts>button[data-target="examQuestionSettings"]').click();
 await input.evaluate(node=>{node.closest('details').open=true});
 const before=await target.evaluate(node=>{
  window.phaseFiveSheet=$('paper').querySelector('.exam-sheet');window.phaseFiveTarget=node;
  return [...$('paper').querySelectorAll('[data-exam-editor-key]')].filter(el=>el!==node).map(el=>[el.dataset.examEditorKey,el.textContent]);
 });
 await target.evaluate(node=>{
  node.focus();const range=document.createRange();range.selectNodeContents(node);
  const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
 });
 let typed='';
 for(const letter of Array.from(word)){
  typed+=letter;await page.keyboard.insertText(letter);
  assert.equal(await target.textContent(),typed,kind+': vista tras pulsación '+typed);
  assert.equal(await input.inputValue(),typed,kind+': editor tras pulsación '+typed);
 }
 assert(await target.evaluate(node=>node===window.phaseFiveTarget&&$('paper').querySelector('.exam-sheet')===window.phaseFiveSheet),
  kind+': escribir no debe sustituir nodos');
 await input.fill('');await input.focus();
 let reverse='';
 for(const letter of Array.from(other)){
  reverse+=letter;await page.keyboard.insertText(letter);
  assert.equal(await input.inputValue(),reverse,kind+': campo tras pulsación inversa '+reverse);
  assert.equal(await target.textContent(),reverse,kind+': vista tras pulsación inversa '+reverse);
 }
 assert.equal(await target.textContent(),other,kind+': edición inversa tras pulsaciones');
 assert.deepEqual(await target.evaluate(node=>[...$('paper').querySelectorAll('[data-exam-editor-key]')]
  .filter(el=>el!==node).map(el=>[el.dataset.examEditorKey,el.textContent])),before,kind+': otro estímulo alterado');
 // Simular un nodo rehidratado con las claves persistentes y sin WeakMap.
 await target.evaluate(node=>node.replaceWith(node.cloneNode(true)));
 await target.evaluate(node=>{
  node.focus();const range=document.createRange();range.selectNodeContents(node);
  const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
 });
 await page.keyboard.insertText(word);
 assert.equal(await input.inputValue(),word,kind+': campo con referencia previa');
 await input.fill(other);
 assert.equal(await target.textContent(),other,kind+': el campo debe localizar el nodo vigente');
 const draft=await page.evaluate(()=>window.ExaminaUnifiedCurrentExam());
 await page.evaluate(d=>window.ExaminaUnifiedRestoreDraft(d),draft);
 await input.evaluate(node=>{node.closest('details').open=true});
 assert.equal(await input.inputValue(),other,kind+': rehidratación de borrador');
 assert.equal(await target.textContent(),other);
 await input.fill(word);
 assert.equal(await target.textContent(),word,kind+': edición tras recuperación');
}
async function checkRepeatedGloss(page){
 await configure(page,'latin1','mixto','UD7');
 const identities=await page.evaluate(()=>{
  examQuestionChoiceState['latin1/mixto/sent']=true;
  $('autoGloss').checked=true;$('glossHideRequired').checked=false;
  sentenceSelection().mode='manual';
  $('count-sent').value='2';
  $('newSentences').value='lupum videt.\nlupum timet.';
  $('newSentences').dispatchEvent(new Event('input',{bubbles:true}));
  generate();
  $('lang').value='va';$('lang').dispatchEvent(new Event('change',{bubbles:true}));
  refreshSentenceGlossary();
  const ids=[...examGlossCandidates].filter(([,row])=>row.form==='lupum').map(([identity])=>identity);
  if(ids.length!==2)throw Error('Faltan dos apariciones de lupum: '+ids.length);
  for(const id of ids)delete examGlossDecisions[id];
  examGlossDecisions[ids[1]]={source:'collatinus',automatic:true,entry:'lupus, –i',meaning:'lobo',meaning_va:'llop'};
  refreshSentenceGlossary();
  return ids;
 });
 await page.setViewportSize({width:390,height:844});
 await page.locator('#examPreviewTab').click();
 const glossary=page.locator('#examSentenceGlossary');
 const dialog=page.locator('#examExternalGlossDialog');
 const item=glossary.locator('.gloss-item[data-exam-gloss-edit]').filter({hasText:'llop'});
 assert.equal(await item.count(),1,'El lema debe aparecer una sola vez');
 assert.equal(await item.getAttribute('data-exam-gloss-edit'),identities[1]);
 await item.tap();
 await dialog.locator('#externalGlossMeaning').fill('llop ferotge');
 await dialog.getByRole('button',{name:'Guarda els canvis',exact:true}).click();
 await dialog.waitFor({state:'detached'});
 // Completar posteriormente la primera aparición con una decisión automática.
 // Su lema, enunciado y castellano son iguales: no puede eliminar la
 // traducción valenciana corregida en la segunda aparición.
 await page.evaluate(ids=>{
  examGlossDecisions[ids[0]]={source:'collatinus',automatic:true,entry:'lupus, –i',meaning:'lobo',meaning_va:'llop'};
  refreshSentenceGlossary();
 },identities);
 assert.equal(await glossary.locator('.gloss-item').filter({hasText:/^lupus/}).count(),1,'Lema duplicado');
 assert.equal(await glossary.locator('.gloss-item').filter({hasText:'llop ferotge'}).count(),1,
  'Una aparición automática ocultó la corrección docente valenciana');
 const snapshot=await page.evaluate(()=>window.ExaminaUnifiedCurrentExam());
 assert.equal(snapshot.externalGloss[identities[1]].meaning_va,'llop ferotge');
 await page.evaluate(d=>{examGlossDecisions={};window.ExaminaUnifiedRestoreDraft(d);refreshSentenceGlossary()},snapshot);
 assert.equal(await glossary.locator('.gloss-item').filter({hasText:'llop ferotge'}).count(),1,
  'Restaurar el borrador perdió una edición de lema repetido');
 await page.setViewportSize({width:1180,height:900});
}
async function checkGloss(page,course,model,unit,form,citation,meaning,changed,translationVa){
 await configure(page,course,model,unit);
 const data=await page.evaluate(({course,model,form,citation,meaning})=>{
  examQuestionChoiceState[course+'/'+model+'/sent']=true;
  $('autoGloss').checked=true;$('glossHideRequired').checked=false;
  sentenceSelection().mode='manual';
  $('newSentences').value=form+'.';$('newSentences').dispatchEvent(new Event('input',{bubbles:true}));
  generate();refreshSentenceGlossary();
  const identity=[...examGlossCandidates].find(([,row])=>row.form===form)?.[0];
  if(!identity)throw Error('Forma no analizada '+form);
  const row=examGlossCandidates.get(identity);
  // El mismo formato de decisión que utiliza la lematización automática.
  // Se evita depender de la disponibilidad o las versiones del lector remoto.
  const source=course==='greek1'?'eulexis':'collatinus';
  examGlossDecisions[identity]={source,automatic:true,entry:citation,meaning,meaning_va:''};
  saveExamGlossDecisions();refreshSentenceGlossary();
  window.phaseFiveReaderCalls=0;
  window.queryExamReader=async()=>{window.phaseFiveReaderCalls++;throw Error('No debe consultar de nuevo')};
  return {identity,source};
 },{course,model,form,citation,meaning});
 await page.setViewportSize({width:390,height:844});
 await page.locator('#examPreviewTab').click();
 const glossary=page.locator('#examSentenceGlossary');
 const item=glossary.locator('.gloss-item[data-exam-gloss-edit]').filter({hasText:meaning});
 assert.equal(await item.count(),1,'Falta entrada editable de '+data.source);
 const dialog=page.locator('#examExternalGlossDialog');
 await item.tap();
 await dialog.waitFor();
 const entry=dialog.locator('#externalGlossEntry'),gloss=dialog.locator('#externalGlossMeaning');
 assert(await entry.isVisible()&&await gloss.isVisible(),'Teclado sin campos visibles');
 assert.equal(await entry.inputValue(),citation);
 assert.equal(await gloss.inputValue(),meaning);
 assert.equal(await page.evaluate(()=>document.activeElement?.id),'externalGlossEntry');
 await gloss.fill(changed);
 await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();
 await dialog.waitFor({state:'detached'});
 assert.equal(await item.count(),1,'Cancelar cambió el vocabulario');
 await item.tap();
 // Se edita sin abrir el selector ni efectuar otra consulta.
 await entry.fill(citation);
 await gloss.fill(changed);
 await dialog.getByRole('button',{name:'Guardar cambios',exact:true}).click();
 await dialog.waitFor({state:'detached'});
 assert.equal(await glossary.locator('.gloss-item').filter({hasText:changed}).count(),1);
 const saved=await page.evaluate(()=>window.ExaminaUnifiedCurrentExam());
 assert.equal(saved.externalGloss[data.identity].meaning,changed);
 assert.equal(saved.externalGloss[data.identity].automatic,false);
 assert.equal(saved.externalGloss[data.identity].teacherEdited,true);
 await page.evaluate(()=>{
  $('lang').value='va';$('lang').dispatchEvent(new Event('change',{bubbles:true}));
 });
 // La retroversión puede añadir otras fichas editables antes de esta.
 const sameEntry=glossary.locator('.gloss-item[data-exam-gloss-edit='+JSON.stringify(data.identity)+']');
 assert.equal(await sameEntry.count(),1,'Se perdió la identidad del lema al cambiar de lengua');
 await sameEntry.tap();
 assert.equal(await entry.inputValue(),citation);
 await gloss.fill(translationVa);
 await dialog.getByRole('button',{name:'Guarda els canvis',exact:true}).click();
 await dialog.waitFor({state:'detached'});
 const bilingual=await page.evaluate(()=>window.ExaminaUnifiedCurrentExam());
 assert.equal(bilingual.externalGloss[data.identity].meaning,changed);
 assert.equal(bilingual.externalGloss[data.identity].meaning_va,translationVa);
 await page.evaluate(({draft,identity})=>{
  delete examGlossDecisions[identity];
  window.ExaminaUnifiedRestoreDraft(draft);refreshSentenceGlossary();
 },{draft:bilingual,identity:data.identity});
 assert.equal(await glossary.locator('.gloss-item').filter({hasText:translationVa}).count(),1,'No recuperó la traducción editada');
 const exported=await page.evaluate(()=>{
  const original=$('examSentenceGlossary'),pdf=window.ExaminaPdfExport.prepareDocument();
  return {word:wordBlock(original),pdf:pdf.querySelector('#examSentenceGlossary').textContent,calls:window.phaseFiveReaderCalls};
 });
 assert(exported.word.includes(translationVa)&&exported.pdf.includes(translationVa),'Exportación no conserva la edición');
 assert(!/Guarda els canvis|Edita el vocabulari|Canviar/.test(exported.word+exported.pdf),'Control de edición en exportación');
 assert.equal(exported.calls,0,'Se volvió a consultar el lector');
 await page.setViewportSize({width:1180,height:900});
}
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await pw[engine].launch({headless:true});
 try{
  for(const file of ['index.html','offline.html']){
   const context=await browser.newContext({viewport:{width:1180,height:900},hasTouch:true});
   await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    return url.hostname==='127.0.0.1'&&(file!=='offline.html'||url.pathname==='/offline.html')?route.continue():route.abort();
   });
   const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
   try{
    await page.goto('http://127.0.0.1:'+server.address().port+'/'+file);
    await page.waitForFunction(()=>!!$('examPanelShortcuts')&&!!window.ExaminaOfflineLemmatizer.currentData()&&!!window.ExaminaTeacherLexBankReady);
    await configure(page,'latin1','morf','UD7');
    await checkTyping(page,'forms','petiverat','periculis');
    await checkTyping(page,'verb','amaverat','portavit');
    await configure(page,'greek1','morphology','UD7');
    await checkTyping(page,'forms','λόγου','λύει');
    await configure(page,'greek1','complete','UD7');
    await checkTyping(page,'forms','λόγου','λύει');
    await checkGloss(page,'latin1','mixto','UD7','lupum','lupus, –i','lobo','lobo feroz','llop ferotge');
    await checkGloss(page,'greek1','complete','UD8','κροκόδειλον','κροκόδειλος, -ου (ὁ)','cocodrilo','cocodrilo grande','cocodril gran');
    await checkRepeatedGloss(page);
    assert.deepEqual(errors,[],file+': errores JS');
    console.log(engine+' '+file+': pulsaciones sucesivas, edición inversa, recuperación, glosario táctil sin red y exportaciones OK');
   }finally{await context.close()}
  }
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
})().catch(error=>{console.error(error);process.exitCode=1});
