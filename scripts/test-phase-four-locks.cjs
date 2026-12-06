'use strict';
// Bloqueos contra el sorteo, no contra la edición manual.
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
async function configure(page,course,model){
 await page.evaluate(({course,model})=>{
  for(const [id,value] of [['course',course],['model',model],['lang','es']]){
   const el=$(id);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));
  }
  const boxes=[...document.querySelectorAll('#unitChoices .unit-choice')];
  for(const el of boxes)el.checked=units[Number(el.value)]==='UD7';
  boxes.find(el=>el.checked)?.dispatchEvent(new Event('change',{bubbles:true}));
  examSelectionCache.clear();if(course==='greek1')greekExamState=null;
  generate();
 },{course,model});
}
async function checkLock(page,kind,options={}){
 const result=await page.evaluate(({kind,options})=>{
  const selector='[data-exam-lock-control="'+kind+':0"]';
  const field=()=>document.querySelector('#examQuestionMenus '+selector);
  const slot=()=>examLockSlot(kind,0);
  const question=options.question||kind;
  const toggle=document.querySelector('#examQuestionMenus [data-question="'+question+'"] > summary input');
  if(toggle&&!toggle.checked)toggle.click();
  const lock=field();
  if(!lock||lock.disabled||!slot())throw Error('Falta bloqueo '+kind);
  const initial=slot();
  lock.click();
  const locked=slot();
  const toggleStable=locked===initial&&examItemLocked(kind,0);
  const before=locked.textContent;
  const original=$('paper').querySelector('.exam-sheet');
  const sibling=examLockSlot(kind,1);
  const siblingText=sibling?.textContent;
  const direct=index=>{
   if(kind.startsWith('lex-'))regenerateLatinLexWord(kind.slice(4),index);
   else if(['change-number','retroversion','roots'].includes(kind))window.ExaminaGreekChoiceGroups.replaceGenerated(kind,index);
   else if(kind==='third')$('latinThirdDeclensionRows')?.querySelector('[data-regenerate-third-declension="'+index+'"]')?.click();
   else if(['latin4-nominal-decl','latin4-nominal-stem'].includes(kind))regenerateLatin4NominalWord(kind,index);
   else regenerateExamWord(kind,index);
  };
  const specialized=()=>document.querySelector('#examQuestionMenus .greek-question-actions [data-regenerate-question="'+kind+'"]');
  const group=()=>{
   if(options.greekCore)return greekRegenerate(options.greekCore);
   if(kind.startsWith('lex-'))return regenerateLatinLexPart(kind.slice(4));
   if(['change-number','retroversion','roots'].includes(kind))return window.ExaminaGreekChoiceGroups.replaceGenerated(kind);
   return regenerateExamQuestion(question);
  };
  const button=lock.closest('.exam-word-editor,.lex-word-control')?.querySelector('button');
  const initialDisabled=button?.disabled??true;
  direct(0);
  const directStable=slot()===locked&&slot().textContent===before;
  if(options.greekCore&&options.expectAlternative){
   const regen=specialized();
   if(!regen||regen.disabled)throw Error('Regeneración parcial griega inaccesible '+kind);
   regen.click();
  }else group();
  const stable=slot()===locked&&slot().textContent===before&&examItemLocked(kind,0);
  const siblingChanged=sibling?examLockSlot(kind,1)!==sibling||examLockSlot(kind,1).textContent!==siblingText:null;
  const sameSheet=original===$('paper').querySelector('.exam-sheet');
  const all=examItemPositions(kind);
  for(const i of all){
   const input=document.querySelector('#examQuestionMenus [data-exam-lock-control="'+kind+':'+i+'"]');
   if(input&&!input.checked)input.click();
  }
  const old=all.map(i=>examLockSlot(kind,i));
  const specializedDisabled=!options.greekCore||specialized()?.disabled===true;
  group();
  const allStable=all.every((i,j)=>examLockSlot(kind,i)===old[j]&&examItemLocked(kind,i));
  const html=window.ExaminaUnifiedCurrentExam()?.html||'';
  return {initialDisabled,toggleStable,directStable,stable,siblingChanged,sameSheet,allStable,specializedDisabled,draft:html.includes('data-exam-item-locked')};
 },{kind,options});
 assert(result.toggleStable,kind+': marcar un bloqueo no puede reconstruir el estímulo ni la pregunta');
 assert(result.initialDisabled,kind+': Otra debe quedar deshabilitado');
 assert(result.directStable&&result.stable&&result.sameSheet,kind+': se alteró una posición protegida: '+JSON.stringify(result));
 if(options.expectAlternative)assert.equal(result.siblingChanged,true,kind+': no se regeneró la posición libre');
 assert(result.allStable&&result.draft,kind+': el bloqueo no se conserva en el borrador o al bloquear todo');
 assert(result.specializedDisabled,kind+': el botón especializado debe quedar inactivo si todas las posiciones están bloqueadas');
 // Al restaurar una copia, el indicador se rehidrata desde el nodo protegido.
 const restored=await page.evaluate(kind=>{
  const saved=window.ExaminaUnifiedCurrentExam();
  const field=()=>document.querySelector('#examQuestionMenus [data-exam-lock-control="'+kind+':0"]');
  field()?.click();
  const unlocked=!examItemLocked(kind,0);
  window.ExaminaUnifiedRestoreDraft(saved);
  return {unlocked,locked:examItemLocked(kind,0),indicator:field()?.checked};
 },kind);
 assert.deepEqual(restored,{unlocked:true,locked:true,indicator:true},kind+': borrador no recuperó bloqueo');
}
async function checkGeneralReroll(page,kind){
 const result=await page.evaluate(kind=>{
  const field=index=>document.querySelector('#examQuestionMenus [data-exam-lock-control="'+kind+':'+index+'"]');
  if(!field(0)?.checked||!field(1)?.checked)throw Error('Faltan bloqueos para sorteo general '+kind);
  field(1).click(); // Una posición libre y otra protegida.
  const sheet=$('paper').querySelector('.exam-sheet');
  const locks=[...sheet.querySelectorAll('[data-exam-item-locked]')].map(node=>[node,node.textContent]);
  const free=examLockSlot(kind,1),freeText=free.textContent;
  const snapshot=()=>examItemPositions(kind).map(index=>[examLockSlot(kind,index).textContent,examItemLocked(kind,index)]);
  const before=snapshot(),scores=window.ExaminaScoring?.total?.();
  const sentences=()=>[...$('paper').querySelectorAll('[data-sentence-slot]')].map(node=>node.textContent);
  const oldSentences=JSON.stringify(sentences());
  const confirm=window.confirm;let message='';
  try{window.confirm=text=>{message=text;return true};$('generate').click()}finally{window.confirm=confirm}
  const preserved=sheet===$('paper').querySelector('.exam-sheet')&&
   locks.every(([node,text])=>node.isConnected&&node.hasAttribute('data-exam-item-locked')&&node.textContent===text);
  const freeChanged=examLockSlot(kind,1)!==free&&examLockSlot(kind,1).textContent!==freeText;
  const unchangedScores=scores===window.ExaminaScoring?.total?.();
  const unchangedSentences=oldSentences===JSON.stringify(sentences());
  // El lote completo es una sola operación de Deshacer.
  $('undoGeneration').click();
  const undo=JSON.stringify(snapshot())===JSON.stringify(before);
  return {preserved,freeChanged,unchangedScores,unchangedSentences,undo,message:message.includes('bloqueados')};
 },kind);
 assert.deepEqual(result,{preserved:true,freeChanged:true,unchangedScores:true,unchangedSentences:true,undo:true,message:true},kind+': sorteo general debe conservar bloqueos, puntuaciones y oraciones; Deshacer debe recuperar el lote entero');
}
async function checkTouchControls(page){
 for(const width of [1180,834,390,320]){
  await page.setViewportSize({width,height:900});
  if(width>950)await page.locator('#examPanelShortcuts>button[data-target="examQuestionSettings"]').click();
  else await page.locator('#examQuestionsTab').click();
  await page.evaluate(()=>{document.querySelector('#examQuestionMenus [data-question="forms"]').open=true});
  const result=await page.evaluate(()=>{
   const input=document.querySelector('[data-exam-lock-control="forms:0"]');
   const label=input?.closest('label'),row=label?.closest('.exam-word-editor');
   const button=row?.querySelector('.exam-regenerate-word');
   if(!label||!row||!button)return null;
   const box=row.getBoundingClientRect(),l=label.getBoundingClientRect(),b=button.getBoundingClientRect();
   return {coarse:matchMedia('(pointer:coarse)').matches,labelHeight:l.height,buttonHeight:b.height,
    fit:[l,b].every(rect=>rect.width>0&&rect.left>=box.left-2&&rect.right<=box.right+2)};
  });
  assert(result&&result.coarse&&result.labelHeight>=44&&result.buttonHeight>=44&&result.fit,
   'Ergonomía táctil '+width+': '+JSON.stringify(result));
  const lock=page.locator('[data-exam-lock-control="forms:0"]');
  const checked=await lock.isChecked();
  await lock.tap();
  assert.equal(await lock.isChecked(),!checked,'La casilla debe reaccionar al toque '+width);
  await lock.tap();
  assert.equal(await lock.isChecked(),checked,'La casilla debe poder restaurarse con otro toque '+width);
 }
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
    await page.waitForFunction(()=>!!$('examPanelShortcuts')&&!!window.ExaminaOfflineLemmatizer.currentData()&&!!latinLexBanks.latin1?.phonetics?.length);
    await configure(page,'latin1','morf');
    await checkLock(page,'forms',{expectAlternative:true});
    const unchangedAnalysis=await page.evaluate(()=>{
     const before=examItemPositions('forms').map(index=>examLockSlot('forms',index));
     const host=document.querySelector('#examQuestionMenus [data-question="forms"]');
     const fields=[...host.querySelectorAll('input[type="number"]')];
     if(fields.length<2)return false;
     fields.forEach(field=>field.dispatchEvent(new Event('change',{bubbles:true})));
     return before.length>0&&before.every((node,index)=>examLockSlot('forms',index)===node&&examItemLocked('forms',index));
    });
    assert(unchangedAnalysis,'Confirmar la misma cantidad/cuota no debe regenerar formas ni perder bloqueos');
    await checkLock(page,'third',{question:'latin-third-declension'});
    await configure(page,'latin4','tablas');
    await checkLock(page,'lex-prefixes',{question:'lex'});
    await checkLock(page,'latin4-nominal-decl',{expectAlternative:true});
    await checkLock(page,'latin4-nominal-stem',{expectAlternative:true});
    await checkLock(page,'third',{question:'latin4-nominal-table'});
    // Una casilla de bloqueo no es un cambio en el número de filas; un ajuste
    // real que pudiera perder estímulos protegidos debe rechazarse.
    const rejected=await page.evaluate(()=>{
     const count=$('latinThirdDeclensionCount'),before=count.value;
     const row=examLockSlot('third',0);
     count.dispatchEvent(new Event('change',{bubbles:true}));
     if(examLockSlot('third',0)!==row||!examItemLocked('third',0))return false;
     $('latinThirdDeclensionAdjectives').dispatchEvent(new Event('change',{bubbles:true}));
     if(examLockSlot('third',0)!==row||!examItemLocked('third',0))return false;
     count.value=String(Number(before)+1);count.dispatchEvent(new Event('change',{bubbles:true}));
     if(count.value!==before||examNumberCommitted.get(count)!==before)return false;
     count.value='';count.dispatchEvent(new Event('change',{bubbles:true}));
     return count.value===before&&examNumberCommitted.get(count)===before&&examLockSlot('third',0)===row&&examItemLocked('third',0);
    });
    assert(rejected,'Cantidad de filas protegidas no debe cambiar');
    // Ocultar/mostrar una pregunta y cambiar ES/VA no deben alterar su estímulo.
    const preserved=await page.evaluate(()=>{
     const kind='latin4-nominal-decl',row=examLockSlot(kind,0),text=row.textContent;
     const toggle=()=>document.querySelector('#examQuestionMenus [data-question="'+kind+'"] .exam-question-toggle');
     toggle().click();toggle().click();
     const restored=examLockSlot(kind,0);
     const omitted=!!restored&&restored.textContent===text&&examItemLocked(kind,0);
     $('lang').value='va';$('lang').dispatchEvent(new Event('change',{bubbles:true}));
     const translated=examLockSlot(kind,0);
     const localized=!!translated&&translated.textContent===text&&examItemLocked(kind,0)&&
      !!document.querySelector('#examQuestionMenus [data-exam-lock-control="'+kind+':0"]:checked');
     $('lang').value='es';$('lang').dispatchEvent(new Event('change',{bubbles:true}));
     return {omitted,localized};
    });
    assert.deepEqual(preserved,{omitted:true,localized:true},'Omisión y cambio de idioma deben conservar bloqueo');
    await checkGeneralReroll(page,'latin4-nominal-decl');
    await configure(page,'greek1','complete');
    await page.waitForFunction(()=>!!document.querySelector('[data-exam-lock-control="change-number:0"]'));
    await checkLock(page,'change-number',{expectAlternative:true});
    await checkLock(page,'forms',{greekCore:'forms',expectAlternative:true});
    await checkLock(page,'decl',{greekCore:'declension'});
    await checkLock(page,'verb',{greekCore:'conjugation'});
    await checkLock(page,'etymology',{greekCore:'etymology'});
    await checkGeneralReroll(page,'forms');
    await checkTouchControls(page);
    assert.deepEqual(errors,[],file+': errores JS');
    console.log(engine+' '+file+': bloqueos individuales, sorteo parcial y general, Deshacer, borrador, aislamiento y ergonomía táctil OK');
   }finally{await context.close()}
  }
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
})().catch(error=>{console.error(error);process.exitCode=1});
