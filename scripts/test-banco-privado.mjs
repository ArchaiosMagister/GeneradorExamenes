import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
let [file,source]=process.argv.slice(2);
if(!file){
 const tmp=fs.mkdtempSync(join(tmpdir(),'examina-'));
 process.on('exit',()=>fs.rmSync(tmp,{recursive:true,force:true}));
 source=join(tmp,'bank.json');file=join(tmp,'offline.html');
 execFileSync(process.execPath,['scripts/preparar-banco.mjs',source,file]);
}
const html=fs.readFileSync(file,'utf8');
const bank=JSON.parse(fs.readFileSync(source,'utf8'));
const assets=JSON.parse(html.split('id="examina-offline-assets" type="application/json">')[1].split('</script>')[0]);
let tests=0;
for(const [,attrs,code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
 if(/application\/json|type="module"|text\/plain|application\/octet/.test(attrs))continue;
 try{new vm.Script(code)}catch(e){console.error(attrs.slice(0,120),e.message);process.exit(1)}
}
const part=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>=0&&j>i);return html.slice(i,j)};
// Guardar una selección y volver a abrir el banco debe funcionar con cada ID.
function verifyHistory(code){
 const runtime=vm.createContext({});
 vm.runInContext(code,runtime);
 let saved=null;
 const storage={getItem:()=>saved,setItem:(_,value)=>{saved=value}};
 const open=()=>runtime.ExaminaSentenceBank.create(storage,()=>bank);
 for(const course of ['greek1','latin1','latin4'])for(const scope of ['exam','review']){
  const group=bank.filter(row=>row.course===course&&row.scope===scope);
  for(let i=0;i<group.length;i+=40){
  const ids=group.slice(i,i+40).map(row=>row.id);
  open().remember(course,scope,ids);
  assert.equal(open().rows().length,bank.length);
  assert.deepEqual([...open().recent(course,scope).slice(0,ids.length)],ids.reverse());
  }
 }
}
verifyHistory(part('/* Personalizaciones docentes','})(globalThis);')+'})(globalThis);');
if(process.argv[4])verifyHistory(fs.readFileSync(join(process.argv[4],'sentence-bank.js'),'utf8'));
const ctx=vm.createContext({});
vm.runInContext(part('const sentenceKey=text','function sentenceSelection(){')+';this.pick=selectApprovedSentences;',ctx);
for(const [course,max] of Object.entries({latin4:8,latin1:10,greek1:14}))for(const scope of ['exam','review']){
 const rows=assets[scope==='exam'?'data/'+course+'-sentences.json':'data/review/'+course+'-sentences-draft.json'];
 assert.deepEqual(rows,bank.filter(r=>r.course===course&&r.scope===scope));
 for(let u=1;u<=max;u++){
  assert(rows.some(r=>r.unit===u));
  for(const difficulty of ['B','M','A','balanced']){
   const pool=rows.filter(r=>r.unit<=u&&(difficulty==='balanced'||r.difficulty===difficulty));
   const opt={course,scope,units:[u],bank:rows,difficulty,indices:[0,1,2,3,4],lines:Array(5).fill(''),history:[],random:()=>0.5};
   const result=ctx.pick(opt),ids=result.used;
   assert.equal(new Set(ids).size,Math.min(pool.length,5));
   const actual=ids.map(id=>pool.find(r=>r.id===id));
   assert(actual.every(Boolean));
   const available=pool.filter(r=>r.origin!=='ia').length;
   assert.equal(actual.filter(r=>r.origin!=='ia').length,Math.min(5,available));
   const updated=ctx.pick({...opt,lines:result.lines,indices:[2]});
   for(const i of [0,1,3,4])assert.equal(updated.lines[i],result.lines[i]);
   tests++;
  }
 }
}
assert(html.includes('sourceBadge(row)')&&html.includes('baseGlossary(chosen,sentences)'));
console.log(file,tests,'combinaciones verificadas');
