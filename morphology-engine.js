/* Adaptadores morfológicos. Los lectores y los datos se suministran por separado. */
(function(root){
'use strict';
function collatinusSchoolCitation(core,lemma){
 const plain=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').normalize('NFC');
 const head=plain(lemma.grq.split(',')[0]);
 const pos=lemma.pos||(/^v\.$/u.test(lemma.indMorph)?'v':'');
 const models=[];
 for(let model=lemma.modele;model;model=model.pere)models.push(model.gr);
 const forms=(id,hint='')=>{
  const values=new Map();
  const add=(form,rank)=>{
   const word=plain(form);
   if(word)values.set(word,Math.max(rank,values.get(word)||0));
  };
  for(const endings of core.irregs.values())for(const ending of endings)
   if(ending.lemme===lemma&&ending.morphos.includes(id))add(ending.grq,11);
  if(!lemma.irrExcl.has(id))for(const ending of lemma.modele.des.get(id)||[])
   for(const radical of lemma.radicaux.get(ending.numRad)||[])
    add(radical.grq+ending.grq,ending.rarete);
  const preferred=latinKey(plain(hint).trim().split(/\s|\//u)[0]);
  const explicit=[...values.keys()].filter(word=>latinKey(word)===preferred);
  if(explicit.length===1)return explicit[0];
  const highest=Math.max(0,...values.values());
  const standard=[...values].filter(([,rank])=>rank===highest);
  return standard.map(([word])=>word).join(' / ');
 };
 const hints=plain(lemma.indMorph).split(',').map(value=>value.trim());
 if(pos.includes('v')){
  const classes={amo:'1ª',do:'1ª',moneo:'2ª',lego:'3ª',capio:'mx.',audio:'4ª',
   imitor:'1ª',uereor:'2ª',sequor:'3ª',patior:'mx.',morior:'mx.',potior:'4ª',
   sum:'irr.',fero:'irr.',eo:'irr.',uolo:'irr.',nolo:'irr.',malo:'irr.',fio:'irr.',aio:'irr.',edo:'irr.'};
  const key=lemma.cle.replace(/\d+$/u,'');
  const defective=/^(?:coepio|odi|memini|commemini|rememini|praecoepi)$/u.test(key);
  const impersonal=!defective&&(/impers\.|défectif utilisé seulement à la 3ème/u.test(lemma.indMorph)||
   ['oporteo','paeniteo','piget','licet','libet','decet'].includes(key));
  const deponent=models.some(model=>['imitor','uereor','sequor','patior','morior','potior'].includes(model));
  const compoundPerfect=deponent||hints.some(value=>/\bsum$/u.test(value));
  const noSupine=impersonal||models.some(model=>['sum','uolo','aio'].includes(model));
  const conjugation=defective||key==='inquam'?'irr.':models.map(model=>classes[model]).find(Boolean);
  const present=defective?'':(impersonal?forms(123,head):forms(121,head))||head;
  const part=compoundPerfect?forms(deponent?375:303,head):'';
  const perfect=part?part.split(' / ').map(form=>form+' sum').join(' / '):
   compoundPerfect?'':forms(impersonal?141:139,hints[2]);
  const supine=compoundPerfect||noSupine?'':forms(265,hints[3]);
  const suffix=conjugation?' ('+conjugation+')':'';
  const lemmaHead=present||(defective?perfect:head)||head;
  const complete=!!(conjugation&&(present||defective)&&
    (perfect&&(supine||compoundPerfect||noSupine||defective)||models.includes('aio')||key==='inquam'));
  const parts=[present,perfect,supine].filter(Boolean).join(', ');
  const absent=(noSupine&&!compoundPerfect||defective&&!supine)&&parts?' –':'';
  return {entry:(parts||lemmaHead)+absent+suffix,lemma:lemmaHead,short:lemmaHead+suffix,
   shortComplete:!!(conjugation&&(present||defective)),category:'verb',complete};
 }
 if(pos.includes('n')){
  const singular=forms(1,head);
  const nominative=singular||forms(7,head)||head;
  const genitive=singular?forms(4,hints[0]):forms(10,hints[0]);
  const third=models.includes('miles')||models.includes('ciuis')||/is$/i.test(genitive);
  const gender=hints.slice(1).join(', ').match(/^[mfn]\.?(?:\s+(?:y|o)\s+[mfn]\.?)?/i)?.[0]
   ?.replace(/\b([mfn])\.?/gi,(_,value)=>value.toLowerCase()+'.');
  const abbreviated=/^(?:ae|i|us|ei|orum|arum)$/i.test(hints[0])&&
   genitive.split(' / ').every(value=>value.endsWith(hints[0]))?
   '–'+hints[0]:genitive;
  return {entry:[nominative,third?genitive:abbreviated].filter(Boolean).join(', ')+
    (third&&gender?' ('+gender+')':''),
   category:third?'third':'noun',complete:!!(genitive&&(!third||gender))};
 }
 if(/[ap]/.test(pos)){
  const masculine=forms(13,head),feminine=forms(25,hints[0]),neuter=forms(37,hints[1]||hints[0]);
  const oneEnding=pos.includes('a')&&models.includes('fortis')&&/^[a-z]+is$/i.test(hints[0])&&
   masculine===head&&feminine===head;
  const personal=pos.includes('p')&&models.some(model=>['ego','tu','nos','uos','se'].includes(model));
  if(personal)return {entry:head+' (pron.)',complete:true};
  const genders=[masculine||forms(19,head)||head,feminine||forms(31,hints[0]),
   oneEnding?head:neuter||forms(43,hints[1]||hints[0])];
  return {entry:genders.filter(Boolean).join(', ')+(pos.includes('p')?' (pron.)':''),
   category:'genders',complete:genders.every(Boolean)};
 }
 return {entry:plain(lemma.grq),complete:true};
}
function contextualLatin(core,words,index,results,plainClause){
 const plain=word=>word.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const est=plain(words[index])==='est';
 // El etiquetador puede dar la misma etiqueta a sum y edo. Para est
 // solo se preseleccionan construcciones escolares con indicios de caso.
 if(est&&results.length>1){
  if(!plainClause||index!==words.length-1||words.length<2||words.length>3)return null;
  const nominal=(word,pos,positive,allowed)=> {
   const analyses=[...(core.lemmatiseTout(word)||[])];
   return analyses.length>0&&analyses.every(([lemma,forms])=>lemma.pos===pos&&
    forms.some(form=>positive.test(core.morphosEn[form.morpho-1]||''))&&
    forms.every(form=>allowed.test(core.morphosEn[form.morpho-1]||'')));
  };
  const subject=word=>nominal(word,'n',/nominative singular/i,/(?:nominative|vocative|ablative) singular/i);
  const previous=words[index-1];
  const head=index===2&&subject(words[0])&&
   [...(core.lemmatiseTout(previous)||[])].some(([lemma,forms])=>lemma.pos.includes('a')&&
    forms.some(form=>/nominative singular/i.test(core.morphosEn[form.morpho-1]||'')))?'sum':
   (index===1||subject(words[0]))&&nominal(previous,'n',/accusative singular/i,/accusative singular/i)?'edo':'';
  return results.find(item=>head&&plain(item.lemme.split(',')[0].trim())===head)?.lid??null;
 }
 const reading=core.contexte(words,index);
 if(!reading?.lid)return null;
 const compatible=results.filter(item=>item.formes.some(form=>form.t?.split(',').includes(reading.tag)));
 return compatible.length===1&&compatible[0].lid===reading.lid?reading.lid:null;
}
const wordPatterns={
 Collatinus:/^\p{Script=Latin}[\p{Script=Latin}\p{M}]{0,63}$/u,
 Eulexis:/^\p{Script=Greek}[\p{Script=Greek}\p{M}]{0,63}[’']?$/u
};
function inputWords(name,value){
 const words=String(value||'').trim().normalize('NFC').split(/\s+/gu);
 return words.length<=4&&words.every(word=>wordPatterns[name]?.test(word))?words:[];
}
const latinKey=value=>value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
 .replace(/æ/g,'ae').replace(/œ/g,'oe').replace(/v/g,'u').replace(/j/g,'i');
const latinIntervening=new Set(['iam','non','etiam','quidem','modo','semper','nondum','tamen']);
const greekIntervening=new Set(['ἤδη','οὐ','οὐκ','οὐχ','μή','μέν','δέ','γε','γάρ','τε','ἄν']);
function allowsIntervening(name,word){
 if(name==='Collatinus')return latinIntervening.has(latinKey(word));
 const spelling=word.toLowerCase().normalize('NFD').replace(/\u0300/gu,'\u0301').normalize('NFC');
 return greekIntervening.has(spelling);
}

function createReader(name,read,engines=root){
 let ready,tags;
 const load=()=>ready??=(async()=>{
  if(name==='Eulexis'){
   const core=await new engines.GreekCore(read).init();
   // Conservar un conjunto de trabajo acotado en dispositivos móviles.
   for(const [method,cache,limit] of [['shard','fsh',16],['lshard','lsh',16]]){
    const original=core[method].bind(core);
    core[method]=key=>{
     const entries=core[cache],cached=entries.get(key);
     if(cached){entries.delete(key);entries.set(key,cached);return cached}
     const result=original(key);
     if(entries.size>limit)entries.delete(entries.keys().next().value);
     result.catch(()=>{if(entries.get(key)===result)entries.delete(key)});
     return result;
    };
   }
   return core;
  }
  const [models,lexicon,extra]=await Promise.all(
   ['modeles.txt','lexique.txt','extra.json'].map(file=>read('data/'+file))
  );
  const core=new engines.LatinCore();
  core.load(models,lexicon,JSON.parse(extra));
  return core;
 })().catch(error=>{ready=null;throw error});
 const cache=new Map(),citations=new WeakMap();
 function single(word){
  const cached=cache.get(word);
  if(cached)return cached;
  const task=(async()=>{
   const core=await load();
   const latin=name==='Collatinus';
   if(!latin)return (await core.analyse(word)).map(result=>({
    lid:result.lid,lemme:result.lemme,base:result.base,preverbes:result.preverbes,
    citation:result.lemme+result.indMorph,indMorph:result.formes[0]?.morpho||'',
    exact:result.exact,formes:result.formes,article:result.indMorph,
    verbal:result.formes.some(form=>/^(?:infinitivo|participio)| de (?:indicativo|subjuntivo|optativo|imperativo)\b/u.test(form.morpho))
   }));
   const analysis=core.lemmatiseTout(word)||new Map();
   const lemmas=new Map(Array.from(analysis.keys(),lemma=>[lemma.uid,lemma]));
   return core.analyse(word).filter(result=>!result.roman).map(result=>{
    const lemma=lemmas.get(result.lid),key=latinKey(lemma.cle).replace(/\d+$/u,'');
    const forms=result.formes.filter(form=>latinFormAllowed(key,form.m,core));
    if(!forms.length)return null;
    if(!citations.has(lemma))citations.set(lemma,collatinusSchoolCitation(core,lemma));
    const school=citations.get(lemma);
    const head=school.lemma||result.lemme.split(',')[0];
    return {lid:result.lid,lemme:head,base:head,citation:school.entry,cle:key,
     sourceFingerprint:JSON.stringify([lemma.cle,lemma.modeleNom,lemma.grq]),
     indMorph:forms[0]?.morpho||'',school,exact:true,verbal:school.category==='verb',
     formes:forms.map(form=>({...form,analysis:core.morphosEn[form.m-1]||''}))};
   }).filter(Boolean);
  })();
  if(cache.size>=384)cache.delete(cache.keys().next().value);
  cache.set(word,task);
  task.catch(()=>{if(cache.get(word)===task)cache.delete(word)});
  return task;
 }
 const eligible=readings=>readings.filter(item=>item.exact);
 async function compound(words){
  if(!words.slice(1,-1).every(word=>allowsIntervening(name,word)))return [];
  const edges=[words[0],words.at(-1)];
  const [left,right]=await Promise.all(edges.map(single));
  return [0,1].flatMap(index=>{
   const part=index===0?left:right,aux=index===0?right:left;
   return eligible(part).flatMap(reading=>{
    if(!reading.verbal)return [];
    const forms=reading.formes.filter(form=>form.exact!==false&&
     compoundForm(name,form,eligible(aux),edges[1-index],index));
    return forms.length?[{...reading,indMorph:forms[0].morpho,formes:forms,compound:true}]:[];
   });
  });
 }
 async function contextual(job){
   if(job.pair){
    const words=inputWords(name,job.pair.join(' '));
    const readings=words.length>=2?await compound(words):[];
    return {readings,winner:null};
   }
   const {words,index,plainClause}=job;
   if(!words?.[index]||!words.every(word=>wordPatterns[name].test(word)))return {readings:[],winner:null};
   const readings=await single(words[index]);
   let preferred=null;
   if(name==='Collatinus'&&readings.length>1){
    const core=await load();
    // El contexto afina una selección solo cuando una etiqueta es inequívoca.
    try{
     await (tags??=read('data/tags.txt').then(value=>core.loadTags(value)));
     preferred=contextualLatin(core,words,index,readings,plainClause);
    }catch{tags=null}
   }
   const exact=eligible(readings);
   const winner=preferred==null?(exact.length===1?exact[0]:null):exact.find(item=>item.lid===preferred);
   return {preferred,readings,winner};
 }
 async function query(request){
  if(typeof request==='string'){
   const words=inputWords(name,request);
   if(words.length>=2)return compound(words);
   return words.length?single(words[0]):[];
  }
  const answers=[];
  // Cada consulta griega puede abrir varios fragmentos. Serializar el
  // lote evita tener el corpus entero en curso de descompresión.
  for(const job of request)answers.push(await contextual(job));
  return answers;
 }
 return {query};
}
function latinFormAllowed(key,id,core){
 const grammar=core.morphosEn[id-1]||'';
 if(/^(?:coepio|odi|memini|commemini|rememini|praecoepi)$/u.test(key)){
  return /\bperfect\b|\bpluperfect\b|^supine|^future imperative/u.test(grammar);
 }
 return true;
}
function compoundForm(name,form,auxiliary,auxWord,partIndex){
 if(name==='Collatinus'){
  const part=form.analysis;
  if(!part)return false;
  const auxKey=latinKey(auxWord);
  if(auxKey==='iri'&&partIndex===0&&part==='supine in -um')return true;
  if(partIndex===1&&/^noli(?:te)?$/u.test(auxKey)&&/^present infinitive/u.test(part))
   return auxiliary.some(aux=>aux.cle==='nolo'&&aux.formes.some(variant=>/present imperative/u.test(variant.analysis)));
  if(!/^participle (?:perfect (?:passive|active)|future active)|^gerundive/u.test(part))return false;
  return auxiliary.some(aux=>aux.cle==='sum'&&aux.formes.some(variant=>{
   if(variant.analysis==='present infinitive active')return /\baccusative\b/u.test(part);
   const number=variant.analysis.match(/\b(?:singular|plural)\b/u)?.[0];
   return number&&/^(?!participle).*\b(?:indicative|subjunctive|imperative)\b/u.test(variant.analysis)&&
    part.includes('nominative '+number);
  }));
 }
 const part=form.morpho;
 if(!/^participio de perfecto (?:activo|medio-pasivo|medio|pasivo)\b/u.test(part))return false;
 return auxiliary.some(aux=>aux.base==='εἰμί'&&aux.formes.some(variant=>{
  if(!variant.exact)return false;
  if(/^infinitivo de presente/u.test(variant.morpho))return /\bacusativo\b/u.test(part);
  const number=variant.morpho.match(/\b(?:singular|plural|dual)\b/u)?.[0];
  return number&&/\b(?:indicativo|subjuntivo|optativo|imperativo)\b/u.test(variant.morpho)&&
   /\bnominativo\b/u.test(part)&&part.includes(number);
 }));
}
const api={createReader,inputWords,collatinusSchoolCitation};
if(typeof module!=='undefined')module.exports=api;
else root.ExaminaMorphologyEngine=api;
})(globalThis);
