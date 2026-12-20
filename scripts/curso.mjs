import {applyMorphology} from './morfologia-2027.mjs';
import fs from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const site=process.argv[2];
const read=name=>JSON.parse(fs.readFileSync('banco-2027/'+name+'.json','utf8'));
const profile=read('curso'),banks={},ids=new Set(),texts=new Set();
for(const [course,max,count] of [['latin4',8,137],['latin1',10,193],['greek1',14,305]]){
 const vocab=profile.rows.filter(x=>x.course===course);
 assert.equal(vocab.length,count);
 assert(vocab.every(x=>profile.titles[course][x.unit]&&x.entry&&x.meaning));
 for(const scope of ['exam','review']){
  const rows=read(course+'-'+scope);
  for(let u=1;u<=max;u++)assert(rows.some(x=>x.unit===u));
  for(const x of rows){
   const key=x.text.normalize('NFKD').toLowerCase().replace(/æ/g,'ae').replace(/œ/g,'oe').replace(/ς/g,'σ').replace(/[^\p{L}]/gu,'');
   assert(key&&!texts.has(key)&&!ids.has(x.id)&&x.approved&&x.course===course&&x.scope===scope,x.id);
   assert(Number.isInteger(x.unit)&&x.unit>=1&&x.unit<=max&&x.reference&&x.tags.length&&['B','M','A'].includes(x.difficulty));
   ids.add(x.id);texts.add(key);
  }
  banks[scope==='exam'?'data/'+course+'-sentences.json':'data/review/'+course+'-sentences-draft.json']=rows;
 }
}
// Same bootstrap in the PWA and the single-file distribution. No extra network requests.
function start(data){
 const next=new URLSearchParams(location.search).get('curso')==='2027-2028';
 window.schoolProfile=next?data:null;
 window.schoolReadings={entries:data.reviewed.entries,rows:data.reviewed.years[next?'2027':'2026']};
 delete data.reviewed;
 const prefix=key=>next&&/^examina_(required|draft|previous|autosaved|exam_sentences|exam_gloss_choices|exam_passive_choices|teacher_sentence|sentence_selection|latin1_exam_sentence|document_library|unified_archive)/.test(key)?'2027_2028_'+key:key;
 window.yearStore={
  getItem:key=>localStorage.getItem(prefix(key)),
  setItem:(key,v)=>localStorage.setItem(prefix(key),v),
  removeItem:key=>localStorage.removeItem(prefix(key))
 };
 if(next){
  document.title='2027/28 · '+document.title;
  data.courses={};
  for(const r of data.rows)((data.courses[r.course]??={})[r.unit]??=[]).push(r.entry);
 }
 document.addEventListener('DOMContentLoaded',()=>{
  const select=document.getElementById('schoolYear');
  const lang=document.getElementById('lang');
  const translate=()=>document.getElementById('yearLabel').textContent=lang?.value==='va'?'Curs':'Curso';
  lang?.addEventListener('change',translate);
  translate();
  select.value=next?'2027-2028':'2026-2027';
  select.onchange=()=>{
   const url=new URL(location.href);
   if(select.value==='2027-2028')url.searchParams.set('curso',select.value);
   else url.searchParams.delete('curso');
   location.replace(url.href);
  };
  if(next){
   const box=document.getElementById('unitChoices');
   const label=()=>box.querySelectorAll('label').forEach(el=>{
    const title=data.titles[currentCourse()]?.[el.textContent.trim()];
    if(title)el.title=title;
   });
   new MutationObserver(label).observe(box,{childList:true});
   label();
  }
 });
}
// Validate each reviewed occurrence against the exact published edition.
const reviewed=JSON.parse(fs.readFileSync('scripts/bank-readings.json','utf8'));
const {createHash}=await import('node:crypto');
for(const [year,overrides] of Object.entries(reviewed.years)){
 const pending=new Set(Object.keys(overrides));
 for(const course of ['latin4','latin1','greek1'])for(const scope of ['exam','review']){
  const rows=JSON.parse(fs.readFileSync('banco-'+year+'/'+course+'-'+scope+'.json','utf8'));
  for(const {text,id} of rows){
   if(!pending.delete(id))continue;
   const [digest,changes]=overrides[id];
   assert.equal(createHash('sha256').update(text).digest('hex').slice(0,20),digest,id);
   const forms=text.normalize('NFC').match(/[\p{L}\p{M}]+/gu);
   const slots=new Set();
   for(const [index,form,k] of changes){
    assert.equal(forms[index],form,id+' '+index);
    assert(!slots.has(index));slots.add(index);
    assert(reviewed.entries[k]?.length===3&&reviewed.entries[k].every(s=>s.trim()&&!/^(?:tr|[0-9]+|ac|[-?…]+)$/iu.test(s)));
   }
  }
 }
 assert.equal(pending.size,0);
}
const boot='('+start.toString()+')('+JSON.stringify({...profile,banks,reviewed,morph:read('morfologia')}).replaceAll('<','\\u003c')+');';
new vm.Script(boot);
const picker=`<label class="no-print" style="display:inline-flex;align-items:center;gap:6px;margin:0;font:500 14px system-ui"><span id="yearLabel">Curso</span><select id="schoolYear" style="width:auto;min-width:0;margin:0;padding:6px 26px 6px 10px;font:inherit"><option value="2026-2027">2026/27</option><option value="2027-2028">2027/28</option></select></label>`;
for(const file of ['index.html','offline.html','required-latin-units.js','sentence-bank.js','suite.js','unified-backup.js']){
 const path=join(site,file);
 let s=fs.readFileSync(path,'utf8');
 function change(a,b){assert(s.includes(a),file+' '+a);s=s.replace(a,()=>b)}
 const page=file.endsWith('.html'),single=file==='offline.html';
 if(single||file==='required-latin-units.js'){
  change('(function(source){\n const key=',
   `if(window.schoolProfile){
 const {courses,rows}=window.schoolProfile;
 window.ExaminaRequiredLatinUnits={schema:1,revision:'2027-2028-20261217',courses,rows};
}
(function(source){
 const key=`);
 }
 if(single||file==='sentence-bank.js'){
  change('return publishedSourceIds.has(id)||','return globalThis.schoolProfile?.ids?.has(id)||publishedSourceIds.has(id)||');
 }
 if(page||file==='suite.js'||file==='unified-backup.js'){
  s=s.replaceAll('root.localStorage','window.yearStore').replace(/(?<![.\w])localStorage(?=\.|\})/g,'window.yearStore');
 }
 if(page){
  change("requiredSource?.revision==='2026-12-11'","['2026-12-11','2027-2028-20261217'].includes(requiredSource?.revision)");
  change('return examinaEmbeddedAsset(path)||','return window.schoolProfile?.banks[path]||examinaEmbeddedAsset(path)||');
  // Course-specific unit controls, contents and reviewed Greek paradigms.
  change('units=[...new Set((currentCourse()',`units=window.schoolProfile?Object.keys(schoolProfile.titles[currentCourse()]).filter(u=>u!=='UD0').sort((a,b)=>examUnitNumber(a)-examUnitNumber(b)):[...new Set((currentCourse()`);
  change("data=course==='latin1'?LATIN_I_TOPICS",`data=window.schoolProfile?Object.entries(schoolProfile.titles[course])
   .filter(([u])=>u!=='UD0').map(([u,title])=>({unit:examUnitNumber(u),topics:[title.replace(/\\.$/,'')]}))
   .sort((a,b)=>a.unit-b.unit):course==='latin1'?LATIN_I_TOPICS`);
  change('function greekCorpus(){',`if(window.schoolProfile){
   for(const [key,r] of Object.entries(greekExplicitVerbEvidence)){
    if(r.unit===13&&/^(pluscuam)?perfecto$/.test(r.tense))r.unit=14;
    if(key==='ηγεομαι')r.unit=6;
    if(key==='ηγεομαι-future')r.unit=11;
   }
  }
  function greekCorpus(){`);
  change('4:[/preposiciones/,/regimen verbal/]',"4:[/preposiciones/,/regimen verbal/,...(globalThis.schoolProfile?[/contract/]:[])]");
  change('10:[/participio/,/genitivo absoluto/]',"10:globalThis.schoolProfile?[/participio de presente/]:[/participio/,/genitivo absoluto/]");
  change('13:[/perfecto/,/pluscuamperfecto/]',"13:globalThis.schoolProfile?[/participio de aoristo/,/genitivo absoluto/]:[/perfecto/,/pluscuamperfecto/]");
  change('14:[/verbos contractos/,/temas en silbante/]',"14:globalThis.schoolProfile?[/perfecto/,/pluscuamperfecto/]:[/verbos contractos/,/temas en silbante/]");
  change('if(migrateSeededLatinVerbEntries(examRequired))','if(!window.schoolProfile&&migrateSeededLatinVerbEntries(examRequired))');
  change('function requiredEntryKey(course,entry,key){',`function requiredEntryKey(course,entry,key){
 if(window.schoolProfile){
  const lemma=examKey(String(entry).split('+')[0].split('/')[0]);
  if(course==='greek1'&&['εκ','εξ'].includes(lemma))return 'εκ';
  if(course!=='greek1'&&['a','ab','e','ex'].includes(lemma))return lemma.startsWith('a')?'ab':'ex';
  if(String(entry).includes('+'))return lemma;
 }`);
  change('</h1></header>','</h1>'+picker+'</header>');
  change('<header class="top">','<header class="top" style="display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px 20px">');
  applyMorphology(change);
  change('</title>','</title><script>'+boot+'if(window.schoolProfile)schoolProfile.ids=new Set(Object.values(schoolProfile.banks).flat().map(x=>x.id));</script>');
 }
 fs.writeFileSync(path,s);
}
console.log('Curso 2027/28',ids.size,profile.rows.length);
// Exercise both profiles against one browser store and the actual packaged modules.
const get=file=>fs.readFileSync(join(site,file),'utf8');
const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
const html=get('index.html');
const pick=html.slice(html.indexOf('const sentenceKey=text'),html.indexOf('function sentenceSelection(){'));
for(const next of [false,true,false]){
 const ctx=vm.createContext({localStorage:storage,URLSearchParams,location:{search:next?'?curso=2027-2028':''},document:{addEventListener(){}}});
 ctx.window=ctx;
 vm.runInContext(html.split('</title><script>')[1].split('</script>')[0]+get('required-latin-units.js')+get('sentence-bank.js')+pick,ctx);
 const source=ctx.ExaminaRequiredLatinUnits;
 const store=ctx.yearStore;
 for(const [,attrs,code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
  if(!attrs.includes('application/json'))new vm.Script(code);
 }
 const current=JSON.parse(store.getItem('examina_required_v9')||'[]');
 const result=source.initialize(current,store,x=>x);
 assert.equal(result.rows.length,next?635:source.rows.length);
 assert.equal(Boolean(ctx.schoolProfile),next);
 if(!next){assert.equal(source.revision,'2026-12-11');continue}
 const rows=Object.values(ctx.schoolProfile.banks).flat();
 const bank=ctx.ExaminaSentenceBank.create(store,()=>rows);
 assert.equal(bank.rows().length,ids.size);
 for(const group of Object.values(ctx.schoolProfile.banks)){
  const {course,scope}=group[0];
  for(let u=1;u<=Math.max(...group.map(x=>x.unit));u++){
   for(const difficulty of ['B','M','A','balanced']){
    const used=ctx.selectApprovedSentences({bank:group,course,scope,units:[u],difficulty,indices:[0,1,2,3,4],lines:Array(5).fill(''),history:[]}).used;
    const pool=group.filter(x=>x.unit<=u&&(difficulty==='balanced'||x.difficulty===difficulty));
    assert.equal(new Set(used).size,Math.min(5,pool.length));
    assert(used.every(id=>pool.some(x=>x.id===id)));
   }
  }
 }
}
