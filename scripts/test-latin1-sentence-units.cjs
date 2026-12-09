'use strict';
// La gramática de las oraciones sigue UD1–10 sin desdoblar los bloques léxicos.
const assert=require('node:assert/strict');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const os=require('node:os');
const {pathToFileURL}=require('node:url');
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

async function checkUnitFour(page,{missing=false}={}){
 await page.waitForFunction(()=>sentenceBanksLoaded&&window.ExaminaTeacherLexBankReady!==undefined);
 await page.locator('#course').selectOption('latin1');
 await page.locator('#model').selectOption('tablas');
 const unit=await page.evaluate(()=>units.indexOf('UD4'));
 assert(unit>=0);
 await page.locator('#unitChoices input[value="'+unit+'"]').check();
 assert.deepEqual(await page.evaluate(()=>selectedUnits(false)),['UD4']);
 assert.deepEqual((await sentenceState(page)).resolved,[4]);
 const notice=page.locator('#examDataNotice');
 await page.locator('#examPanelShortcuts button[data-target="examQuestionSettings"]').click();
 if(missing){
  assert.match(await notice.textContent(),/No se han podido cargar todos los bancos de léxico/);
  assert(await notice.isVisible());
  assert(await page.locator('#sentenceReroll').isDisabled());
  assert.equal(await page.locator('#approvedSentenceControls [data-available]').textContent(),
   'No se ha podido cargar el banco de oraciones.');
  return;
 }
 assert(!(await notice.isVisible()));
 assert.equal(await page.locator('#approvedSentenceControls [data-available]').textContent(),'300 oraciones disponibles');
 const words=await page.locator('#paper [data-lex-slot]').allTextContents();
 assert(words.length>0&&words.every(word=>word.trim()),'UD4: la pregunta de léxico debe contener términos');
 await page.locator('#sentenceReroll').click();
 assertGenerated(await sentenceState(page),4,'Latín I/UD4');
 assert.deepEqual(await page.locator('#paper [data-lex-slot]').allTextContents(),words);
}

async function checkDistributions(browser,base){
 const newPage=()=>browser.newPage({viewport:{width:1440,height:1000},serviceWorkers:'block'});
 const pages=[];
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'examina-ud4-'));
 try{
  const web=await newPage();pages.push(web);
  await web.goto(base+'/index.html');
  await checkUnitFour(web);

  const incomplete=await newPage();pages.push(incomplete);
  await incomplete.route(url=>['/data/latin1-sentences.json','/data/latinismos-docente.json'].includes(url.pathname),
   route=>route.fulfill({status:404}));
  await incomplete.goto(base+'/index.html');
  await checkUnitFour(incomplete,{missing:true});
  for(const name of ['index.html','offline.html'])fs.copyFileSync(path.join(root,name),path.join(directory,name));
  const local=await newPage();pages.push(local);
  await local.goto(pathToFileURL(path.join(directory,'index.html')).href);
  const standalone=local.locator('#examDataNotice a');
  assert(await standalone.isVisible(),'index.html desde el disco debe indicar qué archivo abrir');
  await standalone.click();
  await local.waitForURL(pathToFileURL(path.join(directory,'offline.html')).href);
  await checkUnitFour(local);
  console.log('UD4: oraciones y léxico en la web y el HTML autónomo, aviso con archivos ausentes.');
 }finally{
  await Promise.all(pages.map(page=>page.close()));
  fs.rmSync(directory,{recursive:true,force:true});
 }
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
  assert.equal(inherited.hidden,false,label+': faltan los controles de oraciones');
  assert.equal(inherited.override,undefined,label+': se conserva un selector independiente');
  assert.deepEqual(inherited.resolved,[9,10],label+': UD9–10 debe representar ambas unidades gramaticales');
  assert.deepEqual(inherited.checked,[]);
  const baseline=await outsideSentences(page);
  assert(baseline.questions.length>=2);
  await page.evaluate(()=>{
   const mode=$('approvedSentenceControls').querySelector('[data-mode]');
   mode.value='automatic';mode.dispatchEvent(new Event('change',{bubbles:true}));
  });
  const tenth=await sentenceState(page);
  assertGenerated(tenth,10,label+'/UD9–10');
  assert.equal(tenth.stored,null);
  assert.deepEqual(await outsideSentences(page),baseline,label+': regenerar ha modificado otras preguntas');
  await page.evaluate(()=>$('saveDraft').click());
  await chooseGeneralBlock(page,11);
  const lexical=await sentenceState(page);
  assert.deepEqual(lexical.resolved,[],label+': UD11–12 es un bloque léxico');
  await page.evaluate(()=>$('sentenceReroll').click());
  assert.deepEqual((await sentenceState(page)).lines,lexical.lines,label+': sorteo sin unidad gramatical');
  await page.reload();await ready(page);
  await page.evaluate(()=>$('restoreDraft').click());
  const restored=await sentenceState(page);
  assert.deepEqual(restored.lines,tenth.lines);
  assert.deepEqual(restored.resolved,[9,10]);
  assert.deepEqual(errors,[]);
  console.log(label+': unidades generales, bloques léxicos, selección acumulativa y borrador compatibles.');
 }finally{await context.close()}
}

(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  await checkDistributions(browser,'http://127.0.0.1:'+server.address().port);
  for(const file of ['index.html','offline.html'])for(const language of ['es','va'])
   await check(browser,file,language);
 }finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
})().catch(error=>{console.error(error);process.exitCode=1});
