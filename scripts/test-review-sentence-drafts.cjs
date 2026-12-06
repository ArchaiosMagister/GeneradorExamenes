'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..','data');
const norm=s=>s.toLowerCase().normalize('NFKD').replace(/æ/g,'ae').replace(/œ/g,'oe').replace(/\p{M}/gu,'').replace(/ς/g,'σ').match(/\p{L}+/gu)?.join(' ')||'';
const tokens=s=>norm(s).split(' ');
const bag=s=>tokens(s).sort().join(' ');
const clauses=s=>s.split(/[.;:!?·,]/u).map(norm).filter(x=>x.split(' ').length>=3);
function distance(a,b){let v=Array.from({length:b.length+1},(_,i)=>i);for(let i=0;i<a.length;i++){let w=[i+1];for(let j=0;j<b.length;j++)w.push(Math.min(v[j+1]+1,w[j]+1,v[j]+(a[i]!==b[j])));v=w}return v[b.length]}
function overlaps(rows,exam){
 const issues=[];
 rows.forEach((row,i)=>{
  const t=tokens(row.text),cl=clauses(row.text).map(bag);
  for(const other of [...exam,...rows.slice(0,i)]){
   if((row.course==='greek1')!==(other.course==='greek1'))continue;
   const o=tokens(other.text);
   let reason='';
   if(norm(row.text)===norm(other.text))reason='literal normalizada';
   else if(bag(row.text)===bag(other.text))reason='reordenación de las mismas palabras';
   else if(distance(t,o)<=1)reason='un solo cambio de palabra';
   else if(clauses(other.text).some(c=>cl.includes(bag(c))))reason='cláusula repetida';
   if(reason)issues.push({id:row.id,other:other.id,reason,text:row.text,otherText:other.text});
  }
 });
 return issues;
}
function validate(rows,exam){
 const ids=new Set(exam.map(x=>x.id)),units=new Map();
 for(const row of rows){
  assert(['latin4','latin1','greek1'].includes(row.course));
  assert(Number.isInteger(row.unit)&&row.unit>=1&&row.unit<={latin4:8,latin1:10,greek1:14}[row.course]);
  assert(row.id.startsWith('review-'+row.course+'-'+row.unit+'.')&&!ids.has(row.id),row.id);
  ids.add(row.id);
  assert(row.scope==='review'&&row.approved===false,row.id);
  assert(['B','M','A'].includes(row.difficulty)&&row.tags.length&&row.tags.every(t=>typeof t==='string'&&t.trim()));
  const k=row.course+'/'+row.unit;units.set(k,(units.get(k)||0)+1);
  if(row.course!=='greek1')assert(!/ae|\b(?:proel|amoen)|pœt/i.test(row.text),row.id);
 }
 for(const [k,n] of units)assert(n>=35&&n<=40,k+': '+n);
 const issues=overlaps(rows,exam);
 assert.equal(issues.length,0,JSON.stringify(issues,null,2));
 return Object.fromEntries(units);
}
if(require.main===module){
 const exam=['latin4','latin1','greek1'].flatMap(course=>require(path.join(root,course+'-sentences.json')));
 const rows=fs.readdirSync(path.join(root,'review')).filter(p=>p.endsWith('-sentences-draft.json')).flatMap(p=>require(path.join(root,'review',p)));
 console.log('Borradores de repaso: ',validate(rows,exam));
}
module.exports={norm,overlaps,validate};
