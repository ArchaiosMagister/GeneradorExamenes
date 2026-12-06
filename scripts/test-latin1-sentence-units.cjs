'use strict';
// La gramática de las oraciones sigue UD1–10 sin desdoblar los bloques léxicos.
const assert=require('node:assert/strict');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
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

async function ready(page){
 await page.waitForFunction(()=>window.ExaminaTeacherLexBankReady===true&&
  window.ExaminaScoring?.rows&&approvedSentenceBank.filter(row=>row.course==='latin1').length===750);
}
async function sentenceState(page){
 return page.evaluate(()=>{
  const panel=$('approvedSentenceControls'),list=$('paper').querySelector('.exam-sentences');
  const lines=[...$('paper').querySelectorAll('[data-sentence-slot]')].map(node=>node.textContent);
  return {
   hidden:panel.hidden,override:sentenceSelection().units,resolved:sentenceExamUnits(),
   checked:[...panel.querySelectorAll('[data-sentence-unit]:checked')].map(input=>Number(input.dataset.sentenceUnit)),
   stored:list?.getAttribute('data-sentence-units')??null,
   mode:panel.querySelector('[data-mode]').value,lines,
   records:lines.map(text=>{
    const row=approvedSentenceBank.find(item=>item.course==='latin1'&&item.text===text);
    return row?{id:row.id,unit:row.unit}:null;
   })
  };
 });
}
async function outsideSentences(page){
 return page.evaluate(()=>{
  // Las huellas evitan volcar todo el vocabulario si falla la comparación.
  const fingerprint=value=>{
   const text=JSON.stringify(value);let hash=2166136261;
   for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
   return {length:text.length,hash:hash>>>0};
  };
  const paper=$('paper');
  const questions=[...paper.querySelectorAll('.exam-question[data-exam-kind]')]
   .filter(heading=>heading.dataset.examKind!=='sent')
   .map(heading=>{
    const content=[];
    for(let node=heading;node;node=node.nextElementSibling){
     if(node!==heading&&(node.matches('.exam-question')||node.id==='answerkey'))break;
     content.push(node.textContent);
    }
    return {kind:heading.dataset.examKind,content};
   });
  return {
   units:selectedUnits(false),cumulative:$('cumulative').checked,
   vocabulary:fingerprint(latinSharedBank.vocabulary('latin1',selectedUnits())),
   required:fingerprint(examRequired.filter(row=>row.course==='latin1')),
   header:paper.querySelector('.exam-header')?.textContent,
   questions,scores:window.ExaminaScoring.rows().map(({key,points})=>({key,points}))
  };
 });
}
async function chooseSentenceUnits(page,wanted){
 await page.evaluate(wanted=>{
  // Cada clic puede reconstruir los controles: consultar el nodo vigente.
  for(let unit=1;unit<=10;unit++){
   const input=$('approvedSentenceControls').querySelector('[data-sentence-unit="'+unit+'"]');
   if(!input)throw Error('Falta la casilla de gramática UD'+unit);
   if(input.checked!==wanted.includes(unit))input.click();
  }
 },wanted);
}
async function chooseGeneralBlock(page,first){
 await page.evaluate(first=>{
  const label=units.find(unit=>new RegExp('^UD'+first+'\\D+'+(first+1)+'$','u').test(unit));
  if(!label)throw Error('Falta el bloque léxico UD'+first+'–'+(first+1));
  document.querySelectorAll('#unitChoices .unit-choice').forEach(input=>
   input.checked=units[Number(input.value)]===label);
  generate();
 },first);
}
function assertGenerated(state,ceiling,label){
 assert.equal(state.lines.length,5,label+': número de oraciones');
 assert.equal(new Set(state.lines).size,5,label+': oraciones repetidas');
 assert(state.records.every(row=>row&&row.unit<=ceiling),label+': una oración supera la unidad gramatical seleccionada');
 assert(state.records.some(row=>row.unit===ceiling),label+': no se representa la unidad seleccionada');
}

async function check(browser,file,language){
 const label=file+'/'+language;
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 if(file==='offline.html')await context.route('**/*',route=>
  new URL(route.request().url()).pathname==='/offline.html'?route.continue():route.abort());
 const page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 try{
  await page.goto('http://127.0.0.1:'+server.address().port+'/'+file,{waitUntil:'load'});
  await ready(page);
  await page.evaluate(language=>{
   for(const[id,value]of[['course','latin1'],['model','tablas'],['lang',language]]){
    const input=$(id);input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}));
   }
   $('count-sent').value='5';$('cumulative').checked=false;saveSentenceLines([]);
   examSelectionCache.clear();
  },language);
  await chooseGeneralBlock(page,9);
  const inherited=await sentenceState(page);
  assert.equal(inherited.hidden,false,label+': falta el selector de Latín I');
  assert.equal(inherited.override,null,label+': las unidades deben seguir inicialmente al examen');
  assert.deepEqual(inherited.resolved,[9,10],label+': UD9–10 debe representar ambas unidades gramaticales');
  assert.deepEqual(inherited.checked,[9,10],label+': casillas iniciales incorrectas');
  const baseline=await outsideSentences(page);
  assert(baseline.questions.length>=2,label+': faltan otras preguntas para comprobar aislamiento');

  await chooseSentenceUnits(page,[9]);
  let state=await sentenceState(page);
  assert.deepEqual(state.override,[9]);
  assert.deepEqual(state.resolved,[9]);
  assert.deepEqual(state.lines,inherited.lines,label+': elegir unidades ha modificado los textos');
  assert.deepEqual(await outsideSentences(page),baseline,label+': elegir UD9 ha alterado el examen o su léxico');
  await page.evaluate(()=>{
   const mode=$('approvedSentenceControls').querySelector('[data-mode]');
   mode.value='automatic';mode.dispatchEvent(new Event('change',{bubbles:true}));
  });
  const ninth=await sentenceState(page);
  assertGenerated(ninth,9,label+'/UD9');
  assert.deepEqual(await outsideSentences(page),baseline,label+': generar UD9 ha modificado otras preguntas');

  await chooseSentenceUnits(page,[10]);
  state=await sentenceState(page);
  assert.deepEqual(state.override,[10]);
  assert.deepEqual(state.resolved,[10]);
  assert.deepEqual(state.lines,ninth.lines,label+': elegir UD10 ha regenerado antes de solicitarlo');
  assert.deepEqual(await outsideSentences(page),baseline,label+': elegir UD10 ha alterado los bloques léxicos');
  await page.evaluate(()=>$('approvedSentenceControls').querySelector('[data-reroll]').click());
  const tenth=await sentenceState(page);
  assertGenerated(tenth,10,label+'/UD10');
  assert.deepEqual(JSON.parse(tenth.stored),[10],label+': falta la selección gramatical en el borrador');
  assert.deepEqual(await outsideSentences(page),baseline,label+': regenerar UD10 ha modificado otras preguntas');

  // Verificar restauración real: guardar, cambiar configuración/textos y recargar.
  await page.evaluate(()=>$('saveDraft').click());
  await chooseSentenceUnits(page,[9]);
  await page.evaluate(()=>$('approvedSentenceControls').querySelector('[data-reroll]').click());
  state=await sentenceState(page);
  assertGenerated(state,9,label+'/antes de restaurar');
  assert.notDeepEqual(state.lines,tenth.lines,label+': no se alteró el examen antes de restaurar');
  await page.reload({waitUntil:'load'});
  await ready(page);
  await page.evaluate(()=>$('restoreDraft').click());
  state=await sentenceState(page);
  assert.deepEqual(state,tenth,label+': el borrador no restaura unidades, modo y textos tras recargar');
  assert.deepEqual(await outsideSentences(page),baseline,label+': restaurar cambia los bloques léxicos u otras preguntas');

  await page.evaluate(()=>$('approvedSentenceControls').querySelector('[data-follow-exam-units]').click());
  state=await sentenceState(page);
  assert.equal(state.override,null,label+': no se ha restablecido el seguimiento del examen');
  assert.deepEqual(state.resolved,[9,10]);
  assert.equal(state.stored,null,label+': queda guardada una selección específica ya desactivada');
  assert.deepEqual(state.lines,tenth.lines,label+': restablecer seguimiento ha alterado textos');
  assert.deepEqual(await outsideSentences(page),baseline);

  // Un borrador anterior no tenía atributo de unidades gramaticales.
  await chooseSentenceUnits(page,[9]);
  await page.evaluate(()=>{
   const draft=window.ExaminaUnifiedCurrentExam();
   delete draft.sentenceState;
   const holder=document.createElement('div');holder.innerHTML=draft.html;
   holder.querySelectorAll('[data-sentence-units]').forEach(node=>node.removeAttribute('data-sentence-units'));
   draft.html=holder.innerHTML;window.ExaminaUnifiedRestoreDraft(draft);
  });
  state=await sentenceState(page);
  assert.equal(state.override,null,label+': el borrador antiguo hereda una selección específica ajena');
  assert.deepEqual(state.resolved,[9,10]);
  assert.deepEqual(state.lines,tenth.lines,label+': migrar el borrador antiguo cambia sus textos');

  // UD11–12 es un bloque léxico: no implica por sí mismo la UD10 gramatical.
  await chooseGeneralBlock(page,11);
  const eleventh=await sentenceState(page),lastBaseline=await outsideSentences(page);
  assert.equal(eleventh.hidden,false,label+': con UD11–12 debe poder escogerse una unidad gramatical');
  assert.equal(eleventh.override,null);
  assert.deepEqual(eleventh.resolved,[],label+': UD11–12 se ha convertido implícitamente en una unidad del cuaderno');
  assert.deepEqual(eleventh.checked,[]);
  await page.evaluate(()=>$('approvedSentenceControls').querySelector('[data-reroll]').click());
  assert.deepEqual((await sentenceState(page)).lines,eleventh.lines,label+': se ha sorteado sin unidad gramatical');
  assert.deepEqual(await outsideSentences(page),lastBaseline);

  await chooseSentenceUnits(page,[10]);
  assert.deepEqual((await sentenceState(page)).lines,eleventh.lines,label+': elegir una unidad modifica textos sin solicitarlo');
  assert.deepEqual(await outsideSentences(page),lastBaseline,label+': el ámbito gramatical modifica UD11–12 léxica');
  await page.evaluate(()=>$('approvedSentenceControls').querySelector('[data-reroll]').click());
  const explicit=await sentenceState(page);
  assertGenerated(explicit,10,label+'/UD10 explícita');
  assert.deepEqual(await outsideSentences(page),lastBaseline);
  await page.evaluate(()=>$('approvedSentenceControls').querySelector('[data-follow-exam-units]').click());
  state=await sentenceState(page);
  assert.equal(state.override,null);assert.deepEqual(state.resolved,[]);
  assert.deepEqual(state.lines,explicit.lines,label+': restablecer seguimiento ha perdido textos');
  // Rotación local persistente, sin incorporar identificadores de repaso.
  const rotation=await page.evaluate(()=>JSON.parse(localStorage.getItem('examina_latin1_exam_sentence_rotation_v1')||'[]'));
  assert(rotation.length>=5,label+': no se guarda el historial de rotación');
  assert(rotation.every(id=>/^latin1-\d+\.\d+$/.test(id)),label+': historial contaminado');
  await page.reload();await page.waitForFunction(()=>approvedSentenceBank.filter(row=>row.course==='latin1').length===750);
  assert.deepEqual(await page.evaluate(()=>latin1ExamRotation.slice()),rotation,label+': se pierde el historial al recargar');
  assert.deepEqual(errors,[],label+': errores JavaScript');
  console.log(label+': UD9/UD10 independientes, léxico intacto, selección explícita con UD11–12 y borradores nuevos/anteriores OK');
 }finally{await context.close()}
}

(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  for(const file of ['index.html','offline.html'])for(const language of ['es','va'])
   await check(browser,file,language);
 }finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
})().catch(error=>{console.error(error);process.exitCode=1});
