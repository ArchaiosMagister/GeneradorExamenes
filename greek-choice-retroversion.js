/* Retroversión · Griego I. Patrones castellanos y valencianos auditables;
 * únicamente formas nominales atestiguadas en el corpus, concordancia
 * verificada y preposiciones introducidas desde UD4. */
(function(){
 'use strict';
 const nouns={
  'ανθρωποσ':{es:['el hombre','los hombres'],va:['l’home','els homes'],gender:'m',single:'hombre'},
  'λογοσ':{es:['la palabra','las palabras'],va:['la paraula','les paraules'],gender:'f',single:'palabra'},
  'δωρον':{es:['el regalo','los regalos'],va:['el regal','els regals'],gender:'m',single:'regalo'},
  'εργον':{es:['el trabajo','los trabajos'],va:['el treball','els treballs'],gender:'m',single:'trabajo'},
  'αγορα':{es:['la plaza','las plazas'],va:['la plaça','les places'],gender:'f',single:'plaza'},
  'χωρα':{es:['la región','las regiones'],va:['la regió','les regions'],gender:'f',single:'region'},
  'θαλαττα':{es:['el mar','los mares'],va:['la mar','les mars'],gender:'m',gender_va:'f',single:'mar'},
  'νεανιασ':{es:['el joven','los jóvenes'],va:['el jove','els jóvens'],gender:'m',single:'joven'},
  'παιδεια':{es:['la educación','las educaciones'],va:['l’educació','les educacions'],gender:'f',single:'educacion'},
  'αδελφοσ':{es:['el hermano','los hermanos'],va:['el germà','els germans'],gender:'m',single:'hermano'},
  'αρχων':{es:['el gobernante','los gobernantes'],va:['el governant','els governants'],gender:'m',single:'gobernante'},
  'γυνη':{es:['la mujer','las mujeres'],va:['la dona','les dones'],gender:'f',single:'mujer'}
 };
 // Formas cotejadas individualmente. Una casilla sin atestiguar no se sortea.
 const reviewedNouns={
  σοφια:{es:['la sabiduría'],va:['la saviesa'],gender:'f',modifiers:['μεγασ'],greatFirst:true},
  ξυλον:{es:['la madera'],va:['la fusta'],gender:'f',modifiers:['αγαθοσ','κακοσ']},
  πενια:{es:['la pobreza'],va:['la pobresa'],gender:'f',modifiers:['μεγασ'],greatFirst:true},
  πολεμοσ:{es:['la guerra','las guerras'],va:['la guerra','les guerres'],gender:'f',modifiers:['δικαιοσ','αδικος','μεγασ'],greatFirst:true},
  ηλιοσ:{es:['el sol'],va:['el sol'],gender:'m',modifiers:['καλοσ','μεγασ']},
  στρατευμα:{es:['el ejército','los ejércitos'],va:['l’exèrcit','els exèrcits'],gender:'m',modifiers:['μεγασ']},
  φυσισ:{es:['la naturaleza'],va:['la naturalesa'],gender:'f',modifiers:['καλοσ']},
  μαχη:{es:['la batalla'],va:['la batalla'],gender:'f',modifiers:['μεγασ'],greatFirst:true,locative:true},
  νυξ:{es:['la noche'],va:['la nit'],gender:'f',modifiers:['καλοσ'],locative:true},
  στρατηγοσ:{es:['el estratego'],va:['l’estrateg'],gender:'m',modifiers:['δικαιοσ','ενδοξοσ','φρονιμοσ'],companion:true},
  ιατροσ:{es:['el médico'],va:['el metge'],gender:'m',modifiers:['αγαθοσ','κακοσ','φρονιμοσ'],companion:true},
  ηγεμων:{es:['el soberano'],va:['el sobirà'],gender:'m',modifiers:['δικαιοσ','αδικος','φρονιμοσ'],companion:true},
  ρητωρ:{es:['el orador'],va:['l’orador'],gender:'m',modifiers:['ενδοξοσ','φρονιμοσ'],companion:true}
 };
 const adjectives={
  'αγαθοσ':{es:['bueno','buena','buenos','buenas'],va:['bo','bona','bons','bones']},
  'καλοσ':{es:['hermoso','hermosa','hermosos','hermosas'],va:['bonic','bonica','bonics','boniques']},
  'κακοσ':{es:['malo','mala','malos','malas'],va:['roín','roïna','roïns','roïnes']},
  'δικαιοσ':{es:['justo','justa','justos','justas'],va:['just','justa','justos','justes']},
  'μικροσ':{es:['pequeño','pequeña','pequeños','pequeñas'],va:['menut','menuda','menuts','menudes']}
 };
// Solo entradas estudiadas del vocabulario, no lemas disponibles
// exclusivamente en el banco de etimología o en paradigmas externos.
const additionalAdjectives={
 'μεγασ':{es:['grande','grande','grandes','grandes'],va:['gran','gran','grans','grans']},
 'αδικος':{es:['injusto','injusta','injustos','injustas'],va:['injust','injusta','injustos','injustes']},
 'βαρβαροσ':{es:['bárbaro','bárbara','bárbaros','bárbaras'],va:['bàrbar','bàrbara','bàrbars','bàrbares']},
 'ενδοξοσ':{es:['famoso','famosa','famosos','famosas'],va:['famós','famosa','famosos','famoses']},
 'πονηροσ':{es:['malvado','malvada','malvados','malvadas'],va:['malvat','malvada','malvats','malvades']},
 'αθανατοσ':{es:['inmortal','inmortal','inmortales','inmortales'],va:['immortal','immortal','immortals','immortals']},
 'φρονιμοσ':{es:['prudente','prudente','prudentes','prudentes'],va:['prudent','prudent','prudents','prudents']},
 'θνητοσ':{es:['mortal','mortal','mortales','mortales'],va:['mortal','mortal','mortals','mortals']}
};
Object.assign(adjectives,additionalAdjectives);
 let selected=[],signature='';
 const quantities={complete:4};
 const count=()=>quantities[$('model').value]??4;
 const lang=()=>$('lang').value==='va'?'va':'es';
 const prepositions=[
  {id:'en',unit:4,caseIndex:4,gr:'ἐν',es:'en ',va:'en '},
  {id:'eis',unit:4,caseIndex:2,gr:'εἰς',es:'hacia ',va:'cap a '},
  {id:'syn',unit:4,caseIndex:4,gr:'σὺν',es:'con ',va:'amb '}
 ];
 // Resolver los lemas originales del sorteo, sin analizar la respuesta flexionada.
 function glossary(bank){
  const items=current(),rows=new Map();
  if(!items.length)return rows;
  const keys=new Set();
  for(const item of items){
   keys.add(item.head);
   if(item.adjective)keys.add(greekBankKey(item.adjective));
   const prep=prepositions.find(x=>x.id===item.preposition);
   if(prep)keys.add(greekBankKey(prep.gr));
  }
  for(const row of [...bank,...greekMaterials.required]){
   if(!keys.delete(greekBankKey(row.entry.split('+')[0])))continue;
   const entry=lang()==='va'?row.entry.replace('+ dativo','+ datiu').replace('+ acusativo','+ acusatiu'):row.entry;
   rows.set(greekLexKey(entry),{...row,entry});
  }
  const article={entry:'ὁ, ἡ, τό',meaning:'el, la',meaning_va:'el, la'};
  rows.set(greekLexKey(article.entry),article);
  return rows;
 }
 const candidates=()=>{
  const limit=greekLimit(),language=lang();
  if(limit<3)return [];
  const studyUnits=new Map();
  for(const row of [...greekMaterials.required,...vocab.filter(x=>courseOf(x)==='greek1')]){
   const head=greekBankKey(row.entry),unit=greekRequiredStart(String(row.unit||''));
   if(unit<=limit&&unit<(studyUnits.get(head)??Infinity))studyUnits.set(head,unit);
  }
  const paradigms=greekVerifiedCorpus.filter(x=>x.kind==='declension'&&x.verified&&
   greekMorphologyEligible(x,limit)&&x.table?.rows?.length>=5&&
   greekSyntagmNounGenders[x.id.slice(2)]&&!(x.lemmas||[]).some(isProperNounLemma));
  const available=limit>=5?greekAvailableSyntagmAdjectives(limit)
   .filter(adj=>studyUnits.has(greekBankKey(adj.lemma))&&adjectives[greekBankKey(adj.lemma)]):[];
  const rows=[];
  function addPhrases(source,head,info,gender,minUnit,forms,compatible){
   // Desde UD5 todas las retroversiones contienen artículo + adjetivo + nombre.
   const modifiers=limit>=5?available.filter(compatible).map(adj=>({
    adj,forms:greekCompleteAdjectiveForms(adj,gender),word:adjectives[greekBankKey(adj.lemma)]
   })).filter(x=>x.forms):[null];
   const locative=info.locative||['αγορα','χωρα','θαλαττα'].includes(head);
   const companion=info.companion||['ανθρωποσ','νεανιασ','αδελφοσ','αρχων','γυνη'].includes(head);
   for(const modifier of modifiers)for(const number of [0,1]){
    const base=info[language][number];
    if(!base||(head==='παιδεια'&&number===1))continue;
    const index=number*2+((language==='va'?(info.gender_va||info.gender):info.gender)==='f'?1:0);
    const adjective=modifier?.adj.lemma;
    const translation=modifier?.word[language][index];
    let prompt=modifier?base+' '+translation:base;
    if(info.greatFirst&&adjective==='μέγας'){
     prompt=base.replace(' ',' '+(number?translation:'gran')+' ');
    }
    const ending=(adjective||'plain')+':'+number;
    const unit=Math.max(minUnit,modifier?5:3);
    const phrase=k=>{
     const noun=forms[k]?.[number];
     if(!noun)return '';
     const article=greekArticles[gender][number][k];
     return modifier?article+' '+greekAccentBeforeNoun(modifier.forms[number][k])+' '+noun:article+' '+noun;
    };
    const nominative=phrase(0);
    if(nominative)rows.push({id:source+':nom:'+ending,prompt,answer:nominative,minUnit:unit,
     source,head,adjective,type:modifier?'adjective':'nominal'});
    for(const prep of prepositions){
     if(limit<prep.unit||(prep.id==='syn'?!companion:!locative))continue;
     const inflected=phrase(prep.caseIndex);
     if(!inflected)continue;
     rows.push({id:source+':prep:'+prep.id+':'+ending,prompt:prep[language]+prompt,
      answer:prep.gr+' '+inflected,minUnit:Math.max(prep.unit,unit),
      source,head,adjective,type:'preposition',preposition:prep.id});
    }
   }
  }
  for(const item of paradigms){
   const head=greekBankKey(item.lemmas[0]),info=nouns[head];
   if(!info||(limit>=5&&!studyUnits.has(head)))continue;
   addPhrases(item.id,head,info,greekSyntagmNounGenders[item.id.slice(2)],item.minUnit,
    item.table.rows.map(row=>row.slice(1)),adj=>greekSemanticallyValidSyntagm(item,adj));
  }
  for(const [head,,unit,category,gender,,,verified] of greekExamReviewedNominalRows){
   const info=reviewedNouns[head];
   if(category!=='nouns'||!info||unit>limit||!studyUnits.has(head))continue;
   const forms=[[],[],[],[],[]];
   const cases={NOM:0,ACC:2,DAT:4};
   for(const [form,readings] of verified)for(const reading of readings.split('|')){
    const [nounCase,number]=reading.split(';'),index=cases[nounCase];
    if(index!==undefined)forms[index][number==='PL'?1:0]=form;
   }
   addPhrases('reviewed-'+head,head,info,gender,Math.max(unit,studyUnits.get(head)),forms,
    adj=>info.modifiers.includes(greekBankKey(adj.lemma)));
  }
  return [...new Map(rows.map(item=>[item.id,item])).values()];
 };
 const promptKey=row=>row.prompt.normalize('NFC').replace(/\s+/gu,' ').trim();
 const distinctive=(pool,quantity,previousHeads=new Set())=>{
  const byHead=new Map(),taken=[],prompts=new Set();
  for(const row of pool){
   if(!byHead.has(row.head))byHead.set(row.head,[]);
   byHead.get(row.head).push(row);
  }
  // Un turno por lema antes de repetir. La cantidad de variantes no le da más peso.
  const heads=sample([...byHead.keys()],byHead.size)
   .sort((a,b)=>Number(previousHeads.has(a))-Number(previousHeads.has(b)));
  let groups=heads.map(head=>sample(byHead.get(head),byHead.get(head).length));
  while(groups.length&&taken.length<quantity){
   for(const group of groups){
    while(group.length&&prompts.has(promptKey(group.at(-1))))group.pop();
    if(!group.length)continue;
    const row=group.pop();
    prompts.add(promptKey(row));taken.push(row);
    if(taken.length===quantity)return taken;
   }
   groups=groups.filter(group=>group.length);
  }
  return taken;
 };
 const signatureOf=()=>JSON.stringify([greekMarkedUnits(),$('model').value,count()]);
 function current(){
  const sign=signatureOf(),pool=candidates();
  if(sign!==signature){selected=distinctive(pool,count()).map(x=>x.id);signature=sign}
  return selected.map(id=>pool.find(x=>x.id===id)).filter(Boolean);
 }
 function setCount(value){
  const n=Math.max(1,Math.min(20,Math.round(Number(value)||4)));
  if(n!==count()){quantities[$('model').value]=n;signature=''}
 }
 function regenerateOne(index){
  const rows=current(),prior=rows[index];
  if(!prior)return false;
  const prompts=new Set(rows.map(promptKey)),uses=new Map();
  for(const [j,row] of rows.entries()){
   if(j!==index)uses.set(row.head,(uses.get(row.head)||0)+1);
  }
  const pool=candidates().filter(x=>!prompts.has(promptKey(x)));
  if(!pool.length)return false;
  const usesOf=x=>uses.get(x.head)||0;
  const fewest=Math.min(...pool.map(usesOf));
  const leastUsed=pool.filter(x=>usesOf(x)===fewest);
  const differentHead=leastUsed.filter(x=>x.head!==prior.head);
  const balanced=differentHead.length?differentHead:leastUsed;
  const sameType=balanced.filter(x=>x.type===prior.type);
  const [next]=distinctive(sameType.length?sameType:balanced,1);
  if(!next)return false;selected[index]=next.id;return next;
 }
 function regenerateAll(){
  const previous=current(),prompts=new Set(previous.map(promptKey));
  const pool=candidates().filter(x=>!prompts.has(promptKey(x)));
  const fresh=distinctive(pool,count(),new Set(previous.map(x=>x.head)));
  if(fresh.length<count())return false;
  selected=fresh.map(x=>x.id);signature=signatureOf();return true;
 }
 function state(){
  const items=current();
  return {quantity:count(),signature,ids:selected.slice(),items};
 }
 function restore(data){
  if(!data||!Array.isArray(data.ids)||data.ids.length>20)return;
  setCount(data.quantity);
  const pool=new Set(candidates().map(x=>x.id));
  if(data.ids.every(id=>typeof id==='string'&&pool.has(id))){
   selected=[...new Set(data.ids)];signature=signatureOf();
  }
 }
 window.ExaminaGreekRetroversion={current,candidates,glossary,setCount,regenerateOne,regenerateAll,state,restore};
})();
