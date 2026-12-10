'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(__dirname,'..');

function zipEntry(buffer,wanted){
 let pos=0;
 while(pos+30<=buffer.length&&buffer.readUInt32LE(pos)===0x04034b50){
  const method=buffer.readUInt16LE(pos+8),size=buffer.readUInt32LE(pos+18);
  const nameLength=buffer.readUInt16LE(pos+26),extraLength=buffer.readUInt16LE(pos+28);
  const name=buffer.toString('utf8',pos+30,pos+30+nameLength);
  const begin=pos+30+nameLength+extraLength;
  if(name===wanted){assert.equal(method,0);return buffer.toString('utf8',begin,begin+size)}
  pos=begin+size;
 }
 throw new Error('Falta '+wanted);
}
const server=http.createServer((request,response)=>{
 const raw=decodeURIComponent((request.url||'/').split('?')[0]).replace(/^\/+/,'')||'index.html';
 const file=path.resolve(root,raw);
 if(!file.startsWith(root+path.sep)){response.writeHead(403).end();return}
 fs.readFile(file,(error,bytes)=>{
  if(error){response.writeHead(404).end();return}
  const type=file.endsWith('.html')?'text/html':file.endsWith('.js')?'text/javascript':
   file.endsWith('.json')?'application/json':'application/octet-stream';
  response.setHeader('Content-Type',type+'; charset=utf-8');response.end(bytes);
 });
});
async function configure(page,course,model,unit){
 await page.evaluate(({course,model,unit})=>{
  const c=document.getElementById('course');c.value=course;
  c.dispatchEvent(new Event('change',{bubbles:true}));
  const m=document.getElementById('model');m.value=model;
  m.dispatchEvent(new Event('change',{bubbles:true}));
  const controls=[...document.querySelectorAll('#unitChoices .unit-choice')];
  for(const el of controls)el.checked=units[Number(el.value)]===unit;
  controls.find(el=>el.checked)?.dispatchEvent(new Event('change',{bubbles:true}));
  examSelectionCache.clear();
  if(course==='greek1')greekExamState=null;
  generate();
 },{course,model,unit});
 await page.waitForFunction(()=>!!document.querySelector('#paper .exam-sheet'));
 await page.locator('#examPanelShortcuts>button[data-target="examQuestionSettings"]').click();
}
async function bidirectionalGeneric(page,course,model,kind){
 const panel=page.locator('#examQuestionMenus [data-question="'+kind+'"]');
 await panel.evaluate(el=>el.open=true);
 const input=panel.locator('.question-editor input[data-exam-editor-link]').first();
 const count=await input.count();
 if(!count)return false;
 const id=await input.getAttribute('data-exam-editor-link');
 const target=page.locator('#paper [data-exam-editor-link="'+id+'"]');
 assert.equal(await target.count(),1,'Editor sin nodo vinculado: '+course+'/'+model+'/'+kind);
 const initial=await page.evaluate(()=>{
  const nodes=[...document.querySelectorAll('#paper [data-exam-editor-link]')];
  window.__linkedRoot=document.querySelector('#paper .exam-sheet');
  window.__linkedCache=new Map(examSelectionCache);
  return {other:nodes.map(node=>[node.dataset.examEditorLink,node.textContent])};
 });
 const value=(course==='greek1'?'δοκιμή':'probāre')+'_'+kind+'_'+model;
 await input.fill(value);
 assert((await target.textContent()).includes(value),
  course+'/'+model+'/'+kind+': menú no actualiza vista previa');
 const afterMenu=await page.evaluate(()=>{
  const nodes=[...document.querySelectorAll('#paper [data-exam-editor-link]')];
  return {other:nodes.map(node=>[node.dataset.examEditorLink,node.textContent]),
   stableCache:examSelectionCache.size===window.__linkedCache.size&&
    [...examSelectionCache].every(([key,value])=>window.__linkedCache.get(key)===value),
   stableRoot:document.querySelector('#paper .exam-sheet')===window.__linkedRoot};
 });
 const unchanged=initial.other.filter(([otherId])=>otherId!==id);
 assert.deepEqual(afterMenu.other.filter(([otherId])=>otherId!==id),unchanged,
  course+'/'+model+'/'+kind+': editar ha modificado otros campos');
 assert(afterMenu.stableCache,course+'/'+model+'/'+kind+': el editor ha regenerado la selección');
 assert(afterMenu.stableRoot,course+'/'+model+'/'+kind+': se reconstruyó toda la vista previa');

 const otherValue=(course==='greek1'?'ἄλλος':'alter')+'_'+kind+'_'+model;
 const reverse=await page.evaluate(({id,kind,value})=>{
  const target=document.querySelector('#paper [data-exam-editor-link="'+id+'"]');
  let text=value;
  if(kind==='etymology')text='a. '+value+':';
  else if(target.textContent.trim().endsWith(':'))text=value+':';
  target.textContent=text;
  target.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:value}));
  return {preview:target.textContent,linkedInput:document.querySelector('input[data-exam-editor-link="'+id+'"]')?.value};
 },{id,kind,value:otherValue});
 assert.equal(reverse.linkedInput,otherValue,
  course+'/'+model+'/'+kind+': la vista previa no actualiza el campo del menú');
 assert.equal(await input.inputValue(),otherValue);
 return {kind,menuValue:value,previewValue:otherValue,id};
}
async function checkLex(page,course='latin1'){
 const kinds=course==='latin1'?['preverbs','phonetics','prefixes','latinisms']:['phonetics','prefixes'];
 const panel=page.locator('#examQuestionMenus [data-question="lex"]');
 await panel.evaluate(el=>el.open=true);
 const checked=[];
 for(const kind of kinds){
  const input=page.locator('#'+(kind==='preverbs'?'lex-verb-0':'lex-edit-'+kind+'-0'));
  if(!(await input.count()))continue;
  const preview=page.locator('#paper [data-lex-slot="'+kind+':0"] i');
  if(!(await preview.count()))continue;
  const before=await page.evaluate(()=>Object.fromEntries([...examSelectionCache].filter(([key])=>key.includes('lex-'))));
  const manual='edicion_'+kind;
  await input.fill(manual);
  assert.equal(await preview.textContent(),manual,kind+': entrada de menú no cambia vista');
  const reverse='desde_vista_'+kind;
  // Simular la sustitución completa por teclado en el área editable.
  // Los <i> son hosts anidados: fill() no siempre selecciona su contenido.
  await preview.focus();
  await preview.evaluate(node=>{
   const selection=window.getSelection(),range=document.createRange();
   range.selectNodeContents(node);selection.removeAllRanges();selection.addRange(range);
  });
  await page.keyboard.insertText(reverse);
  assert.equal(await preview.textContent(),reverse,kind+': el navegador no sustituyó la forma');
  assert.equal(await input.inputValue(),reverse,kind+': vista no actualiza el campo');
  const after=await page.evaluate(()=>Object.fromEntries([...examSelectionCache].filter(([key])=>key.includes('lex-'))));
  assert.deepEqual(Object.keys(after).sort(),Object.keys(before).sort(),kind+': edición cambió firmas de filtros');
  for(const key of Object.keys(before)){
   const old=before[key],latest=after[key];
   assert(Array.isArray(latest));
   if(!key.includes('lex-'+kind))assert.deepEqual(latest,old,kind+': editó otra subpregunta');
  }
  checked.push(kind);
 }
 return checked;
}
async function checkLatinManualEnunciations(page,course,model){
 await configure(page,course,model,'UD7');
 for(const kind of model==='morf'?['verb','forms']:['forms']){
  const panel=page.locator('#examQuestionMenus [data-question="'+kind+'"]');
  await panel.evaluate(el=>el.open=true);
  const input=panel.locator('.question-editor input[data-exam-editor-link]').first();
  const id=await input.getAttribute('data-exam-editor-link');
  const target=page.locator('#paper [data-exam-editor-link="'+id+'"]');
  const candidate=await page.evaluate(({id,kind})=>{
   const target=document.querySelector('#paper [data-exam-editor-link="'+id+'"]');
   const chosen=selectedUnits(),verbs=latinMorphologyVerbPool(chosen).map(x=>({...x,category:'verbs'}));
   const pool=kind==='verb'?verbs:latinExamFormCandidates(chosen,true).flat().concat(verbs);
   const key=form=>mNormalize(form).toLowerCase().replace(/\s+/g,' ');
   const byForm=new Map();
   for(const item of pool){
    const form=latinExamSurface(item.form,item.entry);
    const html=latinMorphologyEnunciationHtml(item,chosen);
    if(!byForm.has(key(form)))byForm.set(key(form),{form,html:new Set()});
    byForm.get(key(form)).html.add(html);
   }
   const selected=[...byForm.values()].find(x=>x.html.size===1&&[...x.html][0]&&
    key(x.form)!==key(target.textContent)&&!target.parentElement.textContent.includes(x.form));
   if(!selected)throw Error('Sin candidato inequívoco '+kind);
   const div=document.createElement('div');div.innerHTML=[...selected.html][0];
   return {form:selected.form,expected:div.textContent};
  },{id,kind});
  await input.fill(candidate.form);
  assert.equal(await target.textContent(),candidate.form,course+'/'+kind+': forma manual');
  const lemma=target.locator('xpath=following-sibling::*[1]');
  assert.equal(await lemma.textContent(),candidate.expected,course+'/'+kind+': enunciado manual');
  await input.fill('forma_desconocida_123');
  assert.equal(await lemma.textContent(),'',course+'/'+kind+': lema obsoleto');
  await target.focus();
  await target.evaluate(node=>{
   const selection=window.getSelection(),range=document.createRange();
   range.selectNodeContents(node);selection.removeAllRanges();selection.addRange(range);
  });
  await page.keyboard.insertText(candidate.form);
  assert.equal(await input.inputValue(),candidate.form);
  assert.equal(await lemma.textContent(),candidate.expected,course+'/'+kind+': enunciado desde vista previa');
  if(kind==='forms')assert((await target.evaluate(node=>node.parentElement.textContent)).includes(':'),
   course+': edición eliminó los dos puntos');
 }
}
async function checkManualLookupOutsideSelection(page){
 await configure(page,'latin1','tablas','UD1');
 await page.waitForFunction(()=>window.ExaminaOfflineLemmatizer.currentData());
 const form=page.locator('#paper [data-analysis-slot] > i').first();
 const link=await form.getAttribute('data-exam-editor-link');
 const input=page.locator('input[data-exam-editor-link="'+link+'"]');
 await input.evaluate(node=>node.closest('details').open=true);
 assert.equal(await page.evaluate(()=>manualMorphEnunciations('forms').has('regem')),false);
 await input.fill('regem');
 assert.equal(await form.locator('xpath=following-sibling::*[1]').textContent(),' (rex, regis, m.)');
 const styles=await page.evaluate(()=>{
  const heading=document.createElement('th');
  heading.innerHTML=examParadigmHeading('civis, –is (m. o f.)','declension');
  const indicator=heading.querySelector('.exam-paradigm-indicator');
  const slot=document.querySelector('#paper [data-analysis-slot]');
  return {gender:indicator?.textContent,nested:!!indicator?.closest('i'),
   word:wordInline(heading),analysis:wordInline(slot)};
 });
 assert.equal(styles.gender,'(m. o f.)');
 assert.equal(styles.nested,false);
 assert.match(styles.word,/<w:rPr><w:b\/><\/w:rPr><w:t xml:space="preserve">\(m\. o f\.\)<\/w:t>/);
 assert.match(styles.analysis,/<w:r><w:t xml:space="preserve">, m\.\)<\/w:t>/);
}
async function checkManualSubjunctives(page){
 await configure(page,'latin1','morf','UD7');
 await page.waitForFunction(()=>window.ExaminaOfflineLemmatizer.currentData());
 const cases=await page.evaluate(()=>{
  const checks=[
   ['amo, amavi, amatum (1ª)',['amem','amarem','amaverim','amavissem','amer','amarer','amatus sim','amatae essent']],
   ['moneo, monui, monitum (2ª)',['moneam','monerem','monuerim','monuissem']],
   ['mitto, misi, missum (3ª)',['mittam','mitterem','miserim','misissem','mittatur']],
   ['audio, audivi, auditum (4ª)',['audiam','audirem','audiverim','audivissem']],
   ['capio, cepi, captum (mx.)',['capiam','caperem','ceperim','cepissem']],
   ['sum, fui – (irr.)',['sim','essem','fuerim','fuissem']],
   ['possum, potui – (irr.)',['possim','possem','potuerim','potuissem']],
   ['proficiscor, profectus sum (3ª)',['proficiscar','proficiscerer','profectus sim','profectae essent']],
   ['audeo, ausus sum (2ª)',['audeam','auderem','ausus sim','ausi essent']]
  ];
  return checks.flatMap(([entry,forms])=>forms.filter(form=>!manualLatinSubjunctiveForms(entry).includes(form)).map(form=>entry+' '+form));
 });
 assert.deepEqual(cases,[],'Subjuntivos no reconocidos por la referencia manual');
 const panel=page.locator('#examQuestionMenus [data-question="verb"]');
 await panel.evaluate(el=>el.open=true);
 const input=panel.locator('.question-editor input[data-exam-editor-link]').first();
 const id=await input.getAttribute('data-exam-editor-link');
 const target=page.locator('#paper [data-exam-editor-link="'+id+'"]');
 const citation=target.locator('xpath=following-sibling::*[1]');
 await input.fill('essem');
 await page.waitForFunction(id=>/sum/i.test(document.querySelector('#paper [data-exam-editor-link="'+id+'"]').nextElementSibling.textContent),id);
 assert.equal(await target.textContent(),'essem');
 await page.evaluate(()=>{
  window.__oldManualReader=queryExamReader;
  window.__manualReaderCalls=[];
  window.queryExamReader=async(name,word)=>{
   window.__manualReaderCalls.push([name,word]);
   await new Promise(resolve=>setTimeout(resolve,300));
   return [{lemme:'exsibilo',school:{category:'verb',entry:'exsibilo, exsibilavi, exsibilatum (1ª)',complete:true}}];
  };
 });
 try{
  await input.fill('exsibilavissem');
  await page.waitForFunction(()=>window.__manualReaderCalls.some(([n,w])=>n==='Collatinus'&&w==='exsibilavissem'));
  await page.waitForFunction(id=>/exsibilo/i.test(document.querySelector('#paper [data-exam-editor-link="'+id+'"]').nextElementSibling.textContent),id);
  await input.fill('exsibilaverim');
  await page.waitForFunction(()=>window.__manualReaderCalls.some(([,w])=>w==='exsibilaverim'));
  await input.fill('essem');
  await page.waitForTimeout(500);
  assert.match(await citation.textContent(),/\bsum\b/i);
  assert.doesNotMatch(await citation.textContent(),/exsibilo/i);
 }finally{await page.evaluate(()=>{window.queryExamReader=window.__oldManualReader;delete window.__oldManualReader;})}
}
async function checkGreekManualEnunciations(page,model){
 await configure(page,'greek1',model,'UD7');
 const target=page.locator('#paper [data-greek-form-surface],#paper [data-analysis-slot] > i').first();
 const link=await target.getAttribute('data-exam-editor-link');
 const input=page.locator('input[data-exam-editor-link="'+link+'"]');
 await input.evaluate(node=>node.closest('details').open=true);
 const candidates=await target.evaluate(node=>{
  const index=manualMorphEnunciations('forms');
  return [...index].filter(([key,values])=>key!==manualMorphFormKey(node.textContent,true)&&
   values.size===1&&[...values][0]).slice(0,2).map(([key,values])=>{
    const span=document.createElement('span');span.innerHTML=[...values][0];
    return {key,expected:span.textContent};
   });
 });
 assert.equal(candidates.length,2);
 const lemma=target.locator('xpath=following-sibling::*[1]');
 await input.fill(candidates[0].key);
 assert.equal(await lemma.textContent(),candidates[0].expected);
 await target.focus();
 await target.evaluate(node=>{
  const selection=window.getSelection(),range=document.createRange();
  range.selectNodeContents(node);selection.removeAllRanges();selection.addRange(range);
 });
 await page.keyboard.insertText(candidates[1].key);
 assert.equal(await input.inputValue(),candidates[1].key);
 assert.equal(await lemma.textContent(),candidates[1].expected);
}
async function checkFile(browser,filename){
 const context=await browser.newContext({viewport:{width:1400,height:960},acceptDownloads:true});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('http://127.0.0.1:'+server.address().port+'/'+filename,{waitUntil:'load'});
 await page.waitForFunction(()=>document.getElementById('course')&&document.getElementById('examQuestionMenus'));
 const cases=[
  ['latin1','tablas','UD7',['decl','verb','forms','pronouns']],
  ['latin1','morf','UD7',['decl','verb','forms','pronouns']],
  ['latin1','mixto','UD7',['forms']],
  ['latin4','tablas','UD7',['decl','verb','forms']],
  ['greek1','complete','UD7',['decl','verb','forms','etymology']],
  ['greek1','morphology','UD7',['decl','verb','forms','pronouns']],
  ['greek1','translation','UD7',['forms','etymology']]
 ];
 let checked=0;
 for(const [course,model,unit,kinds] of cases){
  await configure(page,course,model,unit);
  for(const kind of kinds){
   const result=await bidirectionalGeneric(page,course,model,kind);
   if(result)checked++;
  }
 }
 assert(checked>=18,filename+': cobertura insuficiente de editores: '+checked);
 for(const model of ['tablas','morf','mixto'])await checkLatinManualEnunciations(page,'latin1',model);
 await checkLatinManualEnunciations(page,'latin4','tablas');
 await checkManualLookupOutsideSelection(page);
 await checkManualSubjunctives(page);
 for(const model of ['complete','morphology'])await checkGreekManualEnunciations(page,model);
 // Las tablas de pronombres usan diez filas cuando hay repertorio suficiente.
 await configure(page,'latin1','morf','UD7');
 const latinPronouns=await page.locator('#paper .exam-pronouns tbody tr').count();
 assert.equal(latinPronouns,10,filename+': Latín I morfología no presenta diez pronombres');
 await configure(page,'greek1','morphology','UD12');
 const greekPronouns=await page.locator('#paper .exam-pronouns tbody tr').count();
 assert.equal(greekPronouns,10,filename+': Griego I morfología no presenta diez pronombres');
 // En el examen completo el enunciado se imprime después de la palabra,
 // y el editor recalcula la entrada léxica sin incluirla en el campo de forma.
 await configure(page,'greek1','complete','UD12');
 const greekFull=await page.evaluate(()=>{
  examQuestionChoiceState['greek1/complete/pronouns']=true;
  greekExamState=null;generate();
  const forms=[...document.querySelectorAll('#paper .exam-form')];
  const withLemma=forms.filter(row=>row.querySelector('[data-greek-form-surface]')&&
   row.querySelector('.exam-form-enunciation'));
  return {pronouns:document.querySelectorAll('#paper .exam-pronouns tbody tr').length,
   totalForms:forms.length,withLemma:withLemma.length,
   targets:forms.filter(row=>!!row.querySelector('[data-greek-form-surface]')).length,
   allReadOnly:withLemma.every(row=>row.querySelector('.exam-form-enunciation').contentEditable==='false')};
 });
 assert.equal(greekFull.pronouns,0,filename+': Griego I completo debe conservar las cinco alternativas acordadas, sin pregunta de pronombres independiente');
 assert.equal(await page.locator('#paper [data-greek-option]').count(),7,filename+': cinco alternativas morfosintácticas y dos de plurilingüismo');
 assert(greekFull.totalForms>0&&greekFull.withLemma>0&&greekFull.allReadOnly&&
  greekFull.targets===greekFull.totalForms,
  filename+': enunciados griegos ausentes o forma editable sin destino único: '+JSON.stringify(greekFull));
 const formRow=page.locator('#paper .exam-form:has(.exam-form-enunciation)').first();
 assert((await formRow.locator('.exam-form-enunciation').textContent()).trim());
 const formSurface=formRow.locator('[data-greek-form-surface]');
 const formLink=await formSurface.getAttribute('data-exam-editor-link');
 assert(formLink,filename+': la forma griega no está enlazada con el menú');
 const formInput=page.locator('input[data-exam-editor-link="'+formLink+'"]');
 assert.equal(await formInput.count(),1,filename+': enlace de la forma perdido o duplicado');
 await formInput.fill('δοκιμαστική_μορφή');
 assert.equal(await formSurface.textContent(),'δοκιμαστική_μορφή',
  filename+': editar campo griego no cambia la forma');
 assert.equal(await formRow.locator('.exam-form-enunciation').textContent(),'',
  filename+': la forma griega desconocida conserva un lema obsoleto');
 await formSurface.evaluate(node=>{
  node.textContent='ἄλλη_μορφή';
  node.dispatchEvent(new InputEvent('input',{bubbles:true}));
 });
 assert.equal(await formInput.inputValue(),'ἄλλη_μορφή',
  filename+': editar la forma griega en Word/HTML no actualiza el campo');
 assert.equal(await formRow.locator('.exam-form-enunciation').textContent(),'',
  filename+': la edición desconocida desde vista conserva un lema obsoleto');
 // Latín I: vocabulario léxico y sus cuatro campos bidireccionales.
 await configure(page,'latin1','tablas','UD9–10');
 const checkedLex=await checkLex(page);
 assert.deepEqual(checkedLex,['preverbs','phonetics','prefixes','latinisms'],
  filename+': faltan campos editables de léxico');
 // Recuperar un ejercicio para comprobar los sintagmas editables por líneas.
 await configure(page,'latin1','morf','UD7');
 const morph=await page.evaluate(()=>{
  const slots=[...document.querySelectorAll('#paper [data-syntagm-slot]>i')];
  return {count:slots.length,terms:slots.map(x=>x.textContent)};
 });
 assert(morph.count>=2,filename+': no hay sintagmas para sincronizar');
 const syllabi=['bonus, –a, –um + puer, –i','magnus, –a, –um + oppidum, –i'];
 // El editor masivo se conserva, pero ahora vive en Opciones avanzadas.
 await page.locator('#exam-ui-bulk').evaluate(el=>el.open=true);
 const textarea=page.locator('#morphSyntagms');
 await textarea.fill(syllabi.join('\n'));
 const typed=await page.evaluate(()=>[...document.querySelectorAll('#paper [data-syntagm-slot]>i')].map(x=>x.textContent));
 assert.deepEqual(typed.slice(0,2),syllabi,filename+': textarea no actualiza sintagmas');
 assert.deepEqual(typed.slice(2),morph.terms.slice(2),filename+': textarea alteró otros sintagmas');
 const linked=page.locator('#paper [data-syntagm-slot="0"]>i');
 await linked.focus();
 await linked.evaluate(node=>{
  const selection=window.getSelection(),range=document.createRange();
  range.selectNodeContents(node);selection.removeAllRanges();selection.addRange(range);
 });
 await page.keyboard.insertText('pulcher, –chra, –chrum + puella, –æ');
 assert((await textarea.inputValue()).startsWith('pulcher, –chra, –chrum + puella, –æ'),
  filename+': editar sintagma en vista previa no actualiza el textarea');
 const linkedId=await linked.getAttribute('data-exam-editor-link');
 assert.equal(await page.locator('input[data-exam-editor-link="'+linkedId+'"]').inputValue(),
  'pulcher, –chra, –chrum + puella, –æ',filename+': editor individual de sintagma desincronizado');

 // Las oraciones deben conservar su sincronización previa en ambas direcciones.
 await configure(page,'latin1','mixto','UD6');
 await page.locator('#group-sentences').evaluate(el=>el.open=true);
 await page.locator('#sentenceBulk').evaluate(el=>el.open=true);
  await page.locator('#newSentences').fill('Puella in villa laborat.\nNauta navigat.');
 const sentence=page.locator('#paper [data-sentence-slot="0"]');
 assert.equal(await sentence.textContent(),'Puella in villa laborat.');
 await sentence.fill('Puer amat.');
 assert((await page.locator('#newSentences').inputValue()).startsWith('Puer amat.'),
  filename+': oraciones no sincronizadas');
 // Fase 1: conservar las ediciones al alternar preguntas y restaurar borradores.
 for(const [course,model,unit] of [['latin1','tablas','UD7'],['latin1','morf','UD7'],['latin4','tablas','UD7'],['greek1','morphology','UD7'],['greek1','complete','UD7']]){
  await configure(page,course,model,unit);
  await page.locator('#examQuestionPicker').evaluate(node=>node.open=true);
  const formToggle=page.locator('[data-question-choice="forms"] input');
  if(!await formToggle.isChecked())await formToggle.check();
  const word=page.locator('#paper [data-exam-editor-key*="/forms:"]').first();
  assert(await word.count(),course+'/'+model+': falta enlace estable de análisis');
  const marker=course==='greek1'?'ἄλλο_δοκιμή':'ædificāre_fase1';
  const key=await word.getAttribute('data-exam-editor-key');
  const field=page.locator('#examQuestionMenus input[data-exam-editor-key="'+key+'"]');
  await page.locator('#examQuestionMenus [data-question="forms"]').evaluate(node=>node.open=true);
  await field.fill(marker);
  const scoreKey=await page.evaluate(()=>{
   window.ExaminaScoring.sync();
   const row=window.ExaminaScoring.rows().find(x=>x.key.endsWith('/forms'));
   if(!row)return null;
   const control=[...document.querySelectorAll('input[data-scoring-key]')].find(x=>x.dataset.scoringKey===row.key&&!x.disabled);
   if(!control)return null;
   control.value='1,75';control.dispatchEvent(new Event('input',{bubbles:true}));
   return row.key;
  });
  await word.evaluate(node=>window.examinaPhase1PreservedNode=node);
  const toggle=page.locator('[data-question-choice="verb"] input');
  const was=await toggle.isChecked();
  await toggle.setChecked(!was);
  assert.equal(await word.textContent(),marker,course+'/'+model+': activar/desactivar verbo alteró análisis');
  assert(await word.evaluate(node=>node===window.examinaPhase1PreservedNode),course+'/'+model+': sustituyó un nodo ajeno a la activación');
  await toggle.setChecked(was);
  assert.equal(await word.textContent(),marker,course+'/'+model+': reactivar verbo alteró análisis');
  await formToggle.uncheck();
  assert.equal(await word.count(),0,course+'/'+model+': análisis no omitido');
  await formToggle.check();
  assert.equal(await word.textContent(),marker,course+'/'+model+': no recuperó edición del apartado omitido');
  assert.equal(await field.inputValue(),marker,course+'/'+model+': campo no rehidratado');
  await formToggle.uncheck();
  // Cambiar la cantidad mediante el control real de otra pregunta.
  await page.locator('#examQuestionMenus [data-question="verb"] input[type="number"]').first().evaluate(input=>{
   const value=Number(input.value);
   input.value=String(value===1?2:1);input.dispatchEvent(new Event('change',{bubbles:true}));
  });
  assert.equal(await word.count(),0,course+'/'+model+': la pregunta omitida apareció al cambiar otra cantidad');
  await page.evaluate(()=>{$('lang').value=$('lang').value==='va'?'es':'va';$('lang').dispatchEvent(new Event('change',{bubbles:true}))});
  assert.equal(await word.count(),0,course+'/'+model+': el idioma reactivó una pregunta omitida');
  const saved=await page.evaluate(()=>window.ExaminaUnifiedCurrentExam());
  if(scoreKey)assert.equal(saved.scores[scoreKey],175,course+'/'+model+': puntos de apartado omitido');
  assert(saved.questionActivation.omitted.some(([name])=>name.endsWith(':forms')));
  await formToggle.check();
  await page.evaluate(d=>window.ExaminaUnifiedRestoreDraft(d),saved);
  assert.equal(await formToggle.isChecked(),false,course+'/'+model+': borrador no recuperó inclusión');
  await formToggle.check();
  assert.equal(await word.textContent(),marker,course+'/'+model+': borrador no recuperó apartado omitido');
  const live=await word.evaluate(node=>{window.examinaPhase1LocaleNode=node;return node.textContent});
  const languageBefore=await page.locator('#lang').inputValue();
  await page.evaluate(()=>{$('lang').value=$('lang').value==='va'?'es':'va';$('lang').dispatchEvent(new Event('change',{bubbles:true}))});
  assert.equal(await word.textContent(),live,course+'/'+model+': cambio de idioma alteró la forma editada');
  assert(await word.evaluate(node=>node===window.examinaPhase1LocaleNode),course+'/'+model+': idioma sustituyó un nodo académico');
  assert.equal(await field.inputValue(),live,course+'/'+model+': idioma desincronizó el campo');
  if(scoreKey)assert.equal(await page.evaluate(key=>window.ExaminaScoring.snapshot()[key],scoreKey),175,course+'/'+model+': idioma alteró puntuación');
  const lang=languageBefore==='va'?'es':'va';
  const heading=await page.evaluate(()=>{
   const word=$('paper').querySelector('[data-exam-editor-key*="/forms:"]');
   const option=word?.closest('.greek-choice-option');
   if(option)return option.querySelector('.greek-choice-subquestion')?.textContent||'';
   return $('paper').querySelector('.exam-question[data-exam-kind="forms"],.exam-question[data-morph-kind="forms"],.exam-question[data-greek-kind="forms"]')?.textContent||'';
  });
  assert.match(heading,lang==='va'?/anàlisi|analitza|analitzar/i:/análisis|analiza|analizar/i,course+'/'+model+': enunciado no localizado');
  await page.evaluate(()=>{$('lang').value='es';$('lang').dispatchEvent(new Event('change',{bubbles:true}))});
 }
 // Fase 1: los cambios de metadatos nunca regeneran el contenido.
 await configure(page,'latin1','morf','UD7');
 const headerCheck=await page.evaluate(()=>{
  const word=$('paper').querySelector('[data-analysis-slot] > i');
  word.textContent='ædificāre_fase1';word.dispatchEvent(new Event('input',{bubbles:true}));
  $('name').value='Examen personalizado';$('name').dispatchEvent(new Event('input',{bubbles:true}));
  $('seed').value='B';$('seed').dispatchEvent(new Event('input',{bubbles:true}));
  const header=$('paper').querySelector('.exam-header-line:first-child');
  const seed=header.firstElementChild.textContent.endsWith(' · B');
  $('term').value='3';$('term').dispatchEvent(new Event('change',{bubbles:true}));
  const term=header.lastElementChild.textContent===trimesterHeading();
  const stable=word.isConnected&&word.textContent==='ædificāre_fase1';
  const offered=$('morphOffer');offered.value=String(Number(offered.value)===3?4:3);
  offered.dispatchEvent(new Event('change',{bubbles:true}));
  const afterOffer=word.isConnected&&word.textContent==='ædificāre_fase1';
  $('sheetType').value='review';$('sheetType').dispatchEvent(new Event('change',{bubbles:true}));
  const afterReview=word.isConnected&&word.textContent==='ædificāre_fase1'&&
   header.firstElementChild.textContent.startsWith('Examen personalizado');
  const draft=window.ExaminaUnifiedCurrentExam();
  $('seed').value='A';$('term').value='1';
  window.ExaminaUnifiedRestoreDraft(draft);
  const restored=$('seed').value==='B'&&$('term').value==='3';
  $('sheetType').value='exam';$('sheetType').dispatchEvent(new Event('change',{bubbles:true}));
  return {seed,term,stable,afterOffer,afterReview,restored};
 });
 assert(Object.values(headerCheck).every(Boolean),filename+': metadatos/configuración '+JSON.stringify(headerCheck));

 // El filtro de un subapartado de léxico no debe reconstruir los demás.
 await configure(page,'latin1','tablas','UD9–10');
 const lexFilter=await page.evaluate(()=>{
  const word=$('paper').querySelector('[data-analysis-slot] > i');
  const other=$('paper').querySelector('[data-lex-slot="preverbs:0"] i');
  if(!word||!other||!$('lex-parity'))return false;
  word.textContent='servōrum_fase1';word.dispatchEvent(new Event('input',{bubbles:true}));
  other.textContent='amō_fase1';other.dispatchEvent(new Event('input',{bubbles:true}));
  const selector=$('lex-parity');selector.value=selector.value==='odd'?'even':'odd';
  selector.dispatchEvent(new Event('change',{bubbles:true}));
  return word.isConnected&&other.isConnected&&word.textContent==='servōrum_fase1'&&other.textContent==='amō_fase1'&&
   !!$('paper').querySelector('[data-lex-kind="latinisms"]');
 });
 assert(lexFilter,filename+': un filtro de latinismos alteró otro ejercicio');

 // Añadir y quitar una forma conserva los términos ya editados, incluso
 // dentro de la propia alternativa griega.
 await configure(page,'greek1','complete','UD7');
 const greekChange=await page.evaluate(()=>{
  const word=$('paper').querySelector('[data-greek-form-surface]');
  const other=$('paper').querySelector('.greek-choice-option[data-greek-option="declension"] table');
  if(!word||!other)return false;
  word.textContent='ἄλλο_δοκιμή';word.dispatchEvent(new Event('input',{bubbles:true}));
  const candidate=greekChoicePool('forms').find(item=>!greekExamState.ids.forms.includes(item.id));
  if(!candidate)return false;
  greekAddChoice('forms',candidate.id);
  const added=word.isConnected&&other.isConnected&&word.textContent==='ἄλλο_δοκιμή'&&greekExamState.ids.forms.includes(candidate.id);
  greekRemoveChoice('forms',candidate.id);
  return added&&word.isConnected&&other.isConnected&&word.textContent==='ἄλλο_δοκιμή'&&!greekExamState.ids.forms.includes(candidate.id);
 });
 assert(greekChange,filename+': añadir/quitar forma griega alteró otra edición');

 await configure(page,'latin1','mixto','UD6');
 await page.locator('#group-sentences').evaluate(el=>el.open=true);
 await page.locator('#sentenceBulk').evaluate(el=>el.open=true);
  await page.locator('#newSentences').fill('Puer amat.');

 // Glosario real: resolver formas del banco y textos introducidos manualmente.
 await page.evaluate(()=>{
  $('autoGloss').checked=true;$('glossHideRequired').checked=false;
  sentenceSelection().mode='manual';
  $('newSentences').value='Dux urbem petiverat.\\nPoeta de periculis narrat.'.replace(/\\n/g,'\n');
  $('newSentences').dispatchEvent(new Event('input',{bubbles:true}));
  refreshSentenceGlossary();
 });
 await page.waitForFunction(()=>['pericul','pet'].every(stem=>
  [...document.querySelectorAll('#examSentenceGlossary .gloss-item')].some(node=>node.textContent.toLowerCase().includes(stem))));
 const examples=await page.evaluate(()=>[...document.querySelectorAll('#examSentenceGlossary .gloss-item')].map(node=>node.textContent).join(' '));
 assert.match(examples,/pericul[\s\S]*?peligro/i);
 assert.match(examples,/peto[\s\S]*?pedir/i);
 // Un fallo transitorio no debe convertir una palabra desconocida en una
 // consulta ya completada. Simulación de transporte; no depende de la red.
 await page.evaluate(()=>{
  window.__glossReaderCalls=0;
  window.queryExamReader=async (_reader,jobs)=>{
   window.__glossReaderCalls++;
   if(window.__glossReaderCalls===1)throw Error('Fallo temporal de prueba');
   return jobs.map(job=>job.words[job.index].toLowerCase()==='margaritae'?
    {readings:[{lemme:'margarita'}],winner:{lemme:'margarita',citation:'margarita, –æ',lang:'es',trad:'perla'}}:{readings:[]});
  };
  $('newSentences').value='Margaritae.';
  $('newSentences').dispatchEvent(new Event('input',{bubbles:true}));
  // Simular el texto de un sorteo para probar el reintento sin tocar el banco.
  // La consulta de red de oraciones manuales sigue siendo explícita.
  sentenceSelection().mode='automatic';
  refreshSentenceGlossary();
 });
 await page.waitForFunction(()=>window.__glossReaderCalls>=2&&
  [...document.querySelectorAll('#examSentenceGlossary .gloss-item')].some(node=>/margarita.*perla/i.test(node.textContent)),{},{timeout:20000});
 await page.locator('#sentenceBulk').evaluate(el=>el.open=true);
  await page.locator('#newSentences').fill('Puer amat.');
 // Word debe reflejar lo que está en la vista después de la edición.
 const pending=page.waitForEvent('download');
 await page.evaluate(()=>exportWord(false));
 const downloaded=await pending;
 const xml=zipEntry(fs.readFileSync(await downloaded.path()),'word/document.xml');
 assert(xml.includes('Puer amat.'),filename+': Word no recoge la edición de vista previa');
 assert.deepEqual(errors,[],filename+': errores JavaScript de navegador');
 await context.close();
 return checked;
}
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true});
 try{
  const online=await checkFile(browser,'index.html');
  const offline=await checkFile(browser,'offline.html');
  console.log('SINCRONIZACIÓN BIDIRECCIONAL OK: '+online+' y '+offline+
   ' editores morfológicos, léxico, sintagmas, oraciones y Word.');
 }finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
})().catch(error=>{console.error(error);process.exitCode=1});
