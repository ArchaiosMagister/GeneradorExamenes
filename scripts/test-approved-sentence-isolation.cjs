'use strict';
// El banco de oraciones conserva las decisiones manuales de las otras preguntas.
const assert=require('node:assert/strict');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
 const relative=decodeURIComponent((req.url||'/').split('?')[0]).replace(/^\/+/, '')||'index.html';
 const file=path.resolve(root,relative);
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 fs.readFile(file,(error,bytes)=>{
  if(error){res.writeHead(404).end();return}
  res.setHeader('Content-Type',file.endsWith('.html')?'text/html':file.endsWith('.json')?'application/json':'text/javascript');
  res.end(bytes);
 });
});

async function outsideSentences(page){
 return page.evaluate(()=>{
  const paper=document.getElementById('paper');
  const questions=[...paper.querySelectorAll('.exam-question[data-exam-kind]')]
   .filter(heading=>heading.dataset.examKind!=='sent')
   .map(heading=>{
    const nodes=[];
    for(let node=heading;node;node=node.nextElementSibling){
     if(node!==heading&&(node.matches('.exam-question')||node.id==='answerkey'))break;
     nodes.push(node);
    }
    return {kind:heading.dataset.examKind,text:nodes.map(node=>node.textContent),
     tables:nodes.reduce((count,node)=>count+node.querySelectorAll('tr').length,0),
     items:nodes.reduce((count,node)=>count+node.querySelectorAll('li').length,0)};
   });
  return {questions,header:paper.querySelector('.exam-header')?.textContent,
   scores:window.ExaminaScoring.rows().map(({key,points})=>({key,points}))};
 });
}
async function sentenceState(page){
 return page.evaluate(()=>({
  lines:[...document.querySelectorAll('#paper [data-sentence-slot]')].map(node=>node.textContent),
  locks:[...document.querySelectorAll('#paper [data-sentence-slot]')].map(node=>node.hasAttribute('data-sentence-locked')),
  mode:document.querySelector('#approvedSentenceControls [data-mode]').value,
  difficulty:document.querySelector('#approvedSentenceControls [data-difficulty]').value
 }));
}
async function check(browser,file,selected,courseId){
 const label=file+'/'+courseId+'/'+selected.join('+');
 const context=await browser.newContext({viewport:{width:1450,height:900}});
 if(file==='offline.html')await context.route('**/*',route=>
  route.request().url().endsWith('/offline.html')?route.continue():route.abort());
 const page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 try{
  await page.goto('http://127.0.0.1:'+server.address().port+'/'+file,{waitUntil:'load'});
  await page.waitForFunction(()=>window.ExaminaTeacherLexBankReady===true&&
   window.ExaminaScoring?.rows&&approvedSentenceBank.length===1300);
  await page.evaluate(({selected,courseId})=>{
   const course=$('course');course.value=courseId;course.dispatchEvent(new Event('change',{bubbles:true}));
   const model=$('model');model.value='tablas';model.dispatchEvent(new Event('change',{bubbles:true}));
   document.querySelectorAll('#unitChoices .unit-choice').forEach(input=>
    input.checked=selected.includes(units[Number(input.value)]));
   $('count-sent').value='5';
   examSelectionCache.clear();generate();
   const mode=document.querySelector('#approvedSentenceControls [data-mode]');
   mode.value='automatic';mode.dispatchEvent(new Event('change',{bubbles:true}));
   window.ExaminaFlushSentenceGlossary?.();
  },{selected,courseId});
  const initial=await sentenceState(page);
  assert.equal(initial.lines.length,5,label+': número de oraciones');
  assert(initial.lines.every(text=>text.trim()),label+': generación automática incompleta');

  // Se modifican un término y el enunciado de una pregunta distinta, así como sus puntos.
  const edited=await page.evaluate(({selected,courseId})=>{
   const word=document.querySelector('input[aria-label="Declinación 1"]');
   const score=document.querySelector('#examScoring input[data-scoring-key="'+currentCourse()+'/tablas/decl"]');
   const heading=document.querySelector('#paper .exam-question[data-exam-kind="decl"]');
   if(!word||!score||!heading)throw Error('Faltan controles públicos de declinación');
   word.value='puella, puellae (f.) — edición docente';
   word.dispatchEvent(new InputEvent('input',{bubbles:true}));
   score.value='2.25';score.dispatchEvent(new Event('input',{bubbles:true}));
   heading.append(document.createTextNode(' INDICACIÓN DOCENTE CONSERVADA'));
   heading.dispatchEvent(new InputEvent('input',{bubbles:true}));
   const rows=document.querySelector('#approvedSentenceControls [data-rows]');
   // Separar los contenidos de UD6/UD8 evita exigir una alternativa a la
   // única frase que pudiera reunir por sí sola varios contenidos pendientes.
   if(selected.includes('UD8')){
    ['6.01','6.19','8.13','8.01'].forEach((id,index)=>{
     const sentence=approvedSentenceBank.find(row=>row.id===courseId+'-'+id);
     const input=rows.children[index+1].querySelector('[data-sentence-editor]');
     input.value=sentence.text;
     input.dispatchEvent(new InputEvent('input',{bubbles:true}));
    });
   }
   const field=rows.children[0].querySelector('[data-sentence-editor]');
   field.value='Puella rosam portat.';
   field.dispatchEvent(new InputEvent('input',{bubbles:true}));
   rows.children[0].querySelector('.sentence-lock').click();
   rows.children[2].querySelector('.sentence-lock').click();
   window.ExaminaFlushSentenceGlossary?.();
   return {word:document.querySelector('#paper .exam-nouns thead th[colspan]')?.textContent,
    points:window.ExaminaScoring.rows().find(row=>row.key===courseId+'/tablas/decl')?.points};
  },{selected,courseId});
  assert(edited.word?.includes('edición docente'),label+': el término manual no llegó a la vista previa');
  assert.equal(edited.points,225,label+': puntuación personalizada');
  const baseline=await outsideSentences(page);
  assert(baseline.questions.length>=2,label+': faltan otras preguntas para comprobar aislamiento');
  assert(baseline.questions.find(row=>row.kind==='decl').text.join(' ').includes('INDICACIÓN DOCENTE CONSERVADA'));
  const before=await sentenceState(page);
  assert.deepEqual(before.locks,[true,false,true,false,false]);

  await page.evaluate(()=>{
   document.querySelector('#approvedSentenceControls [data-rows]').children[1].querySelector('.sentence-regenerate').click();
   window.ExaminaFlushSentenceGlossary?.();
  });
  const another=await sentenceState(page);
  assert.notEqual(another.lines[1],before.lines[1],label+': Otra no sustituyó la fila elegida');
  assert.deepEqual(another.lines.filter((_,index)=>index!==1),before.lines.filter((_,index)=>index!==1),
   label+': Otra cambió otras oraciones');
  assert.deepEqual(await outsideSentences(page),baseline,label+': Otra modificó otra pregunta, subapartado o puntuación');

  await page.evaluate(()=>{
   document.getElementById('sentenceReroll').click();
   window.ExaminaFlushSentenceGlossary?.();
  });
  const rerolled=await sentenceState(page);
  for(const index of [0,2])assert.equal(rerolled.lines[index],before.lines[index],label+': cambió una oración bloqueada');
  assert(rerolled.lines.some((text,index)=>!before.locks[index]&&text!==another.lines[index]),
   label+': no se regeneró ninguna oración desbloqueada');
  assert.deepEqual(await outsideSentences(page),baseline,label+': regenerar oraciones modificó otra pregunta');

  // Alterar el examen después de guardarlo impide que una restauración vacía dé un falso positivo.
  await page.evaluate(()=>{
   $('saveDraft').click();
   const word=document.querySelector('input[aria-label="Declinación 1"]');
   word.value='rosa, rosae (f.) — cambio posterior';
   word.dispatchEvent(new InputEvent('input',{bubbles:true}));
   const score=document.querySelector('#examScoring input[data-scoring-key="'+currentCourse()+'/tablas/decl"]');
   score.value='1.5';score.dispatchEvent(new Event('input',{bubbles:true}));
   const field=document.querySelector('#approvedSentenceControls [data-rows] [data-sentence-editor]');
   field.value='Nauta aquam portat.';
   field.dispatchEvent(new InputEvent('input',{bubbles:true}));
  });
  assert.notDeepEqual(await outsideSentences(page),baseline,label+': no se alteró el examen antes de restaurar');
  await page.evaluate(()=>{$('restoreDraft').click();window.ExaminaFlushSentenceGlossary?.()});
  assert.deepEqual(await sentenceState(page),rerolled,label+': restauración de textos, bloqueos o modo');
  assert.deepEqual(await outsideSentences(page),baseline,label+': restaurar perdió ediciones, subapartados o puntos');
  if(courseId==='latin1')assert.deepEqual(await page.evaluate(()=>{
   const rows=[...document.querySelectorAll('#paper [data-analysis-slot] > .exam-form-enunciation')];
   for(const [i,category] of ['adjectives',undefined].entries())
    rows[i].outerHTML=examFormEnunciationMarkup(' (meus, –a, –um)',category);
   $('saveDraft').click();
   $('restoreDraft').click();
   return [...document.querySelectorAll('#paper [data-analysis-slot] > .exam-form-enunciation')].slice(0,2).map(node=>node.textContent.trim());
  }),['(meus, –a, –um)',''],label+': distinguir el posesivo adjetival de un pronombre antiguo');
  assert.deepEqual(errors,[],label+': errores JavaScript');
  console.log('Oraciones aisladas, decisiones docentes y borrador conservados: '+label);
 }finally{await context.close()}
}
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  for(const file of ['index.html','offline.html'])for(const course of ['latin4','latin1'])
   for(const selected of [['UD1'],['UD6','UD8']])await check(browser,file,selected,course);
 }finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
})().catch(error=>{console.error(error);process.exitCode=1});
