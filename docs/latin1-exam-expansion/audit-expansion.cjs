'use strict';
// Auditoría de la ampliación provisional; no activa entradas ni modifica la PWA.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const norm=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/æ/g,'ae').replace(/œ/g,'oe');
function audit({original,review,other,drafts,overlaps,selectApprovedSentences}){
 assert.equal(original.length,250);
 assert.equal(review.length,400);
 assert.equal(drafts.length,500);
 assert.equal(new Set([...original,...drafts].map(r=>r.id)).size,750);
 const lexical={},units=[];
 for(let u=1;u<=10;u++){
  const group=drafts.filter(r=>r.unit===u);
  assert.equal(group.length,50);
  for(const [d,n] of Object.entries({B:13,M:23,A:14}))assert.equal(group.filter(r=>r.difficulty===d).length,n);
  group.forEach((r,i)=>{
   assert.equal(r.id,'latin1-'+u+'.'+String(i+26).padStart(2,'0'));
   assert.equal(r.scope,'exam');assert.equal(r.approved,false);assert.equal(r.course,'latin1');
   assert(r.tags.length&&r.tags.every(t=>typeof t==='string'&&t.trim()));
   assert(!/ae|\b(?:proel|amoen)|pœt/i.test(r.text),r.id);
   assert.deepEqual(r.lexicalReview.map(x=>x.form),norm(r.text).match(/[a-z]+/g)||[],r.id);
   for(const x of r.lexicalReview){
    assert(x.lemma&&['required','support-gloss','grammar-support','grammatical'].includes(x.status),r.id);
    if(x.status==='support-gloss')assert(x.glossEs&&x.glossEs.trim(),r.id);
    if(x.status==='required')assert(Number(x.requiredFrom?.match(/\d+\s*$/)?.[0]||Infinity)<=u,r.id);
    lexical[x.status]=(lexical[x.status]||0)+1;
   }
  });
  units.push({unit:u,added:group.length,ligatures:group.filter(r=>/[æœ]/i.test(r.text)).length});
 }
 const collisions=overlaps(drafts,[...original,...review,...other]);assert.equal(collisions.length,0,JSON.stringify(collisions.slice(0,5)));
 // La aprobación true solo se emplea en copias en memoria para probar el selector.
 const bank=[...original,...drafts.map(({lexicalReview,...row})=>({...row,approved:true}))].sort((a,b)=>a.unit-b.unit||a.id.localeCompare(b.id));
 const byText=new Map(bank.map(r=>[r.text,r]));
 let seed=20261206;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 for(const unit of units){
  let history=[],lines=Array(5).fill(''),seen=new Set(),ligatureExams=0,newOccurrences=0;
  for(let n=0;n<20;n++){
   const r=selectApprovedSentences({bank,course:'latin1',units:[unit.unit],difficulty:'balanced',lines,indices:[0,1,2,3,4],history,random});
   assert(!r.shortage.length&&!r.missing.length&&!r.missingTopics.length&&!r.unbalanced,'Cobertura UD'+unit.unit+' ensayo '+n);
   lines=r.lines;history=r.history;
   assert.equal(new Set(lines).size,5);
   assert(lines.every(s=>byText.has(s)&&byText.get(s).unit<=unit.unit));
   assert(lines.some(s=>byText.get(s).unit===unit.unit));
   for(const s of lines){seen.add(s);if(byText.get(s).scope==='exam')newOccurrences++}
   if(lines.some(s=>/[æœ]/i.test(s)))ligatureExams++;
  }
  Object.assign(unit,{generations:20,distinct:seen.size,ligatureExams,newOccurrences});
 }
 return {original:original.length,new:drafts.length,totalTest:bank.length,reviewPreserved:review.length,lexical,collisions:0,units};
}
module.exports={audit};
if(require.main===module)(async()=>{
 const {patch}=await import('./apply-rotation.mjs');
 const {overlaps}=require('../../scripts/test-review-sentence-drafts.cjs');
 const html=patch(fs.readFileSync(path.join(root,'index.html'),'utf8'));
 const code=html.slice(html.indexOf('const sentenceKey='),html.indexOf('function sentenceSelection(){'));
 const {selectApprovedSentences}=new Function(code+';return {selectApprovedSentences};')();
 const report=audit({
  original:read('data/latin1-sentences.json'),
  review:read('data/review/latin1-sentences-draft.json'),
  other:[...read('data/latin4-sentences.json'),...read('data/review/latin4-sentences-draft.json')],
  drafts:Array.from({length:10},(_,i)=>read('docs/latin1-exam-expansion/ud'+(i+1)+'-draft.json').rows).flat(),
  overlaps,selectApprovedSentences
 });
 console.log(JSON.stringify(report,null,2));
})().catch(err=>{console.error(err);process.exitCode=1});
