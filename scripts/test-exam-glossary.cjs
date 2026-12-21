'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
function wordDocumentXml(bytes){
 let pos=0;
 while(pos+30<=bytes.length&&bytes.readUInt32LE(pos)===0x04034b50){
  const size=bytes.readUInt32LE(pos+18);
  const n=bytes.readUInt16LE(pos+26),extra=bytes.readUInt16LE(pos+28);
  const name=bytes.toString('utf8',pos+30,pos+30+n),begin=pos+30+n+extra;
  if(name==='word/document.xml')return bytes.toString('utf8',begin,begin+size);
  pos=begin+size;
 }
 throw Error('Word sin word/document.xml');
}
const ctx={window:{},document:{readyState:'loading',addEventListener(){}}};
for(const filename of ['offline-lemmas.js','lexicon-valenciano.js','vocabulary-generator.js'])
 vm.runInNewContext(read(filename),ctx,{filename});
const engine=ctx.window.ExaminaVocabulary;
const data=JSON.parse(read('data/lemmas/teacher-forms.json'));
const html=read('index.html'),first=html.indexOf('let vocab=');
assert(first>=0);
const start=first+'let vocab='.length,bank=JSON.parse(html.slice(start,html.indexOf(';',start)));
for(const found of html.matchAll(/vocab\.push\(\.\.\.(\[.*\])\);/g))
 bank.push(...JSON.parse(found[1]));
const latin=bank.filter(x=>(x.course||'latin1')==='latin1');
const latin4=bank.filter(x=>(x.course||'latin1')==='latin4');
const greek=bank.filter(x=>x.course==='greek1');
const greekWords=engine.analyze(data,
 'ψεῦσται πολλάκις καὶ φυλάττω φυλάσσω φυλάττοντες ἐφύλασσον θάλασσα θαλάσσης θάλαττα πράττω πράσσω',
 'gr1',greek,{contextual:true,sentenceGlossary:true});
assert(greekWords.every(x=>x.status==='documented'));
const terms=Array.from(engine.entries(greekWords),row=>engine.formatVocabularyEntry(row,'complete','gr1').normalize('NFC'));
assert.equal(terms.length,6,JSON.stringify(terms));
for(const expected of ['ψεύστης, –ου: ‘mentiroso’, ‘embustero’ (+ gen.)','πολλάκις (adv.): ‘muchas veces’',
 'καί (conj.): ‘y’','φυλάττω (–σσω): ‘proteger’','πράττω (–σσω): ‘hacer’','θάλαττα (–σσα), –ης: ‘mar’'])
 assert(terms.includes(expected),JSON.stringify(terms));
for(const [raw,visible] of [['μέλισσα, –ης','μέλιττα (–σσα), –ης'],['κρείσσων','κρείττων (–σσων)'],
 ['φυλάττω (también φυλάσσω)','φυλάττω (–σσω)'],['Ἀττική','Ἀττική'],['Ὀδυσσεύς','Ὀδυσσεύς']]){
 assert.equal(engine.greekAtticCitation(raw),visible);
 assert.equal(engine.greekAtticCitation(visible),visible);
}
const cases=[
 ['lat1',latin,'Galli','gallus','galli'],
 ['lat1',latin,'bona','bonus','bona'],
 ['lat4',latin4,'bona','bonus','bona']
];
for(const [course,vocabulary,form,left,right] of cases){
 const row=engine.analyze(data,form,course,vocabulary,{contextual:true})[0];
 assert.equal(row.status,'review',form+': no elegir un homógrafo automáticamente');
 assert(row.candidates.some(c=>c.lemma===left));
 assert(row.candidates.some(c=>c.lemma===right));
 assert(row.candidates.some(c=>c.entry&&c.meaning),'Debe ofrecer la ficha docente con glosa');
}
// El curso actual y el otro comparten formas, no unidades ni exigibilidad.
// Las coincidencias de mismo lema con distinta clase deben conservar ambas
// lecturas, frente a variantes de un solo lexema entre distintas unidades.
const allLatin=[...latin,...latin4];
const checkLatin=(form,course='lat4')=>
 engine.analyze(data,form,course,allLatin,{contextual:true})[0];
const classesOf=(row,lemma)=>Array.from(row.candidates)
 .filter(c=>c.lemma===lemma)
 .map(c=>engine.classifyVocabularyEntry(c.entry,'lat4')).sort();
for(const course of ['lat1','lat4']){
 for(const [form,lemma,expected] of [
  ['Latus','latus',['adjectives','nouns']],
  ['Adversus','adversus',['adjectives','prepositions']],
  ['Iuvenis','iuvenis',['adjectives','nouns']]
 ]){
  const result=checkLatin(form,course);
  assert.equal(result.status,'review',course+': '+form+' exige lectura docente');
  assert.deepEqual(classesOf(result,lemma),expected,
   course+': se ha descartado alguna categoría de '+form+': '+JSON.stringify(result.candidates.map(c=>c.entry)));
 }
}
assert.deepEqual(classesOf(checkLatin('Lata'),'latus'),['adjectives'],
 'El nominativo femenino lata no debe recibir la lectura del neutro latus');
assert.deepEqual(classesOf(checkLatin('Lateris'),'latus'),['nouns'],
 'El genitivo lateris no debe confundirse con el adjetivo latus');
assert.deepEqual(classesOf(checkLatin('Iuvenem'),'iuvenis'),['adjectives','nouns'],
 'La homografía persiste en el acusativo singular');
assert.equal(checkLatin('Miser').candidates.filter(c=>c.lemma==='miser').length,1,
 'miser, misera, miserum es el MISMO adjetivo que miser, –a, –um');
assert.equal(checkLatin('Via').candidates.filter(c=>c.lemma==='via').length,1,
 'No multiplicar una ficha por varias acepciones editoriales de via');
for(const entry of ['miser, misera, miserum',
 'pulcher, pulchra, pulchrum','celer, –eris, –ere']){
 assert.equal(engine.classifyVocabularyEntry(entry,'lat1'),'adjectives',
  'La ficha declinada como adjetivo no debe clasificarse como sustantivo: '+entry);
}
// Los posesivos siguen en el selector escolar de pronombres: no alterar
// la categorización docente por su flexión de adjetivo.
assert.equal(engine.classifyVocabularyEntry('noster, nostra, nostrum','lat1'),'pronouns');

for(const [entry,course,kind] of [
 ['bonus, –a, –um','lat1','adjectives'],
 ['Gallus, –a, –um','lat1','adjectives'],
 ['Galli, –orum','lat1','nouns'],
 ['hic, haec, hoc (pron.)','lat1','pronouns'],
 ['amo, amavi, amatum (1ª)','lat1','verbs'],
 ['bene (adv.)','lat1','adverbs'],
 ['et (conj.)','lat1','conjunctions'],
 ['cum (conj.)','lat1','conjunctions'],
 ['cum (prep. + abl.)','lat1','prepositions'],
 ['ad (prep. + ac.)','lat1','prepositions'],
 ['ad','lat1','prepositions'],
 ['ἐν','gr1','prepositions'],
 ['ἐκ/ἐξ + genitivo','gr1','prepositions'],
 ['ἐν + datiu','gr1','prepositions'],
 ['εἰς + acusativo','gr1','prepositions'],
 ['εἷς, μία, ἕν','gr1','numerals'],
 ['καί','gr1','conjunctions'],
 ['καὶ','gr1','conjunctions'],
 ['in + abl.','lat4','prepositions'],
 ['ā/ab + abl.','lat1','prepositions'],
 ['cum (conj.)','lat1','conjunctions'],
 ['ἐν (prep. + dat.)','gr1','prepositions'],
 ['καί (conj.)','gr1','conjunctions'],
 ['ὁ, ἡ, τό (art.)','gr1','articles'],
 ['μέν (part.)','gr1','particles'],
 ['ἐκεῖνος, –η, –ο (pron. dem.)','gr1','pronouns'],
 ['λόγος, –ου','gr1','nouns']
]){
 assert.equal(engine.classifyVocabularyEntry(entry,course),kind,'Tipo incorrecto: '+entry);
}
const groupedRows=[
 {form:'bonus',entry:'bonus, –a, –um',meaning:'bueno',status:'documented',lemma:'bonus',candidates:[]},
 {form:'amo',entry:'amo, amavi, amatum (1ª)',meaning:'amar',status:'documented',lemma:'amo',candidates:[]},
 {form:'hic',entry:'hic, haec, hoc (pron.)',meaning:'este',status:'documented',lemma:'hic',candidates:[]},
 {form:'bene',entry:'bene (adv.)',meaning:'bien',status:'documented',lemma:'bene',candidates:[]}
];
const project={course:'lat1',lang:'es',groupTypes:true,count:1,
 units:[{title:'UD1',mode:'complete',text:'Bonus amo hic bene.',analyzed:true,rows:groupedRows}]};
const xml=engine.documentXml(project);
for(const heading of ['Adjetivos','Verbos','Pronombres','Adverbios'])
 assert(xml.includes(heading),'Agrupación ausente: '+heading);
assert(xml.indexOf('Sustantivos y adjetivos')<xml.indexOf('Verbos'));
assert(xml.indexOf('Verbos')<xml.indexOf('Pronombres'));
assert(xml.includes('amo, amavi, amatum'));
const italic=xml.match(/<w:i\/>[^]*?amo, amavi, amatum/);
assert(italic,'El enunciado verbal debe ir en cursiva');
assert(!/<w:i\/>[^]*?\(1ª\)/.test(xml.slice(xml.indexOf('amo, amavi, amatum'),xml.indexOf('amo, amavi, amatum')+280)),
 'La indicación de conjugación no debe ir en cursiva');
assert(!engine.documentXml({...project,groupTypes:false}).includes('Sustantivos y adjetivos'));

(async()=>{
 const server=http.createServer((request,response)=>{
  response.setHeader('Content-Type','text/html; charset=utf-8');
  response.end(read('offline.html'));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1200,height:850}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/offline.html',{waitUntil:'load'});
  const requirements=await page.evaluate(()=>{
   const stored=JSON.parse(localStorage.getItem('examina_required_v9')||'[]');
   const course=document.getElementById('course');
   course.value='latin1';course.dispatchEvent(new Event('change',{bubbles:true}));
   const lat1={
    early:isRequired('ambulo, ambulavi, ambulatum (1ª)',['UD1']),
    bos:isRequired('bos, bovis (m.)',['UD4']),
    dux:isRequired('dux, ducis (m.)',['UD4']),
    civisBefore:isRequired('civis, –is (m.)',['UD4']),
    civisAfter:isRequired('civis, –is (m.)',['UD6'])
   };
   course.value='latin4';course.dispatchEvent(new Event('change',{bubbles:true}));
   const lat4={
    early:isRequired('puella, –æ',['UD1']),
    pending:isRequired('adventus, –us',['UD8']),
    ready:isRequired('adventus, –us',['UD9'])
   };
   course.value='greek1';course.dispatchEvent(new Event('change',{bubbles:true}));
   const greek={pending:isRequired('δοῦλος, –ου',['UD3']),ready:isRequired('δοῦλος, –ου',['UD4'])};
   return {count1:stored.filter(x=>x.course==='latin1').length,
    count4:stored.filter(x=>x.course==='latin4').length,
    countG:stored.filter(x=>x.course==='greek1').length,
    seed:localStorage.getItem('examina_required_docente_20261211'),
    lat1,lat4,greek};
  });
  assert.deepEqual([requirements.count1,requirements.count4,requirements.countG],[117,127,172]);
  assert.equal(requirements.seed,'2026-12-11');
  assert.deepEqual(requirements.lat1,{early:true,bos:false,dux:true,civisBefore:false,civisAfter:true});
  assert.deepEqual(requirements.lat4,{early:true,pending:false,ready:true});
  assert.deepEqual(requirements.greek,{pending:false,ready:true});
  await page.evaluate(()=>{
   const rows=JSON.parse(localStorage.getItem('examina_required_v9'));
   const remaining=rows.filter(x=>!(x.course==='latin4'&&
    x.entry.startsWith('admīror')&&x.unit==='UD10'));
   localStorage.setItem('examina_required_v9',JSON.stringify(remaining));
  });
  await page.reload();
  const stillRemoved=await page.evaluate(()=>JSON.parse(
   localStorage.getItem('examina_required_v9')).some(x=>
   x.course==='latin4'&&x.entry.startsWith('admīror')&&x.unit==='UD10'));
  assert.equal(stillRemoved,false,
   'Una corrección docente no puede revertirse al recargar la lista exigible');
  // La gestión del exigible debe mantener edición y filtrado incluso con
  // muchas filas. No se altera ningún registro docente persistente.
  const managerBatch=await page.evaluate(()=>{
   const originalLength=examRequired.length;
   const selected=window.confirm;window.confirm=()=>true;
   const course=document.getElementById('vmCourse');
   const unit=document.getElementById('vmUnit');
   const search=document.getElementById('vmSearch');
   try{
    for(let i=0;i<80;i++)examRequired.push({
     course:'latin4',unit:'UD1',entry:'vocabulum-perf-'+i+', –i',
     key:'vocabulum-perf-'+i,meaning:'prueba '+i
    });
    course.value='latin4';course.dispatchEvent(new Event('change',{bubbles:true}));
    unit.value='UD1';unit.dispatchEvent(new Event('change',{bubbles:true}));
    search.value='vocabulum-perf-';search.dispatchEvent(new Event('input',{bubbles:true}));
    const entries=document.querySelectorAll('#vmRows tr');
    const options=[...entries].map(tr=>tr.querySelector('select')?.options.length||0);
    search.value='vocabulum-perf-17';search.dispatchEvent(new Event('input',{bubbles:true}));
    const one=document.querySelector('#vmRows tr');
    const name=one.querySelector('input[aria-label="Enunciado"]');
    const meaning=one.querySelector('input[aria-label="Traducción"]');
    meaning.value='traducción cambiada';meaning.dispatchEvent(new Event('change',{bubbles:true}));
    const changed=examRequired.find(x=>x.entry==='vocabulum-perf-17, –i')?.meaning;
    const selector=one.querySelector('select');
    selector.value='UD2';selector.dispatchEvent(new Event('change',{bubbles:true}));
    const moved=examRequired.find(x=>x.entry==='vocabulum-perf-17, –i')?.unit;
    const gone=document.querySelectorAll('#vmRows tr').length;
    unit.value='UD2';unit.dispatchEvent(new Event('change',{bubbles:true}));
    const found=document.querySelectorAll('#vmRows tr').length;
    return {count:entries.length,allOptions:options.every(n=>n>=9),
     changed,moved,gone,found};
   }finally{
    examRequired.length=originalLength;
    window.confirm=selected;search.value='';
    saveRequired();unit.dispatchEvent(new Event('change',{bubbles:true}));
   }
  });
  assert.deepEqual(managerBatch,{count:80,allOptions:true,
   changed:'traducción cambiada',moved:'UD2',gone:0,found:1},
   'El gestor exigible debe actualizar filas, traducciones y unidades sin pérdidas');
  await page.locator('#vmShowExam').click();
  await page.locator('#group-course').evaluate(el=>el.open=true);
  await page.locator('#group-content').evaluate(el=>el.open=true);
  await page.locator('#group-sentences').evaluate(el=>el.open=true);
  await page.locator('#group-vocab').evaluate(el=>el.open=true);
  await page.evaluate(()=>{
   for(const [id,value] of [['course','latin1'],['model','mixto']]){
    const el=document.getElementById(id);el.value=value;
    el.dispatchEvent(new Event('change',{bubbles:true}));
   }
   const lines=document.getElementById('newSentences');
   lines.value='Galli pugnant.\nBona sunt.';
   lines.dispatchEvent(new Event('input',{bubbles:true}));
   generate();
  });
  await page.waitForFunction(()=>document.querySelectorAll('#examGlossPending select.exam-gloss-lemma').length>=2,
   {timeout:30000});
  const labels=await page.locator('#examGlossPending .exam-gloss-review-choice').allTextContents();
  assert(labels.some(x=>x.includes('Galli')));
  assert(labels.some(x=>x.includes('Bona')||x.includes('bona')));
  const galli=page.locator('#examGlossPending .exam-gloss-review-choice').filter({hasText:'Galli'}).first();
  assert((await galli.locator('option').allTextContents()).some(s=>s.includes('Gallus, –a, –um')));
  const gallusValue=await galli.locator('option').filter({hasText:'Gallus, –a, –um'}).first().getAttribute('value');
  await galli.locator('select').evaluate((el,value)=>{
   el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));
  },gallusValue);
  assert.match(await page.locator('#examGlossSelected').textContent(),/Lecturas elegidas/);
  assert.match(await page.locator('#examSentenceGlossary .final-gloss').innerText(),/Gallus/);
  const bona=page.locator('#examGlossPending .exam-gloss-review-choice')
   .filter({has:page.locator('.exam-review-form').filter({hasText:/^Bona$/i})}).first();
  assert.equal(await bona.count(),1,'Debe existir exactamente una tarjeta para la forma Bona');
  const value=await bona.locator('option').filter({hasText:'bonus, –a, –um'}).first().getAttribute('value');
  await bona.locator('select').evaluate((el,value)=>{
   el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));
  },value);
  assert.match(await page.locator('#examSentenceGlossary .final-gloss').innerText(),/bonus/);
  assert(!await page.locator('#examSentenceGlossary').innerText().then(s=>s.includes('Revisión necesaria: bona, Galli')));
  const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('examina_exam_gloss_choices_v1')));
  assert.equal(Object.keys(stored).length,2,'Las dos decisiones deben persistir');
  // Una traducción guardada antiguamente no puede sobrescribir una glosa
  // corregida en el banco docente: la decisión conserva el LEMA elegido.
  const revalidated=await page.evaluate(()=>{
   const ids=Object.keys(examGlossDecisions),id=ids.find(k=>examGlossDecisions[k].entry.includes('Gallus'));
   if(!id)throw Error('Falta la decisión del adjetivo Gallus');
   const previous={...examGlossDecisions[id]};
   examGlossDecisions[id]={...previous,entry:'Enunciado obsoleto',
    meaning:'GLOSA_OBSOLETA',meaning_va:'GLOSA_OBSOLETA'};
   refreshSentenceGlossary();
   const output=document.getElementById('examSentenceGlossary').textContent;
   examGlossDecisions[id]=previous;
   refreshSentenceGlossary();
   return {output,stillSelected:output.includes('Gallus')};
  });
  assert(revalidated.stillSelected,'Una corrección de enunciado hizo perder la decisión del lema');
  assert(!revalidated.output.includes('GLOSA_OBSOLETA')&&!revalidated.output.includes('Enunciado obsoleto'),
   'La ficha guardada ha reemplazado indebidamente los datos actuales del banco');
  // La versión para el alumnado debe contener los enunciados elegidos.
  const waiting=page.waitForEvent('download');
  await page.evaluate(()=>exportWord(false));
  const docx=await waiting,xml=wordDocumentXml(fs.readFileSync(await docx.path()));
  assert(xml.includes('Gallus')&&xml.includes('bonus'),
   'Word: faltan los dos lemas resueltos desde el menú del glosario');
  assert(!xml.includes('GLOSA_OBSOLETA'),'Word contiene una glosa caducada');
  await page.reload();
  await page.locator('#vmShowExam').click();
  await page.locator('#group-course').evaluate(el=>el.open=true);
  await page.locator('#group-content').evaluate(el=>el.open=true);
  await page.locator('#group-sentences').evaluate(el=>el.open=true);
  await page.locator('#group-vocab').evaluate(el=>el.open=true);
  await page.evaluate(()=>{
   const course=document.getElementById('course');
   course.value='latin1';course.dispatchEvent(new Event('change',{bubbles:true}));
   const model=document.getElementById('model');
   model.value='mixto';model.dispatchEvent(new Event('change',{bubbles:true}));
   const editor=document.getElementById('newSentences');
   editor.value='Galli pugnant.\nBona sunt.';
   editor.dispatchEvent(new Event('input',{bubbles:true}));
   generate();
  });
  await page.waitForFunction(()=>document.querySelector('#examGlossSelected .exam-gloss-selected'));
  assert.equal(await page.locator('#examGlossSelected .exam-gloss-lemma').count(),2);
  await page.locator('#examGlossSelected .exam-gloss-lemma').first().evaluate(el=>{
   el.value='';el.dispatchEvent(new Event('change',{bubbles:true}));
  });
  assert.equal(await page.locator('#examGlossPending .exam-gloss-lemma').count(),1);
  for(const id of ['glossNouns','glossAdjectives','glossPronouns','glossArticles','glossParticles','glossOther','glossPrepositions','glossHideRequired'])
   assert.equal(await page.locator('#'+id).count(),1,id);
  const independent=await page.evaluate(()=>{
   const preps=document.getElementById('glossPrepositions');
   const other=document.getElementById('glossConjunctions'),adverbs=document.getElementById('glossAdverbs');
   const scope=document.getElementById('glossScope');
   scope.value='all';
   const run=()=>({prep:glossAccept('ad (prep. + ac.)',['UD7']),
    barePrep:glossAccept('ad',['UD7']),
    conj:glossAccept('cum (conj.)',['UD7']),
    adv:glossAccept('bene (adv.)',['UD7'])});
   const initial=run();
   other.checked=false;adverbs.checked=false;other.dispatchEvent(new Event('change',{bubbles:true}));
   const onlyPrepositions=run();
   other.checked=true;adverbs.checked=true;other.dispatchEvent(new Event('change',{bubbles:true}));
   preps.checked=false;preps.dispatchEvent(new Event('change',{bubbles:true}));
   const onlyOther=run();
   preps.checked=true;preps.dispatchEvent(new Event('change',{bubbles:true}));
   return {initial,onlyPrepositions,onlyOther};
  });
  assert.deepEqual(independent.initial,{prep:true,barePrep:true,conj:true,adv:true});
  assert.deepEqual(independent.onlyPrepositions,{prep:true,barePrep:true,conj:false,adv:false});
  assert.deepEqual(independent.onlyOther,{prep:false,barePrep:false,conj:true,adv:true});
  // El selector estaba bien conectado, pero el filtro FINAL borraba todas
  // las preposiciones aun cuando la casilla estaba activada.
  const categories=await page.evaluate(()=>{
   const course=document.getElementById('course');
   course.value='latin1';course.dispatchEvent(new Event('change',{bubbles:true}));
   document.getElementById('autoGloss').checked=true;
   document.getElementById('glossScope').value='all';
   const prep=document.getElementById('glossPrepositions');
   const other=document.getElementById('glossConjunctions'),adverbs=document.getElementById('glossAdverbs');
   const previous={prep:prep.checked,other:other.checked,adverbs:adverbs.checked};
   const render=()=>{
    const root=document.createElement('div');
    root.innerHTML=buildFinalLexicon(['UD7'],
     [{text:'Ad urbem ambulat et bene laborat.'}]);
    return [...root.querySelectorAll('.gloss-item')].map(el=>el.textContent.trim());
   };
   prep.checked=true;other.checked=true;adverbs.checked=true;
   const both=render();
   prep.checked=false;
   const withoutPrep=render();
   prep.checked=true;other.checked=false;
   const withoutConjunction=render();
   other.checked=true;adverbs.checked=false;
   const withoutAdverbs=render();
   prep.checked=previous.prep;other.checked=previous.other;adverbs.checked=previous.adverbs;
   return {both,withoutPrep,withoutConjunction,withoutAdverbs};
  });
  const hasPrep=rows=>rows.some(row=>/^ad\b/i.test(row)&&/prep/i.test(row));
  // El banco puede conservar una cita docente sin abreviatura POS; la
  // clasificación de categoría ya se contrasta por separado arriba.
  const hasConj=rows=>rows.some(row=>/^et\b/i.test(row));
  const hasAdv=rows=>rows.some(row=>/^bene\b/i.test(
   row.normalize('NFD').replace(/\p{M}/gu,'')));
  assert(hasPrep(categories.both),'La casilla activada no añade ad al vocabulario final');
  assert(hasConj(categories.both)&&hasAdv(categories.both),
   'Faltan adverbios o conjunciones: '+JSON.stringify(categories));
  assert(!hasPrep(categories.withoutPrep)&&hasConj(categories.withoutPrep)&&hasAdv(categories.withoutPrep),
   'Excluir preposiciones no debe ocultar adverbios ni conjunciones');
  assert(hasPrep(categories.withoutConjunction)&&!hasConj(categories.withoutConjunction)&&hasAdv(categories.withoutConjunction),
   'Excluir conjunciones conserva preposiciones y adverbios');
  assert(hasPrep(categories.withoutAdverbs)&&hasConj(categories.withoutAdverbs)&&!hasAdv(categories.withoutAdverbs),
   'Excluir adverbios conserva preposiciones y conjunciones');

  // Tres palabras de oraciones de Latín de 4.º: no figuran en su
  // programación curricular, pero sí tienen análisis escolares verificables.
  // El banco complementario SOLO actúa en el glosario y respeta glosas propias.
  const newGloss=await page.evaluate(()=>{
   const course=document.getElementById('course');
   course.value='latin4';course.dispatchEvent(new Event('change',{bubbles:true}));
   const model=document.getElementById('model');
   model.value='tablas';model.dispatchEvent(new Event('change',{bubbles:true}));
   const scope=document.getElementById('glossScope');scope.value='all';
   scope.dispatchEvent(new Event('change',{bubbles:true}));
   for(const id of ['glossVerbs','glossAdjectives','glossOther'])
    document.getElementById(id).checked=true;
   const main=latinSharedBank.vocabulary('latin4'),supp=latinSentenceGlossaryBank('latin4');
   const identified=window.ExaminaVocabulary.analyze(
    window.ExaminaOfflineLemmatizer.currentData(),
    'Arat. Doctusque scribit.','lat4',supp,{contextual:true});
   const result={
    before:main.length,after:supp.length,
    units:latinSharedBank.units('latin4'),
    baselineExtra:main.filter(x=>/^(aro|scribo|doctus),/i.test(x.entry)).length,
    forms:identified.map(row=>({form:row.form,lemma:row.lemma,status:row.status,
      encliticQue:row.encliticQue,candidates:row.candidates.map(c=>c.lemma)}))
   };
   const sentences=document.getElementById('newSentences');
   sentences.value='Arat. Doctusque scribit.';
   sentences.dispatchEvent(new Event('input',{bubbles:true}));
   generate();
   result.examination=document.getElementById('examSentenceGlossary')?.innerText||'';
   return result;
  });
  assert(newGloss.after>newGloss.before+100,'El glosario latino no reúne ambos cursos');
  assert.equal(newGloss.baselineExtra,0,'Se alteró el banco curricular original de 4.º');
  const shared=await page.evaluate(()=>{
   const data=window.ExaminaOfflineLemmatizer.currentData();
   const engine=window.ExaminaVocabulary;
   const get=(course,word)=>engine.analyze(data,word,course==='latin1'?'lat1':'lat4',
    latinSentenceGlossaryBank(course),{contextual:true})[0];
   const caelo=get('latin4','caelum'),gema=get('latin1','gemma');
   const activeAmo=get('latin4','amat'),activeIter=get('latin1','iter');
   const courseNode=document.getElementById('course'),old=courseNode.value;
   courseNode.value='latin4';
   const caeloExigible4=isRequired('cælum, –i',['UD1']);
   courseNode.value='latin1';
   const caeloExigible1=isRequired('cælum, –i',['UD1']);
   courseNode.value=old;
   return {caelo:{status:caelo.status,lemma:caelo.lemma},
    gema:{status:gema.status,lemma:gema.lemma},
    activeAmo:{entry:activeAmo.entry,meaning:activeAmo.meaning},
    activeIter:{entry:activeIter.entry,meaning:activeIter.meaning},
    caeloExigible4,caeloExigible1,initial:vocab.length};
  });
  assert.equal(shared.caelo.status,'documented','Latín de 4.º no reconoce el banco de Latín I');
  assert.equal(shared.caelo.lemma,'caelum');
  assert.equal(shared.gema.status,'documented','Latín I no reconoce el banco de 4.º');
  assert.equal(shared.gema.lemma,'gemma');
  assert.equal(shared.activeAmo.entry,'ămō, ămāvī, ămātum (1ª)',
   'El banco compartido ha sustituido el enunciado propio de 4.º');
  assert.equal(shared.activeAmo.meaning,'amar');
  assert.equal(shared.activeIter.meaning,'camino',
   'No prevalece la última glosa docente original de Latín I');
  assert.equal(shared.caeloExigible4,false,'Una ficha ajena se ha hecho exigible en 4.º');
  assert.equal(shared.caeloExigible1,false,'Cælum no es exigible en Latín I UD1 por pertenecer al banco general');
  assert.equal(shared.initial,2046,'No se debe modificar el banco docente original');
  assert.deepEqual([...new Set(newGloss.units)].sort((a,b)=>a.localeCompare(b,'es',{numeric:true})),
   ['UD1','UD2','UD3','UD4','UD5','UD6','UD7','UD8','UD9','UD10'],
   'La incorporación no debe crear unidades artificiales');
  for(const [surface,lemma] of [['Arat','aro'],['Doctusque','doctus'],['scribit','scribo']]){
   const hit=newGloss.forms.find(row=>row.form===surface);
   assert(hit,'Sin análisis del token '+surface);
   if(surface==='Doctusque'){
    assert.equal(hit.status,'review','La unión debe conservar la alternativa participial');
    assert(hit.candidates.includes('doceo')&&hit.candidates.includes('doctus'),
     'Se han ocultado lecturas morfológicas de doctusque');
   }else{
    assert.equal(hit.status,'documented',surface+' aún no se identifica');
    assert.equal(hit.lemma,lemma,'Lema equivocado para '+surface);
   }
  }
  assert.equal(newGloss.forms.find(x=>x.form==='Doctusque').encliticQue,true,
   'No se separa el nexo copulativo -que');
  // No se elige automáticamente entre el adjetivo y el posible participio.
  const doctusChoice=page.locator('#examGlossPending .exam-gloss-review-choice')
   .filter({hasText:'Doctusque'}).first();
  const doctusOption=doctusChoice.locator('option').filter({hasText:'doctus, –a, –um'}).first();
  const doctusValue=await doctusOption.getAttribute('value');
  assert(doctusValue!==null,'No está disponible el adjetivo documentado');
  await page.locator('#examRefinementReview').click();
  await doctusChoice.locator('select').selectOption(doctusValue);
  await page.keyboard.press('Escape');
  const selectedGloss=await page.locator('#examSentenceGlossary').innerText();
  for(const term of ['aro','doctus','scribo','–que'])
   assert(selectedGloss.includes(term),'No aparece '+term+' en la vista previa');
  assert(!newGloss.examination.includes('sin candidatos'),'Siguen apareciendo formas desconocidas');
  // No se crea un lema sintético doctusque ni se promociona nada a morfología.
  assert.equal(await page.evaluate(()=>latinSharedBank.vocabulary('latin4').some(x=>
   /^doctusque\b/i.test(x.entry))),false);
  // Rendimiento: la vista del glosario conserva su identidad mientras su
  // contenido sea idéntico, pero detecta TODO cambio del banco docente,
  // incluso cuando se edita in situ sin modificar la longitud del array.
  const memoized=await page.evaluate(()=>{
   const original=latinSentenceGlossaryBank('latin4');
   const same=latinSentenceGlossaryBank('latin4');
   const latin1=latinSentenceGlossaryBank('latin1');
   const before=buildFinalLexicon(['UD7'],[{text:'Arat et scribit.'}]);
   const after=buildFinalLexicon(['UD7'],[{text:'Arat et scribit.'}]);
   const row=original.find(r=>r.course==='latin4'&&vocab.includes(r)&&String(r.meaning||'').trim());
   if(!row)throw Error('No se encontró una ficha editable del curso');
   const meaning=row.meaning;
   let edited=false,restored=false,added=false,removed=false,required=false;
   try{
    row.meaning=meaning+' [CAMBIO TEMPORAL]';
    const changed=latinSentenceGlossaryBank('latin4');
    edited=changed!==original&&changed.some(r=>r===row&&
     r.meaning.endsWith('[CAMBIO TEMPORAL]'));
   }finally{row.meaning=meaning}
   const current=latinSentenceGlossaryBank('latin4');
   restored=current!==original&&current.some(r=>r===row&&r.meaning===meaning);
   const size=vocab.length;
   try{
    vocab.push({course:'latin4',unit:'UD3',entry:'tempuscache, –i',
     meaning:'prueba temporal',meaning_va:'prova temporal'});
    const grown=latinSentenceGlossaryBank('latin4');
    added=grown!==current&&grown.some(r=>r.entry==='tempuscache, –i');
   }finally{vocab.length=size}
   const shrunk=latinSentenceGlossaryBank('latin4');
   removed=!shrunk.some(r=>r.entry==='tempuscache, –i');
   const requiredSize=examRequired.length;
   try{
    examRequired.push({course:'latin4',unit:'UD4',
     entry:'quidditascache, –atis (f.)'});
    const updated=latinSentenceGlossaryBank('latin4');
    required=updated.some(r=>r.entry==='quidditascache, –atis (f.)');
   }finally{examRequired.length=requiredSize}
   const final=latinSentenceGlossaryBank('latin4');
   const noResidual=!final.some(r=>r.entry==='quidditascache, –atis (f.)');
   return {stable:original===same,differentCourse:original!==latin1,
    identicalMarkup:before===after,edited,restored,added,removed,
    required,noResidual};
  });
  assert.deepEqual(memoized,{
   stable:true,differentCourse:true,identicalMarkup:true,
   edited:true,restored:true,added:true,removed:true,
   required:true,noResidual:true
  },'La caché debe conservar la identidad y caducar tras cada edición real');
  const customOverride=await page.evaluate(()=>{
   const len=vocab.length;
   vocab.push({course:'latin4',unit:'UD3',entry:'aro, aravi, aratum (1ª)',
    meaning:'arar (acepción docente)',meaning_va:'llaurar (accepció docent)'});
   const rows=latinSentenceGlossaryBank('latin4').filter(x=>/^aro,/i.test(x.entry));
   vocab.length=len;
   return rows.map(row=>row.meaning);
  });
  assert.equal(customOverride[0],'arar (acepción docente)',
   'La glosa del curso actual debe tener prioridad sobre la del otro curso');
  // La UD6 de Latín 4.º cambia la presentación, NO la lematización.
  // Incluso los verbos procedentes solo de Latín I se citan por el presente
  // hasta UD5. Tras la UD6 aparecen perfecto y supino disponibles.
  const schoolCitations=await page.evaluate(()=>{
   const entry=latinExamGlossEntry;
   const early=['UD3'],late=['UD6'];
   const sourceAro='aro, aravi, aratum (1ª)';
   const sourceSum='sum, fŭī – (irr.)';
   const sourceAmo='ămō, ămāvī, ămātum (1ª)';
   const visible=markup=>{
    const box=document.createElement('div');
    box.innerHTML=markup;
    return box.textContent;
   };
   const renderedEarly=visible(buildFinalLexicon(early,[{text:'Arat et sum.'}]));
   const renderedLate=visible(buildFinalLexicon(late,[{text:'Arat et sum.'}]));
   return {
    earlyAro:entry(sourceAro,'latin4',early),
    earlySum:entry(sourceSum,'latin4',early),
    earlyAmo:entry(sourceAmo,'latin4',early),
    earlyUd1Sum:entry(sourceSum,'latin4',['UD1']),
    lateAro:entry(sourceAro,'latin4',late),
    lateSum:entry(sourceSum,'latin4',late),
    latin1:entry(sourceAro,'latin1',early),
    adjective:entry('bonus, –a, –um','latin4',early),
    early:renderedEarly,late:renderedLate
   };
  });
  assert.equal(schoolCitations.earlyAro,'aro (1ª)');
  assert.equal(schoolCitations.earlySum,'sŭm (irr.)');
  assert.equal(schoolCitations.earlyAmo,'ămo (1ª)');
  assert.equal(schoolCitations.earlyUd1Sum,'sŭm (irr.)');
  assert.equal(schoolCitations.lateAro,'aro, aravi, aratum (1ª)');
  assert.equal(schoolCitations.lateSum,'sum, fŭī – (irr.)');
  assert.equal(schoolCitations.latin1,'aro (1ª)',
   'Latín I debe abreviar la cita antes de la unidad del perfecto');
  assert.equal(schoolCitations.adjective,'bonus, –a, –um',
   'La abreviación no afecta a adjetivos');
  assert(schoolCitations.early.includes('aro (1ª)')&&
   schoolCitations.early.includes('sŭm (irr.)'),
   'La presentación de UD3 no usa enunciados progresivos');
  assert(!schoolCitations.early.includes('aravi')&&
   !schoolCitations.early.includes('fŭī'),
   'No anticipar los temas del perfecto/supino antes de UD6');
  assert(schoolCitations.late.includes('aravi')&&
   schoolCitations.late.includes('fŭī'),
   'UD6 debe recuperar los temas verbales documentados');

  for(const [language,expected] of [['es',['arar','escribir','sabio']],['va',['llaurar','escriure','savi']]]){
   await page.evaluate(lang=>{
    const control=document.getElementById('lang');control.value=lang;
    control.dispatchEvent(new Event('change',{bubbles:true}));
    generate();
   },language);
   const shown=await page.locator('#examSentenceGlossary').innerText();
   for(const term of expected)assert(shown.includes(term),
    'Falta traducción '+language+': '+term);
   const downloadPromise=page.waitForEvent('download');
   await page.evaluate(()=>exportWord(false));
   const download=await downloadPromise,xml=wordDocumentXml(fs.readFileSync(await download.path()));
   for(const term of ['aro','doctus','scribo',...expected])
    assert(xml.includes(term),'Falta '+term+' en Word '+language);
   assert(!xml.includes('Revisión necesaria (sin candidatos)'),
    'Word no puede llevar un aviso de revisión pendiente');
  }
  // Dos apariciones de la misma grafía: el profesor elige una clase
  // distinta en cada una y el glosario y Word conservan ambas.
  const homograph=await page.evaluate(()=>{
   const course=document.getElementById('course');
   course.value='latin4';course.dispatchEvent(new Event('change',{bubbles:true}));
   const model=document.getElementById('model');
   model.value='tablas';model.dispatchEvent(new Event('change',{bubbles:true}));
   document.getElementById('autoGloss').checked=true;
   document.getElementById('glossScope').value='all';
   document.getElementById('glossNouns').checked=true;
   document.getElementById('glossAdjectives').checked=true;
   const editor=document.getElementById('newSentences');
   editor.value='Latus.\nLatus.';
   editor.dispatchEvent(new Event('input',{bubbles:true}));
   generate();
   const selects=[...document.querySelectorAll('#examGlossPending .exam-gloss-lemma')]
    .filter(s=>s.closest('label')?.textContent.includes('Latus'));
   return selects.map(s=>{
    const found=examGlossCandidates.get(s.dataset.identity);
    return [...s.options].filter(o=>o.value!=='').map(o=>({
     value:o.value,kind:window.ExaminaVocabulary.classifyVocabularyEntry(
      found.candidates[Number(o.value)].entry,'lat4')
    }));
   });
  });
  assert.equal(homograph.length,2,'Las dos apariciones de latus deben permitir elección independiente');
  assert(homograph.every(row=>row.some(o=>o.kind==='nouns')&&row.some(o=>o.kind==='adjectives')),
   'No se ofrecen ambas clases en el selector de cada latus: '+JSON.stringify(homograph));
  await page.locator('#examRefinementReview').click();
  const firstLatus=page.locator('#examGlossPending .exam-gloss-lemma').first();
  await firstLatus.selectOption(homograph[0].find(o=>o.kind==='nouns').value);
  const secondLatus=page.locator('#examGlossPending .exam-gloss-lemma').first();
  await secondLatus.selectOption(homograph[1].find(o=>o.kind==='adjectives').value);
  await page.keyboard.press('Escape');
  const bothKinds=await page.evaluate(()=>{
   const items=[...document.querySelectorAll('#examSentenceGlossary .gloss-item')];
   return {matching:items.filter(el=>el.textContent.toLowerCase().includes('latus')||
    el.textContent.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().includes('latus'))
     .map(el=>el.textContent),
    choices:[...document.querySelectorAll('#examGlossSelected .exam-gloss-selected')].map(e=>e.textContent)
   };
  });
  assert.equal(bothKinds.matching.length,2,'El glosario colapsa dos clases de latus: '+JSON.stringify(bothKinds));
  assert(bothKinds.matching.some(x=>/lateris/i.test(x.normalize('NFD').replace(/\p{M}/gu,''))),
   'Falta la lectura del sustantivo latus, lateris');
  assert(bothKinds.matching.some(x=>/[–-]a,\s*[–-]um/i.test(x)),
   'Falta la lectura del adjetivo latus, –a, –um');
  const wordHomograph=page.waitForEvent('download');
  await page.evaluate(()=>exportWord(false));
  const wordHomographFile=await wordHomograph;
  const wordHomographXml=wordDocumentXml(fs.readFileSync(await wordHomographFile.path()));
  assert(/lateris/i.test(wordHomographXml.normalize('NFD').replace(/\p{M}/gu,'')),
   'Word no conserva el sustantivo latus');
  assert(/latus/i.test(wordHomographXml.normalize('NFD').replace(/\p{M}/gu,''))&&
   /[–-]a,\s*[–-]um/.test(wordHomographXml),
   'Word no conserva el adjetivo latus');
  // La escritura de un texto largo se agrupa, sin dejar Word o el
  // borrador con un glosario antiguo si se exporta inmediatamente.
  const batching=await page.evaluate(()=>{
   const course=document.getElementById('course');
   course.value='latin1';course.dispatchEvent(new Event('change',{bubbles:true}));
   const model=document.getElementById('model');
   model.value='mixto';model.dispatchEvent(new Event('change',{bubbles:true}));
   const source=document.getElementById('newSentences');
   const long=('Puella in villa laborat. ').repeat(23)+'Puella amat.';
   source.value=long;source.dispatchEvent(new Event('input',{bubbles:true}));
   const stored=JSON.parse(localStorage.getItem('examina_exam_sentences_v1')||'{}');
   const pending=typeof window.ExaminaFlushSentenceGlossary==='function'&&
    document.getElementById('examSentenceGlossary')?.textContent.indexOf('villa')===-1;
   return {pending,source:source.value,
    preview:document.querySelector('[data-sentence-slot="0"]')?.textContent,
    saved:(stored['latin1/mixto']||[])[0]};
  });
  assert.equal(batching.pending,true,'Un texto largo debe agruparse antes de analizarse');
  assert.equal(batching.preview,batching.source,'La vista del enunciado debe actualizarse inmediatamente');
  assert.equal(batching.saved,batching.source,'El borrador debe estar persistido al pulsar una tecla');
  const pendingWord=page.waitForEvent('download');
  await page.evaluate(()=>exportWord(false));
  const immediateWord=await pendingWord;
  const immediateXml=wordDocumentXml(fs.readFileSync(await immediateWord.path()));
  assert(immediateXml.includes('Puella amat.')&&immediateXml.includes('villa'),
   'La exportación inmediata después de escribir debe incluir la última oración');
  const refreshed=await page.locator('#examSentenceGlossary .gloss-item').allTextContents();
  assert(refreshed.length>0,'Word debe forzar el glosario antes de exportar');
  await page.evaluate(()=>{
   const input=document.getElementById('newSentences');
   input.value='Puella amat.';
   input.dispatchEvent(new Event('input',{bubbles:true}));
  });
  assert.equal(await page.locator('[data-sentence-slot="0"]').textContent(),'Puella amat.');
  // Cambiar solo la cantidad de formas en Latín I no debe llamar a generate()
  // ni perder los nodos y las ediciones de las otras preguntas.
  const directResize=await page.evaluate(()=>{
   const course=document.getElementById('course');
   course.value='latin1';course.dispatchEvent(new Event('change',{bubbles:true}));
   const model=document.getElementById('model');
   model.value='tablas';model.dispatchEvent(new Event('change',{bubbles:true}));
   const units=document.querySelectorAll('#unitChoices .unit-choice');
   if(units[0]){units[0].checked=true;units[0].dispatchEvent(new Event('change',{bubbles:true}))}
   const counter=document.getElementById('count-forms');
   counter.value='4';generate();
   const heading=document.querySelector('#paper .exam-question[data-exam-kind="decl"]');
   const formHeading=document.querySelector('#paper .exam-question[data-exam-kind="forms"]');
   if(!heading||!formHeading)throw Error('No hay pregunta nominal y de análisis en el examen completo');
   heading.dataset.preserveResize='yes';
   const formerGenerate=generate;let calls=0;
   generate=function(){calls++;return formerGenerate()};
   try{
    counter.value='6';counter.dispatchEvent(new Event('change',{bubbles:true}));
    const rows=document.querySelectorAll('#paper [data-analysis-slot]');
    const answer=document.querySelector('#answerkey li[data-exam-kind="forms"] ol');
    return {calls,stable:heading.isConnected,
     sameHeading:heading.dataset.preserveResize==='yes',
     forms:rows.length,answers:answer?.querySelectorAll('li').length||0,
     initialHeadingPreserved:formHeading.isConnected};
   }finally{generate=formerGenerate}
  });
  assert.equal(directResize.calls,0,'Cambiar formas no debe generar el examen latino completo');
  assert.equal(directResize.stable,true,'Se ha sustituido la pregunta de declinación');
  assert.equal(directResize.sameHeading,true,'Se ha perdido una edición en otra pregunta');
  assert.equal(directResize.initialHeadingPreserved,true,'Se ha sustituido el enunciado de análisis');
  assert.equal(directResize.forms,6,'El apartado de análisis no se ha redimensionado');
  assert.equal(directResize.answers,6,'Las soluciones de análisis no están sincronizadas');
  // Los índices morfológicos no cambian el orden, las etiquetas ni las
  // ambigüedades de las formas; una consulta repetida da el mismo resultado.
  const lookupIndex=await page.evaluate(async()=>{
   const engine=window.ExaminaMorphology;
   const lat=await engine.lookup('lat','puella','form');
   const repeated=await engine.lookup('lat','puella','form');
   const greek=await engine.lookup('grc','λόγος','lemma');
   const greekRepeated=await engine.lookup('grc','λόγος','lemma');
   const ids=rows=>rows.map(x=>JSON.stringify([x.headword,x.surface,x.features]));
   return {latinCount:lat.length,greekCount:greek.length,
    latinStable:JSON.stringify(lat)===JSON.stringify(repeated),
    greekStable:JSON.stringify(greek)===JSON.stringify(greekRepeated),
    latinUnique:new Set(ids(lat)).size===lat.length,
    greekUnique:new Set(ids(greek)).size===greek.length,
    latinNom:lat.some(x=>x.headword==='puella'),
    greekGen:greek.some(x=>x.surface==='λόγου')};
  });
  assert(lookupIndex.latinCount>=1&&lookupIndex.greekCount>=4);
  assert(lookupIndex.latinStable&&lookupIndex.greekStable,
   'La caché morfológica alteró las respuestas consecutivas');
  assert(lookupIndex.latinUnique&&lookupIndex.greekUnique,
   'La deduplicación morfológica introdujo entradas repetidas');
  assert(lookupIndex.latinNom&&lookupIndex.greekGen,
   'No se recuperan los ejemplos nominales de referencia');
  assert.deepEqual(errors,[],'No deben aparecer errores JavaScript en la interfaz');
  console.log('Glosario de oraciones: elecciones, persistencia, edición, tipos y agrupación: OK');
 }finally{
  await browser.close();await new Promise(resolve=>server.close(resolve));
 }
})().catch(error=>{console.error(error);process.exitCode=1});
