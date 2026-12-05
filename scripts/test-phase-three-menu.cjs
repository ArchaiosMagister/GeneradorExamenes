'use strict';
// Menús localizados, un solo control por acción y estado académico intacto.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(__dirname,'..'),engine=process.env.EXAM_TEST_BROWSER||'chromium';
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
async function setCourse(page,course,model){
 await page.evaluate(({course,model})=>{
  for(const [id,value] of [['course',course],['model',model]]){
   const el=$(id);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));
  }
  const boxes=[...document.querySelectorAll('#unitChoices .unit-choice')];
  for(const el of boxes)el.checked=units[Number(el.value)]==='UD7';
  boxes.find(el=>el.checked)?.dispatchEvent(new Event('change',{bubbles:true}));
  generate();
 },{course,model});
}
async function setLanguage(page,language){
 await page.evaluate(lang=>{
  $('lang').value=lang;$('lang').dispatchEvent(new Event('change',{bubbles:true}));
 },language);
 await page.waitForFunction(lang=>document.querySelector('#examPanelShortcuts [data-target="examQuestionSettings"]')?.textContent===(lang==='va'?'Preguntes':'Preguntas'),language);
}
async function latin(page){
 await setCourse(page,'latin1','tablas');
 const lex=await page.evaluate(()=>{
  const located=id=>$(id)?.closest('[data-lex-part]')?.dataset.lexPart;
  const ids=['lex-prefix','lex-parity','lex-from','lex-to'];
  const header=document.querySelector('#examQuestionMenus [data-question="forms"] .exam-question-name');
  return {groups:ids.map(located),unique:ids.every(id=>document.querySelectorAll('#'+id).length===1),
   header:header?.textContent,norms:document.querySelector('[data-lex-part="phonetics"] .lex-part-filters [data-lat1-phonetic-norms]')!==null};
 });
 assert.deepEqual(lex.groups,['prefixes','latinisms','latinisms','latinisms']);
 assert(lex.unique&&lex.norms,'Duplicidad de filtros o normas fuera de su subapartado');
 assert.equal(lex.header,'Análisis morfológico de palabras sueltas');
 const manual='æquōra pœtæ ācu\u0304s';
 const key=await page.evaluate(value=>{
  const toggle=document.querySelector('#examQuestionMenus [data-question="forms"] > summary input');
  if(!toggle.checked)toggle.click();
  const field=document.querySelector('#examQuestionMenus [data-question="forms"] input[data-exam-editor-link]');
  if(!field)throw Error('Falta el editor de formas');
  field.value=value;field.dispatchEvent(new InputEvent('input',{bubbles:true}));
  return field.dataset.examEditorKey;
 },manual);
 await setLanguage(page,'va');
 const va=await page.evaluate(key=>{
  const p=document.querySelector('#examQuestionMenus [data-question="forms"]');
  const field=[...p.querySelectorAll('input[data-exam-editor-key]')].find(x=>x.dataset.examEditorKey===key);
  const target=[...$('paper').querySelectorAll('[data-exam-editor-key]')].find(x=>x.dataset.examEditorKey===key);
  return {title:p.querySelector('.exam-question-name').textContent,status:p.querySelector('.exam-question-status').textContent,
   include:p.querySelector('.exam-question-toggle').getAttribute('aria-label'),
   field:field?.value,preview:target?.textContent,
   course:$('course').selectedOptions[0].textContent,
   scope:$('glossScope').querySelector('[value=all]').textContent,
   filter:$('lex-parity').querySelector('[value=odd]').textContent,
   link:[...document.querySelectorAll('#examPanelShortcuts button')].every(b=>b.getAttribute('aria-controls')===b.dataset.target)};
 },key);
 assert.deepEqual(va,{title:'Anàlisi morfològica de paraules soltes',status:'Inclosa',
  include:'Incloure Anàlisi morfològica de paraules soltes',field:manual,preview:manual,course:'Llatí I',
  scope:'Tot el vocabulari',filter:'Senars',link:true});
 const nav=await page.evaluate(()=>{
  const sheet=$('paper').querySelector('.exam-sheet'),before=sheet.innerHTML,score=window.ExaminaScoring.total();
  const controls=[...document.querySelectorAll('#examPanelShortcuts button')];
  for(const b of controls)b.click();
  return {sameNode:sheet===$('paper').querySelector('.exam-sheet'),sameContent:sheet.innerHTML===before,sameScore:window.ExaminaScoring.total()===score};
 });
 assert.deepEqual(nav,{sameNode:true,sameContent:true,sameScore:true},'Navegar por el inspector alteró el examen');
 await setLanguage(page,'es');
 const back=await page.evaluate(key=>({
  field:[...document.querySelectorAll('#examQuestionMenus input[data-exam-editor-key]')].find(x=>x.dataset.examEditorKey===key)?.value,
  header:document.querySelector('#examQuestionMenus [data-question="forms"] .exam-question-name').textContent,
  course:$('course').selectedOptions[0].textContent,filter:$('lex-parity').querySelector('[value=odd]').textContent
 }),key);
 assert.deepEqual(back,{field:manual,header:'Análisis morfológico de palabras sueltas',course:'Latín I',filter:'Impares'});
}
async function greek(page){
 await setCourse(page,'greek1','complete');
 await page.waitForFunction(()=>!!document.querySelector('[data-greek-custom="number"]')&&!!document.querySelector('[data-question="forms"] .greek-question-options'));
 for(const language of ['es','va','es']){
  await setLanguage(page,language);
  await page.waitForFunction(lang=>document.querySelector('[data-greek-custom="number"] .exam-question-name')?.textContent===(lang==='va'?'1.c · Canvi de nombre':'1.c · Cambio de número'),language);
  const report=await page.evaluate(()=>{
   const kinds=['decl','verb','forms','etymology'];
   return {buttons:kinds.map(kind=>{
    const p=document.querySelector('#examQuestionMenus [data-question="'+kind+'"]');
    return [p?.querySelectorAll('[data-regenerate-question="'+kind+'"]').length,p?.querySelectorAll('.greek-question-actions [data-regenerate-question="'+kind+'"]').length];
   }),
   extra:[...document.querySelectorAll('#examQuestionMenus [data-greek-custom]')].map(p=>[p.dataset.greekCustom,p.querySelector('.exam-question-name').textContent,p.querySelector('.exam-question-status').textContent]),
   task:$('greekSentenceTask').querySelector('[value=analyze]').textContent};
  });
  assert(report.buttons.every(([n,m])=>n===1&&m===1),'Hay regeneraciones duplicadas o falta la especializada');
  const titles={es:{number:'1.c · Cambio de número',retro:'1.d · Retroversión',roots:'2.b · Étimos de palabras subrayadas'},
   va:{number:'1.c · Canvi de nombre',retro:'1.d · Retroversió',roots:'2.b · Ètims de paraules subratllades'}};
  assert.equal(report.extra.length,3);
  assert(report.extra.every(([key,title,status])=>title===titles[language][key]&&(language==='va'?['Inclosa','Omesa']:['Incluida','Omitida']).includes(status)));
  assert.equal(report.task,language==='va'?'Analitza i traduïx':'Analiza y traduce');
 }
}
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await pw[engine].launch({headless:true});
 try{
  for(const file of ['index.html','offline.html']){
   const context=await browser.newContext({viewport:{width:1440,height:900}});
   await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    return url.hostname==='127.0.0.1'&&(file!=='offline.html'||url.pathname==='/offline.html')?route.continue():route.abort();
   });
   const page=await context.newPage(),errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   try{
    await page.goto('http://127.0.0.1:'+server.address().port+'/'+file);
    await page.waitForFunction(()=>!!$('examPanelShortcuts')&&!!window.ExaminaOfflineLemmatizer.currentData()&&!!latinLexBanks.latin1?.phonetics?.length);
    await latin(page);await greek(page);
    assert.deepEqual(errors,[],file+': errores JS');
    console.log(engine+' '+file+': jerarquía, localización ES/VA, regeneración única y conservación editorial OK');
   }finally{await context.close()}
  }
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
})().catch(error=>{console.error(error);process.exitCode=1});
