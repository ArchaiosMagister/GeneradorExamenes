'use strict';
// Auditoría editorial del nuevo corpus y regresión de su selector y glosario.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),path=require('node:path');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const audit=json('docs/latin1-exam-expansion/final-audit.json');
const latin1=json('data/latin1-sentences.json'),latin4=json('data/latin4-sentences.json'),review=json('data/review/latin1-sentences-draft.json');
const original=latin1.filter(r=>Number(r.id.split('.')[1])<=25),fresh=latin1.filter(r=>Number(r.id.split('.')[1])>25);
const originalBytes=Buffer.from(JSON.stringify(original,null,2)+'\n');
assert.equal(crypto.createHash('sha1').update('blob '+originalBytes.length+'\0').update(originalBytes).digest('hex'),audit.baseBlob,'Se modificaron las 250 oraciones originales');
assert.equal(original.length,250);assert.equal(fresh.length,500);assert.equal(review.length,400);
const {overlaps}=require('./test-review-sentence-drafts.cjs');
const collisions=overlaps(fresh,[...original,...latin4,...review,...json('data/review/latin4-sentences-draft.json')]);
assert.equal(collisions.length,0,JSON.stringify(collisions.slice(0,5)));
const normalize=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/æ/g,'ae').replace(/œ/g,'oe');
const key=s=>normalize(s).replace(/v/g,'u');
const tokens=s=>normalize(s).match(/[a-z]+/g)||[];
const reports=new Map(audit.rows.map(r=>[r.id,r]));
let support=0,fallback=0,ligatures=0;
for(const row of fresh){
 assert(row.approved&&row.scope==='exam'&&row.tags.length);
 assert(!/ae|\b(?:proel|amoen)|pœt/i.test(row.text),row.id);
 if(/[æœ]/iu.test(row.text))ligatures++;
 const r=reports.get(row.id);assert(r,row.id);
 assert.deepEqual(r.lexicalReview.map(x=>x.form),tokens(row.text),row.id);
 const expected=new Map();
 for(const x of r.lexicalReview){
  assert(x.lemma,row.id);
  if(x.status==='required')assert(Number(x.requiredFrom.match(/\d+\s*$/)[0])<=row.unit,row.id);
  if(x.status==='support-gloss'||x.contextualFallback===true){
   if(x.status==='support-gloss'){assert(!x.contextualFallback);support++;}
   else{assert(['required','grammar-support'].includes(x.status),row.id);fallback++;}
   assert(x.entry&&x.glossEs&&x.glossVa,row.id);
   expected.set(key(x.form),[x.lemma,x.entry,x.glossEs,x.glossVa]);
  }
 }
 assert.deepEqual(row.glossary||[],[...expected].map(([form,entry])=>[form,...entry]),row.id+' glosas');
}
assert.equal(support,audit.checks.lexical['support-gloss']);assert.equal(fallback,15);assert.equal(fallback,audit.checks.contextualFallback);assert.equal(ligatures,136);
const html=read('index.html');
const code=html.slice(html.indexOf('const sentenceKey='),html.indexOf('function sentenceSelection(){'));
const {selectApprovedSentences}=vm.runInNewContext(code+'\n({selectApprovedSentences})');
let seed=20261206,random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const statistics=[];
for(let unit=1;unit<=10;unit++){
 let history=[],lines=Array(5).fill(''),seen=new Set(),withLigatures=0;
 for(let pass=0;pass<20;pass++){
  const result=selectApprovedSentences({bank:latin1,course:'latin1',scope:'exam',units:[unit],difficulty:'balanced',lines,indices:[0,1,2,3,4],random,history});
  assert(!result.shortage.length&&!result.missing.length&&!result.missingTopics.length&&!result.unbalanced,'UD'+unit+' intento '+pass);
  lines=Array.from(result.lines);history=Array.from(result.history);assert.equal(new Set(lines).size,5);
  assert(lines.every(s=>latin1.some(r=>r.text===s&&r.unit<=unit)));
  assert(lines.some(s=>latin1.some(r=>r.text===s&&r.unit===unit)));
  lines.forEach(s=>seen.add(s));if(lines.some(s=>/[æœ]/iu.test(s)))withLigatures++;
 }
 assert(seen.size>=70,'Variedad insuficiente en UD'+unit);assert(withLigatures>0);
 const retained=lines.slice();retained[2]='Edición docente conservada.';
 const result=selectApprovedSentences({bank:latin1,course:'latin1',scope:'exam',units:[unit],difficulty:'balanced',lines:retained,indices:[0],random,history});
 assert.equal(result.lines.slice(1).join('|'),retained.slice(1).join('|'));
 statistics.push({unit,distinct:seen.size,withLigatures});
}
assert.equal(selectApprovedSentences({bank:review,course:'latin1',scope:'review',units:[1],difficulty:'balanced',lines:[''],indices:[0],history:[]}).history,undefined);
assert.equal(selectApprovedSentences({bank:latin4,course:'latin4',units:[1],difficulty:'balanced',lines:[''],indices:[0],history:[]}).history,undefined);
// Ejecutar el mismo analizador que la web, no un lematizador sustitutivo.
const environment={window:{},document:{readyState:'loading',addEventListener(){}}};
for(const name of ['offline-lemmas.js','lexicon-valenciano.js','vocabulary-generator.js'])vm.runInNewContext(read(name),environment,{filename:name});
const engine=environment.window.ExaminaVocabulary,data=json('data/lemmas/teacher-forms.json');
const start=html.indexOf('let vocab='),general=JSON.parse(html.slice(start+10,html.indexOf(';',start)));
for(const m of html.matchAll(/vocab\.push\(\.\.\.(\[.*\])\);/g))general.push(...JSON.parse(m[1]));
const bank=general.filter(x=>!x.course||x.course==='latin1'||x.course==='latin4');
const contextCode=html.slice(html.indexOf('function reviewGlossContext('),html.indexOf('function analyzeExamVocabulary('));
const getContexts=new Function('sentences','course','approvedSentenceBank','approvedReviewSentenceBank','reviewSentenceGlosses','sentenceDocumentType',contextCode+';return reviewGlossContext(sentences,course);');
const contexts=getContexts(fresh,'latin1',latin1,review,{},()=> 'exam');
const analyzed=engine.analyze(data,fresh.map(r=>r.text).join('\n'),'lat1',bank,{contextual:true,sentenceGlossary:true});
let resolved=0;const runtimeGlossRows=new Map();
const apply=new Function('row','context','course','normLex','glossType','reviewGlossRows','examGlossIdentity',contextCode+';return applyReviewGloss(row,context,course);');
for(const row of analyzed){
 const c=contexts.get(row.context),gloss=c?.entries[c.words[key(row.form)]];
 if(!gloss)continue;
 const out=apply(row,c,'latin1',normalize,e=>engine.classifyVocabularyEntry(e,'lat1'),runtimeGlossRows,(course,id)=>course+'|'+id);
 assert.equal(out.source,'exam-bank');assert.equal(out.status,'documented');
 assert.equal(out.entry,gloss[1]);assert.equal(out.meaning,gloss[2]);assert.equal(out.meaning_va,gloss[3]);resolved++;
}
assert.equal(resolved,support+fallback,'Glosas y citas de respaldo no recuperadas en contexto');
const witness=fresh[0];
assert(getContexts([witness],'latin1',latin1,review,{},()=> 'exam').size>0);
assert.equal(getContexts([{text:witness.text.replace('filius','servus')}],'latin1',latin1,review,{},()=> 'exam').size,0);
assert.equal(getContexts([witness],'latin4',latin1,review,{},()=> 'exam').size,0);
assert.equal(getContexts([witness],'latin1',latin1,review,{},()=> 'review').size,0);
console.log('Latín I: 750 oraciones, 250 originales intactas, '+support+' glosas bilingües de apoyo y '+fallback+' citas de respaldo; '+JSON.stringify(statistics));
