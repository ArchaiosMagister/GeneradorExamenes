'use strict';
// Extracto de Collatinus en Examinator. Uso: node scripts/import-latin-gloss-quantities.cjs <vendor/examinator>
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const reference=process.argv[2];
if(!reference)throw Error('Indica la carpeta vendor/examinator de Scrinium.');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.resolve(root,file),'utf8');
const data=JSON.parse(read('data/lemmas/teacher-forms.json'));
const context=vm.createContext({document:{readyState:'loading',addEventListener(){}}});
context.window=context;
for(const file of ['offline-lemmas.js','vocabulary-generator.js','latin-gloss-quantities.js'])
 vm.runInContext(read(file),context);
const {key,words,wordKey}=context.ExaminaLatinGlossQuantity;
const {classifyVocabularyEntry}=context.ExaminaVocabulary;

const originalData=read(path.resolve(reference,'js/datos.js'));
const originalMotor=read(path.resolve(reference,'js/motor.js'));
const initialization="window.EXREADY.then(() => req('main.js')('./engine/engine.js'));";
assert(originalMotor.includes(initialization),'No se encontró el motor de Examinator.');
// Se leen las cadenas originales del paquete sin iniciar su aplicación.
const files=Object.fromEntries([...originalData.matchAll(/^EXDATA\["(\/app\/data\/latin\/[^"]+)"\]=(.*);$/gm)]
 .map(([,file,content])=>[file,JSON.parse(content)]));
context.EXMODULES={path,fs:{readFileSync(file){
 assert(Object.hasOwn(files,file),'No se encontró el recurso de Collatinus '+file);
 return files[file];
}}};
vm.runInContext(originalMotor.replace(initialization,"window.latinEngine=req('main.js')('./engine/lat.js');"),context);
const engine=context.latinEngine;
const lemmaRows=engine.lat('/app/data').lemmes.values();
const byHead=new Map();
for(const lemma of lemmaRows){
 const head=wordKey(engine.headOf(lemma)).replace(/\d+$/u,'');
 if(!byHead.has(head))byHead.set(head,[]);
 byHead.get(head).push(lemma);
}

function sourceCategory(lemma){
 const pos=lemma.pos||'',note=lemma.indMorph||'';
 if(pos.startsWith('p'))return 'pronouns';
 if(pos.includes('v')&&!pos.includes('n'))return 'verbs';
 if(pos.startsWith('a')&&pos!=='ap')return 'adjectives';
 if(pos.includes('n'))return 'nouns';
 if(pos==='r'||/^prep/u.test(note))return 'prepositions';
 if(pos==='c'||/^conj/u.test(note))return 'conjunctions';
 if(pos==='d'||/^adv/u.test(note))return 'adverbs';
 if(pos==='i'||/^interj/u.test(note))return 'interjections';
 return 'other';
}
const citationForms=new Map();
function forms(lemma){
 if(!citationForms.has(lemma)){
  const kind=sourceCategory(lemma);
  const roles=kind==='verbs'?[121,122,139,187,265]:
   kind==='adjectives'||kind==='pronouns'?[13,16,19,25,31,37,43]:[1,4,7,10];
  const normalize=parts=>parts.map(word=>word.toLowerCase().normalize('NFD').replace(/\p{L}\p{M}*/gu,letter=>
   letter.includes('\u0304')&&letter.includes('\u0306')?letter.replace(/[\u0304\u0306]/gu,''):letter).normalize('NFC'));
  citationForms.set(lemma,{
   citation:normalize(words(engine.enunciado(lemma,'todas'))),
   flexions:normalize(roles.flatMap(id=>Array.from(engine.formsOf(lemma,id)).flatMap(words)))
  });
 }
 return citationForms.get(lemma);
}
function matchCitation(entry,category){
 const parts=words(entry),head=parts.length?wordKey(parts[0]):'';
 if(!head)return [];
 const homonyms=byHead.get(head)||[];
 const typed=homonyms.filter(lemma=>sourceCategory(lemma)===category);
 const eligible=typed.length?typed:homonyms.filter(lemma=>category==='other'||sourceCategory(lemma)==='other');
 const candidates=eligible.map(lemma=>{
  const {citation,flexions}=forms(lemma);
  const matching=parts.map((part,index)=>{
   const wanted=wordKey(part);
   // Una forma repetida puede representar dos casos con cantidades distintas.
   if(parts.slice(0,index).some(previous=>wordKey(previous)===wanted))return null;
   const matchingCitation=citation.filter(word=>wordKey(word)===wanted);
   const exact=new Set((matchingCitation.length?matchingCitation:flexions.filter(word=>wordKey(word)===wanted))
    .map(word=>word.replace(/^[–—−-]\s*/u,'')));
   return exact.size===1?[...exact][0]:null;
  });
  return {matching,count:matching.slice(1).filter(Boolean).length};
 });
 const mostMatches=Math.max(0,...candidates.map(candidate=>candidate.count));
 const best=candidates.filter(candidate=>candidate.count===mostMatches);
 return parts.map((_,i)=>{
  const readings=new Set(best.map(candidate=>candidate.matching[i]));
  return readings.size===1?[...readings][0]:null;
 });
}

const targets=new Map();
function add(entry,course){
 if(typeof entry!=='string'||!entry.trim())return;
 const category=classifyVocabularyEntry(entry,course),id=key(entry,category);
 if(!targets.has(id))targets.set(id,{entry,category});
}
for(const record of Object.values(data.vocabulary.lat))
 for(const [course,row] of Object.entries(record))add(row.entry,course);
const review=JSON.parse(read('data/review/sentence-glosses.json'));
for(const [course,bank] of [['lat1',review.latin1],['lat4',review.latin4]])
 for(const [,entry] of bank.entries)add(entry,course);
for(const [course,file] of [['lat1','latin1'],['lat4','latin4']])
 for(const row of JSON.parse(read('data/'+file+'-sentences.json')))
  for(const [, ,entry] of row.glossary||[])add(entry,course);
const app=read('index.html');
for(const [,block] of app.matchAll(/^(?:let vocab=|vocab\.push\(\.\.\.)(\[[^\n]*\])\)?;$/gm)){
 for(const item of JSON.parse(block)){
  if(item.course==='greek1')continue;
  add(item.entry,item.course==='latin4'?'lat4':'lat1');
 }
}
const entries=Object.fromEntries([...targets.keys()].sort().flatMap(id=>{
 const {entry,category}=targets.get(id),matched=matchCitation(entry,category);
 return matched.some(word=>/[\u0304\u0306]/u.test((word||'').normalize('NFD')))?[[id,matched]]:[];
}));
const sourceHash=createHash('sha256').update(originalData).update(originalMotor).digest('hex');
const header='/* Cantidades de Collatinus (Y. Ouvrard, Ph. Verkerk), vía Examinator, GPL-3.0.\n'+
 ' * Extracto de citas del glosario. Fuente SHA-256 (datos.js y motor.js): '+sourceHash+'\n'+
 ' * Generado con scripts/import-latin-gloss-quantities.cjs. */\n';
fs.writeFileSync(path.join(root,'data/lemmas/latin-gloss-quantity-data.js'),
 header+'window.ExaminaLatinGlossQuantityData='+JSON.stringify(entries)+';\n');
console.log(Object.keys(entries).length+' citas con cantidades documentadas de '+targets.size+'.');
