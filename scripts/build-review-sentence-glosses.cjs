'use strict';

const {readFileSync,writeFileSync}=require('node:fs');
const {join}=require('node:path');
const assert=require('node:assert/strict');

const data=join(__dirname,'..','data');
const asset=join(data,'review','sentence-glosses.json');
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const vocabulary=read(join(data,'lemmas','teacher-forms.json')).vocabulary;
const result={};

for(const course of ['latin4','latin1','greek1']){
 const {rows,glossary}=read(join(data,'review',course+'-lexical-audit.json'));
 const greek=course==='greek1';
 const lang=greek?'grc':'lat';
 const primary=({latin4:'lat4',latin1:'lat1',greek1:'gr1'})[course];
 const entries=glossary.map(({lemma,entry,glossEs,glossVa})=>{
  assert(glossEs&&glossVa,course+' '+lemma);
  const known=vocabulary[lang][lemma]||{};
  return [lemma,entry||known[primary]?.entry||known.lat1?.entry||known.lat4?.entry||lemma,glossEs,glossVa];
 });
 const index=new Map(glossary.map(({lemma},i)=>[lemma,i]));
 const bySentence={};
 for(const {id,items} of rows){
  const words=new Map();
  for(const item of items){
   const [form,lemma]=item;
   const status=item[greek?4:3];
   const citation=status==='gloss'?index.get(lemma):null;
   if(status==='gloss')assert(Number.isInteger(citation),id+' '+lemma);
   const spelling=greek?form.normalize('NFC'):form.replace(/v/g,'u');
   // Si la misma grafía tiene lecturas distintas en una frase, no elegir
   // una por defecto. El selector contextual del lematizador sigue activo.
   words.set(spelling,words.has(spelling)&&words.get(spelling)!==citation?null:citation);
  }
  const glosses=Object.fromEntries([...words].filter(([,i])=>i!==null));
  if(Object.keys(glosses).length)bySentence[id]=glosses;
 }
 result[course]={entries,bySentence};
}
const content=JSON.stringify(result)+'\n';
if(process.argv.includes('--check'))
 assert.equal(readFileSync(asset,'utf8'),content,'Reconstruir las glosas de repaso con scripts/build-review-sentence-glosses.cjs');
else writeFileSync(asset,content);
