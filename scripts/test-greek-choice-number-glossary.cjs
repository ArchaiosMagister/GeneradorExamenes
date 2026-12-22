'use strict';
// Regresión docente: glosario común de cambio de número y retroversión griega.
// Web / offline, ES / VA, UD3 / UD4 / UD5, regeneración, controles y Word / PDF.
// Los lemas compartidos tienen una sola entrada y respetan la opción de traducción.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
function entry(bytes,name){
 let i=0;
 while(bytes.readUInt32LE(i)===0x04034b50){
  const filenameLength=bytes.readUInt16LE(i+26),extra=bytes.readUInt16LE(i+28);
  const length=bytes.readUInt32LE(i+18),from=i+30+filenameLength+extra;
  if(bytes.toString('utf8',i+30,i+30+filenameLength)===name)return bytes.toString('utf8',from,from+length);
  i=from+length;
 }
 throw Error('No se encuentra '+name);
}
async function configure(page,unit,lang,model='complete'){
 await page.evaluate(({unit,lang,model})=>{
  const change=(id,value)=>{const x=$(id);x.value=value;x.dispatchEvent(new Event('change',{bubbles:true}))};
  change('course','greek1');change('model',model);change('lang',lang);
  const selected=[...document.querySelectorAll('.unit-choice')]
   .find(x=>units[Number(x.value)]==='UD'+unit);
  if(!selected)throw Error('UD'+unit+' ausente');
  document.querySelectorAll('.unit-choice').forEach(x=>{x.checked=x===selected});
  selected.dispatchEvent(new Event('change',{bubbles:true}));
  $('autoGloss').checked=true;$('autoGloss').dispatchEvent(new Event('change',{bubbles:true}));
  generate();
 },{unit,lang,model});
}
async function audit(page,lang,unit){
 return page.evaluate(({lang,unit})=>{
  const chosen=ExaminaGreekNumber.current();
  const host=document.querySelector('#examSentenceGlossary');
  const terms=[...host?.querySelectorAll('.gloss-item')||[]].map(x=>x.textContent.trim());
  const added=[...host?.querySelectorAll('[data-greek-number-entry="1"]')||[]].map(x=>x.textContent.trim());
  const heading=host?.querySelector('p[data-greek-number-glossary]');
  const pdf=ExaminaPdfExport.prepareDocument();
  const sources=chosen.map(x=>greekVerifiedCorpus.find(noun=>noun.id===x.source)).filter(Boolean);
  const expectedNouns=[...new Set(sources.map(row=>ExaminaVocabulary.greekAtticCitation(greekNominalEnunciation(row))))];
  return {
   chosen:chosen.map(x=>({id:x.id,source:x.source,prompt:x.prompt,answer:x.answer,adjective:x.adjective,pronoun:x.pronoun})),
   title:host?.querySelector('.exam-gloss-title')?.textContent.trim(),
   numberTitle:heading?.querySelector('strong')?.textContent,
   headingBeforeEntries:heading?.nextElementSibling?.firstElementChild?.hasAttribute('data-greek-number-entry'),
   pdfNumberTitle:pdf.querySelector('p[data-greek-number-glossary] strong')?.textContent,
   section:[...host.querySelectorAll('div[data-greek-number-glossary] .gloss-item')].map(x=>x.textContent.split(':')[0]),
   terms,added,legacy:!!document.querySelector('#greekNumberGlossary'),expectedNouns,selectedGroup:!!document.querySelector('.greek-choice-option[data-greek-option="change-number"]'),
   className:host?.className||'',contenteditable:host?.getAttribute('contenteditable'),
   pdf:!!pdf.querySelector('#examSentenceGlossary .final-gloss .gloss-item'),
   unit,lang,
  };
 },{lang,unit});
}
async function checkRetroversion(page,lang){
 await configure(page,4,lang);
 const rows=await page.evaluate(()=>{
  // Usar casos concretos, también sin oraciones ni cambio de número.
  const api=ExaminaGreekRetroversion;
  const pool=api.candidates();
  const picks=[['αγορα','eis'],['θαλαττα','en'],['ανθρωποσ','syn'],['δωρον',undefined]]
   .map(([head,preposition])=>pool.find(row=>row.head===head&&row.preposition===preposition));
  api.restore({quantity:4,ids:picks.map(row=>row.id)});
  $('glossHideRequired').checked=false;
  examQuestionChoiceState['greek1/complete/sent']=false;
  ExaminaGreekChoiceGroups.flags.complete.number=false;
  generate();
  const terms=root=>Array.from(root.querySelectorAll('#examSentenceGlossary .gloss-item:not(.gloss-category-heading)'),el=>el.textContent);
  const original=terms(document);
  // Sin oraciones, forzar una coincidencia nominal con retroversión.
  const number=ExaminaGreekNumber;
  const overlap=number.candidates().find(row=>picks.some(p=>p.source===row.source));
  if(!overlap)throw Error('Falta el sustantivo compartido para la prueba');
  const previous=number.state();
  number.restore({quantity:1,ids:[overlap.id]});
  ExaminaGreekChoiceGroups.flags.complete.number=true;
  generate();
  const noun=picks.find(p=>p.source===overlap.source);
  for(const root of [document,ExaminaPdfExport.prepareDocument()]){
   const hits=[...root.querySelectorAll('#examSentenceGlossary .gloss-item')]
    .filter(x=>greekBankKey(x.textContent.split(':')[0])===noun.head);
   if(hits.length!==1||!hits[0].closest('[data-greek-number-glossary]')||!hits[0].textContent.includes(':'))
    throw Error('El lema compartido debe conservar su traducción solo en cambio de número: '+noun.head);
  }
  number.restore(previous);
  ExaminaGreekChoiceGroups.flags.complete.number=false;
  generate();
  const pdf=terms(ExaminaPdfExport.prepareDocument());
  // Se traduce también si el lema aparece en dos apartados.
  $('examExtra').value='ἄνθρωπος, –ου';
  refreshSentenceGlossary();
  const shared=terms(document).filter(term=>term.startsWith('ἄνθρωπος'));
  $('examExtra').value='';
  $('glossPrepositions').checked=false;refreshSentenceGlossary();
  const noPrep=terms(document);
  $('glossPrepositions').checked=true;$('glossHideRequired').checked=true;
  refreshSentenceGlossary();
  const hidden=terms(document).filter(s=>isRequired(s.split(':')[0],greekMarkedUnits()));
  const required=original.filter(s=>isRequired(s.split(':')[0],greekMarkedUnits()));
  const rerolled=ExaminaGreekChoiceGroups.replaceGenerated('retroversion',3);
  const after=terms(document);
  const heads=api.current().map(row=>row.head);
  ExaminaGreekChoiceGroups.flags.complete.retro=false;
  generate();
  const disabled=terms(document);
  ExaminaGreekChoiceGroups.flags.complete.number=true;
  ExaminaGreekChoiceGroups.flags.complete.retro=true;
  examQuestionChoiceState['greek1/complete/sent']=true;
  generate();
  return {original,pdf,shared,required,hidden,noPrep,rerolled,after,heads,disabled};
 });
 assert.equal(rows.original.length,8,JSON.stringify(rows.original));
 assert.deepEqual(rows.pdf,rows.original);
 assert.equal(rows.shared.length,1);
 assert(rows.shared[0].includes(lang==='va'?'home':'hombre'),JSON.stringify(rows.shared));
 assert.equal(rows.noPrep.length,5,JSON.stringify(rows.noPrep));
 assert(!rows.noPrep.some(term=>/prep\.|\+/u.test(term)));
 assert.equal(rows.required.length,6,JSON.stringify(rows.original));
 assert(rows.required.every(x=>x.includes(':')),JSON.stringify(rows.required));
 assert.equal(rows.hidden.length,6);
 assert(rows.hidden.every(x=>!x.includes(':')),JSON.stringify(rows.hidden));
 assert(rows.original.some(x=>x.startsWith('δῶρον')&&x.includes(lang==='va'?'regal':'regalo')),JSON.stringify(rows.original));
 assert(rows.rerolled&&!rows.heads.includes('δωρον')&&!rows.after.some(x=>x.startsWith('δῶρον')));
 assert.deepEqual(rows.disabled,[]);
}
async function checkRetroEdit(page){
 await configure(page,8,'es');
 await page.evaluate(()=>{
  const api=ExaminaGreekRetroversion;
  const item=api.candidates().find(row=>row.adjective&&greekBankKey(row.adjective)==='δικαιοσ');
  api.restore({quantity:1,ids:[item.id]});
  examQuestionChoiceState['greek1/complete/sent']=false;
  ExaminaGreekChoiceGroups.flags.complete.number=false;
  $('glossHideRequired').checked=false;
  generate();
 });
 const term=page.locator('#examSentenceGlossary [data-gloss-category="adjectives"]');
 assert.equal(await page.locator('#paper [data-sentence-slot]').count(),0);
 assert.match((await term.textContent()).normalize('NFC'),/^δίκαιος.*‘justo/);
 await term.click();
 await page.locator('#externalGlossMeaning').fill('justo, equitativo');
 await page.locator('#examExternalGlossDialog [type=submit]').click();
 await page.locator('#examExternalGlossDialog').waitFor({state:'detached'});
 assert.match(await term.textContent(),/‘equitativo’/);
 await page.evaluate(()=>{
  const draft=ExaminaUnifiedCurrentExam();
  examGlossDecisions={};
  localStorage.removeItem('examina_lexical_corrections_v1');
  ExaminaUnifiedRestoreDraft(JSON.parse(JSON.stringify(draft)),{exact:true});
 });
 assert.match(await term.textContent(),/‘equitativo’/);
 await page.evaluate(()=>{
  $('glossHideRequired').checked=true;refreshSentenceGlossary();
 });
 assert(!((await term.textContent()).includes(':')));
}
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const file of ['index.html','offline.html'])for(const lang of ['es','va']){
   const page=await browser.newPage({viewport:{width:1380,height:940},acceptDownloads:true});
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(pathToFileURL(path.resolve(file)).href,{waitUntil:'load'});
   const numberTitle=lang==='va'?'Paraules per al canvi de nombre':'Palabras para cambio de número';
   await checkRetroversion(page,lang);
   for(const unit of [3,5]){
    await configure(page,unit,lang);
    // Asegurar que queda un lema exclusivo después de regenerar la primera fila.
    await page.evaluate(()=>{
     const api=ExaminaGreekNumber;
     const used=new Set(ExaminaGreekRetroversion.current().map(row=>row.source));
     const exclusive=api.candidates().find(row=>!used.has(row.source));
     const other=api.current().filter(row=>row.id!==exclusive.id);
     api.restore({quantity:4,ids:[...other.slice(0,3),exclusive].map(row=>row.id)});
     generate();
    });
    const start=await audit(page,lang,unit);
    await page.evaluate(()=>{
     const key=entry=>greekBankKey(entry.split('+')[0]);
     const items=[...document.querySelectorAll('#examSentenceGlossary .gloss-item')];
     for(const row of ExaminaGreekRetroversion.current()){
      for(const lemma of [row.head,row.adjective&&key(row.adjective)].filter(Boolean)){
       const hits=items.filter(x=>key(x.textContent.split(':')[0])===lemma);
       if(hits.length!==1)throw Error('Lema ausente o duplicado '+lemma);
       if(isRequired(hits[0].textContent.split(':')[0],greekMarkedUnits())&&hits[0].textContent.includes(':'))
        throw Error('Se tradujo un lema exigible '+lemma);
      }
     }
    });
    assert(start.selectedGroup,'No aparece la actividad de cambio de número');
    assert(start.terms.length>0,'Glosario vacío con actividad elegida');
    assert(start.title.includes(lang==='va'?'Vocabulari':'Vocabulario'),'No se unifica en el vocabulario de oraciones');
    assert.equal(start.legacy,false,'Persistió el glosario independiente');
    assert(start.added.length&&start.added.every(entry=>!entry.includes(':')),'Se ha traducido una entrada exclusiva de cambio de número');
    assert.equal(start.numberTitle,numberTitle);
    assert.equal(start.headingBeforeEntries,true);
    assert.equal(start.pdfNumberTitle,numberTitle);
    for(const entry of start.expectedNouns)assert(start.section.includes(entry),'Falta enunciado nominal '+entry);
    for(const row of start.chosen){
     assert(!start.terms.includes(row.answer),'El glosario ofrece por error la respuesta '+row.answer);
    }
    assert.equal(start.pdf,true,'El PDF no incluye el glosario');
    assert.equal(start.contenteditable,'false','El glosario debe regenerarse desde las preguntas');
    if(unit===3)assert(start.chosen.every(x=>!x.adjective&&!x.pronoun),'UD3 incluye contenidos posteriores');
    await page.evaluate(()=>ExaminaGreekChoiceGroups.replaceGenerated('change-number',0));
    const regenerated=await audit(page,lang,unit);
    assert.equal(await page.locator('p[data-greek-number-glossary]').count(),1);
    assert(regenerated.terms.length>0,'Regenerar perdió los lemas');
    for(const entry of regenerated.expectedNouns)assert(regenerated.section.includes(entry),'El glosario no actualiza '+entry);
    await page.evaluate(()=>{$('autoGloss').checked=false;$('autoGloss').dispatchEvent(new Event('change',{bubbles:true}))});
    assert.equal(await page.locator('[data-greek-number-glossary]').count(),0);
    assert.equal(await page.locator('[data-greek-number-entry]').count(),0,'Desmarcar glosario no oculta los enunciados');
    await page.evaluate(()=>{$('autoGloss').checked=true;$('autoGloss').dispatchEvent(new Event('change',{bubbles:true}))});
    assert(await page.locator('[data-greek-number-entry]').count(),'Reactivar glosario no restaura los lemas');
   }
   const bytes=Buffer.from(await page.evaluate(async()=>{
    const original=downloadBlob;let blob;
    try{downloadBlob=(_name,value)=>blob=value;exportWord(false)}finally{downloadBlob=original}
    if(!blob)throw Error('Word no generado');
    return [...new Uint8Array(await blob.arrayBuffer())];
   }));
   const xml=entry(bytes,'word/document.xml');
   assert(xml.includes(lang==='va'?'Vocabulari':'Vocabulario')&&xml.includes('ὁ, ἡ, τό'),
    'El Word omite los enunciados del glosario central');
   assert(xml.includes('<w:b/></w:rPr><w:t xml:space="preserve">'+numberTitle+'</w:t>'),
    'El Word omite el subtítulo en negrita');
   // El modelo de morfología no debe recibir la ampliación del examen completo.
   await configure(page,5,lang,'morphology');
   assert.equal(await page.locator('[data-greek-number-entry]').count(),0,
    'El glosario de cambio de número invade la morfología parcial');
   if(lang==='es')await checkRetroEdit(page);
   assert.deepEqual(errors,[],file+'/'+lang+': errores JS');
   console.log('NUMBER_GLOSSARY '+JSON.stringify({file,lang,word:true,pdf:true,units:[3,5]}));
   await page.close();
  }
  console.log('PASS: cambio de número y retroversión con filtros y traducción opcional, ESP/VAL, Word/PDF, web/offline, regeneración y control de glosario.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
