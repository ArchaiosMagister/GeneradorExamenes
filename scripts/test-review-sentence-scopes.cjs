'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(__dirname,'..');
const server=http.createServer(async(req,res)=>{
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep))return res.writeHead(404).end();
 const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2'};
 try{
  const bytes=await fs.readFile(file);
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'}).end(bytes);
 }catch{res.writeHead(404).end()}
});

async function verifyReviewCitations(page){
 for(const [course,unit,lang,ids] of [
  ['latin1',4,'es',['review-latin1-4.32','review-latin1-4.34']],
  ['latin4',7,'va',['review-latin4-7.31','review-latin4-7.28']]
 ]){
  const result=await page.evaluate(({course,unit,lang,ids})=>{
   for(const [id,value] of [['course',course],['model','tablas'],['sheetType','review'],['lang',lang]]){
    const field=$(id);field.value=value;field.dispatchEvent(new Event('change',{bubbles:true}));
   }
   document.querySelectorAll('#unitChoices .unit-choice').forEach(field=>field.checked=units[Number(field.value)]==='UD'+unit);
   $('autoGloss').checked=true;$('glossHideRequired').checked=false;
   $('glossGrouped').checked=true;$('glossScope').value='all';$('glossQuantity').value='banco';
   generate();
   $('newSentences').value=ids.map(id=>approvedReviewSentenceBank.find(row=>row.id===id).text).join('\n');
   $('newSentences').dispatchEvent(new InputEvent('input',{bubbles:true}));
   const gloss=$('examSentenceGlossary');
   const baseline={rows:[...gloss.querySelectorAll('.gloss-item[data-gloss-category]')].map(row=>({
    category:row.dataset.glossCategory,citation:row.querySelector('i')?.textContent.trim(),text:row.textContent
   })),headings:[...gloss.querySelectorAll('.gloss-category-heading')].map(row=>row.textContent),word:wordBlock(gloss)};
   const sentenceText=()=>[...$('paper').querySelectorAll('[data-sentence-slot]')].map(slot=>slot.textContent);
   const before=sentenceText();
   const citations=()=>['pons','colligo'].map(lemma=>[...$('examSentenceGlossary').querySelectorAll('.gloss-item i')]
    .map(node=>node.textContent.trim()).find(text=>text.normalize('NFD').replace(/\p{M}/gu,'').startsWith(lemma)));
   const setQuantity=mode=>{
    $('glossQuantity').value=mode;$('glossQuantity').dispatchEvent(new Event('change',{bubbles:true}));
    return citations();
   };
   const modes=Object.fromEntries(['ninguna','largas','modelo','todas'].map(mode=>[mode,setQuantity(mode)]));
   const saved=ExaminaUnifiedCurrentExam();
   const word=wordBlock(gloss);
   const pdf=ExaminaPdfExport.prepareDocument().querySelector('#examSentenceGlossary').textContent;
   setQuantity('ninguna');
   ExaminaUnifiedRestoreDraft(saved);
   const restored=citations(),persisted=saved.glossary.glossQuantity;
   delete saved.glossary.glossQuantity;
   ExaminaUnifiedRestoreDraft(saved);
   const legacy=citations();
   const after=sentenceText();
   return {baseline,modes,word,pdf,restored,persisted,legacy,before,after,quantityLabel:document.querySelector('label[for="glossQuantity"]').textContent};
  },{course,unit,lang,ids});
  const pons=result.baseline.rows.find(row=>/^pons\b/u.test(row.citation||''));
  const colligo=result.baseline.rows.find(row=>/^colligo\b/u.test(row.citation||''));
  assert.equal(pons?.category,'nouns',course+': pontem debe figurar como sustantivo');
  assert.equal(pons.citation,'pons, pontis');
  assert.match(pons.text,lang==='va'?/\(m\.\).*‘pont’/u:/\(m\.\).*‘puente’/u);
  assert.equal(colligo?.category,'verbs',course+': collegerat debe figurar como verbo');
  assert.equal(colligo.citation,'colligo, collegi, collectum');
  assert.match(colligo.text,lang==='va'?/\(3ª\).*‘arreplegar’.*‘reunir’/u:/\(3ª\).*‘recoger’.*‘reunir’/u);
  assert(result.baseline.headings.includes(lang==='va'?'Substantius':'Sustantivos'));
  assert(result.baseline.headings.includes(lang==='va'?'Verbs':'Verbos'));
  assert.match(result.baseline.word,/pons, pontis/u);
  assert.match(result.baseline.word,/colligo, collegi, collectum/u);
  assert.deepEqual(result.modes,{
   ninguna:['pons, pontis','colligo, collegi, collectum'],
   largas:['pōns, pōntis','cōlligo, cōllēgī, cōllēctum'],
   modelo:['pons, pontis','collĭgo, collēgī, collectum'],
   todas:['pōns, pōntĭs','cōllĭgo, cōllēgī, cōllēctŭm']
  },course+': los modos deben usar las mismas cantidades documentadas');
  for(const exported of [result.word,result.pdf]){
   assert.match(exported,/pōns, pōntĭs/u);
   assert.match(exported,/cōllĭgo, cōllēgī, cōllēctŭm/u);
  }
  assert.equal(result.quantityLabel,lang==='va'?'Quantitats vocàliques':'Cantidades vocálicas');
  assert.equal(result.persisted,'todas');
  assert.deepEqual(result.restored,result.modes.todas);
  assert.deepEqual(result.legacy,result.modes.ninguna);
  assert.deepEqual(result.after,result.before);
 }
 await page.evaluate(()=>{
  $('course').value='greek1';$('course').dispatchEvent(new Event('change',{bubbles:true}));
 });
 assert(await page.locator('#glossQuantityField').evaluate(field=>getComputedStyle(field).display==='none'));
}

async function verify(page,url){
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 // El almacén anterior no incluía tipo de documento.
 await page.addInitScript(()=>{
  if(!localStorage.getItem('scope-test-initialized')){
   localStorage.setItem('scope-test-initialized','yes');
   localStorage.setItem('examina_exam_sentences_v1',JSON.stringify({'latin1/tablas':['LEGADO DOCENTE']}));
  }
 });
 await page.goto(url);
 await page.waitForFunction(()=>approvedSentenceBank.length===1300&&approvedReviewSentenceBank.length===1280);
 const result=await page.evaluate(()=>{
  const change=(node,value)=>{
   node.value=value;
   node.dispatchEvent(new Event('change',{bubbles:true}));
  };
  const panel=$('approvedSentenceControls'),select=selector=>panel.querySelector(selector);
  const lines=()=>[...$('paper').querySelectorAll('[data-sentence-slot]')].map(node=>node.textContent);
  const font=()=>[...$('paper').querySelectorAll('[data-sentence-slot]')].map(node=>node.tagName);
  const unit=document.querySelector('#unitChoices .unit-choice');
  document.querySelectorAll('#unitChoices .unit-choice').forEach(box=>box.checked=['UD2','UD3'].includes(units[Number(box.value)]));
  if(!document.querySelector('#unitChoices .unit-choice:checked'))unit.checked=true;
  generate();
  const otherQuestion=$('paper').querySelector('.exam-question[data-exam-kind="decl"]');
  otherQuestion.append(' EDICIÓN CONSERVADA');
  const unitsBefore=selectedUnits(false);
  const before=lines();
  change($('sheetType'),'review');
  const reviewInitiallyEmpty=lines().every(x=>!x);
  change($('count-sent'),'4');
  change(select('[data-difficulty]'),'B');
  change(select('[data-mode]'),'automatic');
  const sample=lines();
  const latinTags=font();
  const members=sample.map(text=>approvedReviewSentenceBank.find(row=>
   row.course==='latin1'&&row.text===text));
  select('[data-rows] .sentence-lock').click();
  const slot=$('paper').querySelector('[data-sentence-slot="1"]');
  slot.textContent='Ædificium magistri.';
  slot.dispatchEvent(new InputEvent('input',{bubbles:true}));
  const field=select('[data-sentence-editor="1"]');
  const back=field.value;
  select('[data-rows] button.sentence-regenerate[aria-label$=" b"]').click();
  const substitution=lines();
  const otherPreserved=otherQuestion.isConnected&&otherQuestion.textContent.includes('EDICIÓN CONSERVADA');
  const remainingUnits=selectedUnits(false);
  const saved=ExaminaUnifiedCurrentExam();
  change($('sheetType'),'exam');
  const after=lines();
  const examMode=select('[data-mode]').value;
  const examCount=$('count-sent').value;
  const legacy=ExaminaUnifiedCurrentExam();
  delete legacy.sentenceState;
  delete legacy.sheetType;
  change($('sheetType'),'review');
  const recovered=lines();
  ExaminaUnifiedRestoreDraft(legacy);
  const legacyRecovered=lines();
  change($('sheetType'),'review');
  const afterLegacy=lines();
  // Un banco mezclado o ausente no debe suministrar alternativas de otro ámbito.
  const available=[...approvedSentenceBank,...approvedReviewSentenceBank];
  const failure=['exam','review'].map(scope=>selectApprovedSentences({
   bank:available.filter(row=>scope==='exam'?row.scope==='review':row.scope!=='review'),
   course:'latin1',units:[3],difficulty:'B',indices:[0],lines:[''],scope
  }));
  approvedReviewSentenceBank=[];
  updateApprovedSentenceControls();
  replaceApprovedSentences([1]);
  const warning=select('[data-available]').textContent;
  const exhausted=lines();
  ExaminaUnifiedRestoreDraft(saved);
  return {before,reviewInitiallyEmpty,sample,latinTags,members,back,substitution,otherPreserved,
   unitsBefore,remainingUnits,after,examMode,examCount,recovered,legacyRecovered,afterLegacy,exhausted,warning,failure};
 });
 assert.equal(result.before[0],'LEGADO DOCENTE');
 assert(result.reviewInitiallyEmpty);
 assert.equal(result.sample.length,4);
 assert(result.members.every(row=>row?.difficulty==='B'&&row.unit<=3));
 assert.deepEqual([...new Set(result.members.map(row=>row.unit))].sort(),[2,3]);
 assert(result.latinTags.every(tag=>tag==='I'));
 assert.equal(result.back,'Ædificium magistri.');
 assert(result.substitution[1]&&result.substitution[1]!==result.back);
 assert.equal(result.substitution[0],result.sample[0]);
 assert.deepEqual(result.substitution.slice(2),result.sample.slice(2));
 assert(result.otherPreserved);
 assert.deepEqual(result.unitsBefore,result.remainingUnits);
 assert.deepEqual(result.after,result.before);
 assert.equal(result.examMode,'manual');
 assert.equal(result.examCount,'5');
 for(const key of ['recovered','afterLegacy','exhausted'])assert.deepEqual(result[key],result.substitution);
 assert.deepEqual(result.legacyRecovered,result.before);
 assert.match(result.warning,/No se ha podido cargar el banco de oraciones/);
 assert(result.failure.every(value=>value.lines[0]===''&&value.shortage[0]===0));

 await page.reload();
 await page.waitForFunction(()=>approvedReviewSentenceBank.length===1280);
 const restored=await page.evaluate(async()=>{
  const change=(id,value)=>{
   const node=$(id);node.value=value;node.dispatchEvent(new Event('change',{bubbles:true}));
  };
  change('sheetType','review');
  const state=sentenceSelection();
  const persisted={lines:sentenceLines().slice(),count:state.count,locked:[...state.locked],
   difficulty:state.difficulty,mode:state.mode};
  change('model','mixto');
  const separateModel=sentenceLines().length===0;
  change('model','tablas');
  const fromOtherModel=sentenceLines().slice();
  change('course','greek1');
  document.querySelectorAll('#unitChoices .unit-choice').forEach(box=>box.checked=units[Number(box.value)]==='UD7');
  generate();
  const separateCourse=sentenceLines().length===0;
  const demo=approvedReviewSentenceBank.find(row=>row.id==='review-greek1-14.06');
  const bulk=$('newSentences');
  bulk.value=demo.text;
  bulk.dispatchEvent(new InputEvent('input',{bubbles:true}));
  change('lang','va');
  ExaminaFlushSentenceGlossary();
  const greek=$('paper').querySelector('[data-sentence-slot]');
  const gloss=$('examSentenceGlossary').textContent;
  const greekView={text:greek.textContent,tag:greek.tagName,lang:greek.lang,expected:demo.text,gloss};
  const edition=[...$('examSentenceGlossary').querySelectorAll('[data-exam-gloss-edit]')]
   .find(node=>node.textContent.includes('témer'));
  edition.click();
  $('externalGlossMeaning').value='tindre por, glossa del professor';
  const editor=$('examExternalGlossDialog');
  const savedEdition=new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error(editor.querySelector('[role=status]').textContent)),10000);
   editor.addEventListener('close',()=>{clearTimeout(timer);resolve()},{once:true});
  });
  editor.querySelector('form').requestSubmit();
  await savedEdition;
  const savedGloss=ExaminaUnifiedCurrentExam();
  const editedGloss=$('examSentenceGlossary').textContent;
  change('greekSentenceTask','translate');
  change('sheetType','exam');
  const examTask=$('greekSentenceTask').value;
  const examGloss=$('examSentenceGlossary').textContent;
  change('sheetType','review');
  const reviewTask=$('greekSentenceTask').value;
  const switchedGloss=$('examSentenceGlossary').textContent;
  for(const key of Object.keys(savedGloss.externalGloss))delete examGlossDecisions[key];
  ExaminaUnifiedRestoreDraft(savedGloss);
  ExaminaFlushSentenceGlossary();
  const restoredGloss=$('examSentenceGlossary').textContent;
  change('course','latin4');
  document.querySelectorAll('#unitChoices .unit-choice').forEach(box=>box.checked=units[Number(box.value)]==='UD3');
  generate();
  const compound=approvedReviewSentenceBank.find(row=>row.id==='review-latin4-3.40');
  $('newSentences').value=compound.text;
  $('newSentences').dispatchEvent(new InputEvent('input',{bubbles:true}));
  const compoundGloss=$('examSentenceGlossary').textContent;
  return {persisted,separateModel,fromOtherModel,separateCourse,greekView,examTask,reviewTask,
   editedGloss,examGloss,switchedGloss,restoredGloss,compoundGloss};
 });
 assert.deepEqual(restored.persisted,{
  lines:result.substitution,count:4,locked:[0],difficulty:'B',mode:'automatic'
 });
 assert(restored.separateModel&&restored.separateCourse);
 assert.deepEqual(restored.fromOtherModel,result.substitution);
 assert.equal(restored.greekView.tag,'SPAN');
 assert.equal(restored.greekView.lang,'grc');
 assert.equal(restored.greekView.text,restored.greekView.expected);
 assert.match(restored.greekView.gloss,/témer/u);
 assert.equal(restored.examTask,'analyze');
 assert.equal(restored.reviewTask,'translate');
 assert.doesNotMatch(restored.examGloss,/glossa del professor/u);
 for(const field of ['editedGloss','switchedGloss','restoredGloss'])assert.match(restored[field],/glossa del professor/u);
 assert.match(restored.compoundGloss,/interés[^\p{L}]+afany/u);
 assert.doesNotMatch(restored.compoundGloss,/prep\. \+ ac\./u);
 assert.match(restored.compoundGloss,/contrari[^\p{L}]+advers/u);
 await verifyReviewCitations(page);
 assert.deepEqual(errors,[]);
 console.log('Ámbitos, borradores antiguos, recarga, sustitución y glosas ES/VA correctos en '+url);
}

(async()=>{
 let browser;
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  browser=await chromium.launch();
  for(const url of [
   'http://127.0.0.1:'+server.address().port+'/index.html',
   pathToFileURL(path.join(root,'offline.html')).href
  ]){
   const context=await browser.newContext();
   if(url.startsWith('file:'))await context.setOffline(true);
   try{await verify(await context.newPage(),url)}finally{await context.close()}
  }
 }finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
})().catch(error=>{console.error(error);process.exitCode=1});
