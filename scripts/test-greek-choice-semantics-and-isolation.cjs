'use strict';
// Regresiones docentes completas: regeneración aislada, verbos, semántica y
// retroversión léxica, glosario único, ES/VA, web/autónoma.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const pageUrl=name=>pathToFileURL(path.resolve(name)).href;
async function configure(page,unit,lang){
 await page.evaluate(({unit,lang})=>{
  const select=(id,value)=>{const el=$(id);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}))};
  select('course','greek1');select('model','complete');select('lang',lang);
  const chosen=[...document.querySelectorAll('#unitChoices .unit-choice')].find(
   x=>units[Number(x.value)]==='UD'+unit);
  if(!chosen)throw Error('Unidad griega no disponible: '+unit);
  document.querySelectorAll('#unitChoices .unit-choice').forEach(x=>x.checked=x===chosen);
  chosen.dispatchEvent(new Event('change',{bubbles:true}));
  $('autoGloss').checked=true;
  generate();
 },{unit,lang});
}
const snapshot=page=>page.evaluate(()=>{
 const groups=Object.fromEntries([...document.querySelectorAll('.greek-choice-option')].map(x=>
  [x.dataset.greekOption,x.textContent]));
 const answers=Object.fromEntries([...document.querySelectorAll('#answerkey h3[data-greek-kind]')].map(h=>{
  const items=[];for(let n=h.nextElementSibling;n&&n.tagName!=='H3'&&!n.dataset.greekExtraAnswer;n=n.nextElementSibling)
   if(n.tagName==='P')items.push(n.textContent);
  return [h.dataset.greekKind,items];
 }));
 return {groups,answers,ids:JSON.parse(JSON.stringify(greekExamState.ids)),
  paragraphs:[...document.querySelectorAll('.greek-choice-option[data-greek-option="conjugation"] .exam-verbs th[data-corpus-id]')].map(x=>x.textContent),
  declTables:[...document.querySelectorAll('.greek-choice-option[data-greek-option="declension"] table.exam-nouns')].map(x=>x.textContent),
  forms:[...document.querySelectorAll('.greek-choice-option[data-greek-option="forms"] .exam-form')].map(x=>x.textContent),
  sentences:document.querySelector('.greek-choice-option[data-greek-option="sentences"]')?.textContent||'',
  glossary:document.querySelector('#examSentenceGlossary')?.textContent||'',
  header:document.querySelector('#paper .exam-header')?.textContent||''};
});
function unchangedExcept(before,after,kind){
 for(const [k,value] of Object.entries(before.groups))if(k!==kind)
  assert.equal(after.groups[k],value,'Regenerar '+kind+' modificó otra alternativa '+k);
 for(const [k,value] of Object.entries(before.answers))if(k!==kind)
  assert.deepEqual(after.answers[k],value,'Regenerar '+kind+' cambió respuestas de '+k);
 assert.equal(after.header,before.header,'Regenerar '+kind+' cambió la cabecera');
}
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const file of ['index.html','offline.html'])for(const lang of ['es','va']){
   const page=await browser.newPage({viewport:{width:1450,height:950}});
   const errors=[];page.on('pageerror',err=>errors.push(err.message));
   await page.goto(pageUrl(file));
   await configure(page,1,lang);
   let check=await page.evaluate(()=>({
    eimi:greekChoicePool('conjugation').some(x=>x.id==='v-ειμι'),
    ids:greekExamState.ids.conjugation,
    verb:document.querySelector('.greek-choice-option[data-greek-option="conjugation"]')?.textContent
   }));
   assert(check.eimi,'εἰμί no está disponible en UD1');
   assert(check.ids.includes('v-ειμι'),'εἰμί no se genera en UD1');
   await configure(page,5,lang);
   const pools=await page.evaluate(()=>({
    verbs:greekChoicePool('conjugation').length,
    count:greekExamState.ids.conjugation.length,
    badSquare:greekSemanticallyValidSyntagm({lemmas:['ἀγορά, –ας']},{lemma:'θνητός'}),
    badMan:greekSemanticallyValidSyntagm({lemmas:['ἄνθρωπος, –ου']},{lemma:'πολύς'}),
    valid:greekSemanticallyValidSyntagm({lemmas:['ἀγορά, –ας']},{lemma:'καλός'}),
    justWord:greekSemanticallyValidSyntagm({lemmas:['λόγος, –ου']},{lemma:'δίκαιος'}),
    unjustEducation:greekSemanticallyValidSyntagm({lemmas:['παιδεία, –ας']},{lemma:'ἄδικος'}),
    numberBad:ExaminaGreekNumber.candidates().filter(row=>row.adjective&&
     !greekSemanticallyValidSyntagm(greekVerifiedCorpus.find(x=>x.id===row.source),
      {lemma:row.adjective})).length,
    retro:ExaminaGreekRetroversion.candidates(),
    lex:document.querySelector('#examSentenceGlossary')?.textContent||''
   }));
   assert(pools.verbs>=6,'Banco verbal de UD5 insuficiente');
   assert(pools.count>=3,'La conjugación continúa limitada a dos verbos');
   assert(!pools.badSquare&&!pools.badMan&&pools.valid&&pools.justWord&&pools.unjustEducation,
    'La auditoría semántica no reconoce combinaciones naturales tras normalizar el sigma');
   assert.equal(pools.numberBad,0,'Cambio de número combina nombres y adjetivos absurdos');
   assert(pools.retro.length>0,'Retroversión sin sintagmas disponibles');
   assert(pools.retro.every(row=>row.adjective&&row.prompt.trim().includes(' ')),
    'Retroversión de UD5 sin adjetivo obligatorio');
   const beforeAdd=await page.evaluate(()=>greekExamState.ids.conjugation.length);
   const verbPicker=page.getByLabel(lang==='va'?'Verb del banc per a afegir':'Verbo del banco para añadir');
   const addVerb=page.locator('[data-editor-kind="verb"] button').filter({hasText:lang==='va'?/^Afegir verb$/:/^Añadir verbo$/});
   assert.equal(await verbPicker.inputValue(),'','Hay un verbo preseleccionado');
   assert(await addVerb.isDisabled(),'El botón de añadir se activa sin elegir un verbo');
   const firstVerb=verbPicker.locator('option').nth(1);
   assert(await firstVerb.evaluate(option=>option.textContent===
    headLex(greekChoicePool('conjugation').find(item=>item.id===option.value).lemmas[0])),
   'Antes de los tiempos nuevos el selector debe mostrar solo el lema');
   await verbPicker.evaluate((select,id)=>{
    select.value=id;select.dispatchEvent(new Event('change',{bubbles:true}));
   },await firstVerb.getAttribute('value'));
   assert(await addVerb.isEnabled(),'El botón de añadir sigue desactivado tras elegir un verbo');
   await addVerb.evaluate(button=>button.click());
   const added=await page.evaluate(()=>({
    after:greekExamState.ids.conjugation.length,
     rendered:document.querySelectorAll('.greek-choice-option[data-greek-option="conjugation"] .exam-verbs th[data-corpus-id]').length
   }));
   assert.equal(added.after,beforeAdd+1,'No permite añadir el quinto verbo');
   assert.equal(added.rendered,added.after,'No se muestran todos los verbos añadidos');
   // El primer verbo no puede alternar únicamente entre los dos lemas de
   // la unidad foco: explorar varias regeneraciones de entre todos los elegibles.
   const varied=await page.evaluate(()=>{
    const seen=new Set([greekExamState.ids.conjugation[0]]);
    const other=greekExamState.ids.conjugation.slice(1);
    for(let i=0;i<15;i++){
     regenerateExamWord('verb',0);
     seen.add(greekExamState.ids.conjugation[0]);
     if(JSON.stringify(greekExamState.ids.conjugation.slice(1))!==JSON.stringify(other))
      throw Error('Regenerar primer verbo modificó otros lemas');
    }
    return [...seen];
   });
   assert(varied.length>=4,'El primer verbo no explora suficiente variedad curricular: '+varied);
   for(const [kind,index] of [['decl',0],['verb',0],['forms',0],['verb',1],['decl',1]]){
    const before=await snapshot(page);
    await page.evaluate(({kind,index})=>regenerateExamWord(kind,index),{kind,index});
    const after=await snapshot(page);
    unchangedExcept(before,after,({decl:'declension',verb:'conjugation',forms:'forms'})[kind]);
    const field={decl:'declTables',verb:'paragraphs',forms:'forms'}[kind];
    for(let i=0;i<Math.min(before[field].length,after[field].length);i++)if(i!==index)
     assert.equal(after[field][i],before[field][i],kind+' cambió forma ajena '+i);
   }
   for(const kind of ['change-number','retroversion']){
    const before=await snapshot(page);
    await page.evaluate(kind=>{
     if(!ExaminaGreekChoiceGroups.replaceGenerated(kind,0))throw Error('No se regeneró '+kind);
    },kind);
    const after=await snapshot(page);
    unchangedExcept(before,after,kind);
   }
   const glossary=await page.evaluate(()=>({
    separate:!!document.querySelector('#greekNumberGlossary'),
    host:!!document.querySelector('#examSentenceGlossary'),
    added:[...document.querySelectorAll('#examSentenceGlossary [data-greek-number-entry]')].map(x=>x.textContent),
    duplicated:[...document.querySelectorAll('#examSentenceGlossary .gloss-item')]
     .map(x=>normLex(headLex(x.textContent))).filter((x,i,all)=>all.indexOf(x)!==i)
   }));
   assert(!glossary.separate&&glossary.host,'El cambio de número no usa un glosario central');
   assert(glossary.added.length>0,'Faltan enunciados nominales en el glosario central');
   assert.deepEqual(glossary.duplicated,[],'Duplicación de enunciados en glosario común');
   assert.deepEqual(errors,[],file+'/'+lang+' errores de JavaScript');
   await configure(page,4,lang);
   const variety=await page.evaluate(()=>{
    const api=ExaminaGreekRetroversion;
    const before=api.current().map(row=>row.head);
    const regenerated=api.regenerateAll();
    const after=api.current().map(row=>row.head);
    const one=api.regenerateOne(0);
    return {before,after,regenerated,one:one?.head,
     reviewed:api.candidates().some(row=>row.head==='σοφια')};
   });
   assert(variety.reviewed,'No se añadió vocabulario cotejado de la UD4');
   assert.equal(new Set(variety.before).size,4,'Se repite un sustantivo en el sorteo inicial');
   assert(variety.regenerated,'No se pudo regenerar la retroversión');
   assert.equal(new Set([...variety.before,...variety.after]).size,8,'Se repiten sustantivos entre dos sorteos consecutivos');
   assert(variety.one&&!variety.after.includes(variety.one),'La sustitución individual repite un sustantivo');
   await configure(page,10,lang);
   const early=await page.evaluate(()=>{
    greekAddChoice('conjugation','ev-βουλομαι');
    const table=document.querySelector('#paper th[data-corpus-id="ev-βουλομαι"]');
    return table?.textContent.trim();
   });
   assert.equal(early.normalize('NFC'),'βούλομαι','El presente y la voz del deponente se sobreentienden');
   await configure(page,14,lang);
   const annotations=await page.evaluate(()=>{
    for(const id of ['v-ειμι','ev-βουλομαι','ev-ηγεομαι-future','ev-λυω-imperfect',
     'ev-λυω-aorist','ev-ερχομαι','ev-λυω-pluperfect'])greekAddChoice('conjugation',id);
    const labels=root=>Object.fromEntries([...root.querySelectorAll('th[data-corpus-id] [data-greek-verb-indicator]')]
     .map(node=>[node.closest('th').dataset.corpusId,node.textContent]));
    const tables=[...$('paper').querySelectorAll('table.exam-verbs')];
    return {preview:labels($('paper')),pdf:labels(ExaminaPdfExport.prepareDocument()),
     word:tables.map(table=>wordExamTable(table)).join(''),
     voices:['medio','pasivo','medio (deponente)','activo'].map(verbVoice=>[
      greekVerbAnnotation({verbVoice},6),greekVerbAnnotation({verbVoice},14)
     ])};
   });
   for(const [id,label] of Object.entries({
    'v-ειμι':'pres.','ev-βουλομαι':'pres.','ev-ηγεομαι-future':'fut.',
    'ev-λυω-imperfect':'imperf.','ev-λυω-aorist':'aor. sigm.','ev-ερχομαι':'aor. tem.',
    'ev-λυω-pluperfect':lang==='va'?'plusq.':'plusc.'
   })){
    assert.equal(annotations.preview[id],'('+label+')',id);
    assert.equal(annotations.pdf[id],'('+label+')',id+' PDF');
    assert(annotations.word.includes('('+label+')'),id+' Word');
   }
   const media=lang==='va'?'mitjana':'media',passive=lang==='va'?'passiva':'pasiva';
   assert.deepEqual(annotations.voices,[[media,'pres., '+media],[passive,'pres., '+passive],
    ['', 'pres.'],['', 'pres.']]);
   assert(!/deponent/.test(annotations.word),'La pregunta de Word etiqueta a los deponentes');
   await page.evaluate(()=>{
    $('lang').value=$('lang').value==='va'?'es':'va';
    $('lang').dispatchEvent(new Event('change',{bubbles:true}));
   });
   assert.equal(await page.locator('#paper th[data-corpus-id="ev-λυω-pluperfect"] [data-greek-verb-indicator]').textContent(),
    lang==='va'?'(plusc.)':'(plusq.)','La abreviatura del verbo conservado debe cambiar con el idioma');
   console.log('GREEK_SEMANTIC_ISOLATION '+JSON.stringify({file,lang,verbPool:pools.verbs,verbCount:added.after,
    retro:pools.retro.length,numberGloss:glossary.added.length}));
   await page.close();
  }
  console.log('PASS: regeneración individual de todas las clases, εἰμί, más de 2 verbos, colocaciones semánticas, retroversión conocida y glosario único.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
