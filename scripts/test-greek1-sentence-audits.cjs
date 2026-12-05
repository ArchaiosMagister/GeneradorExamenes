#!/usr/bin/env node
'use strict';
// Comprobación estructural de tres artefactos de auditoría griega.
// No sustituye una revisión filológica independiente.
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const bank=read('data/greek1-sentences-draft.json');
const lex=read('data/greek1-lexical-audit-draft.json');
const ud13=read('data/greek1-ud13-verbal-audit.json');
const problems=[];
const assert=(ok,msg)=>{if(!ok)problems.push(msg)};
const greek=s=>s.match(/\p{Script=Greek}[\p{Script=Greek}\p{M}]*/gu)||[];
const clean=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/ς/g,'σ').replace(/[^α-ω]+/gu,' ').trim().split(/\s+/).filter(Boolean);
const countBy=(xs,k)=>xs.reduce((a,x)=>(a[x[k]]=(a[x[k]]||0)+1,a),{});
assert(bank.length===350,'Se esperaban 350 oraciones');
assert(new Set(bank.map(x=>x.id)).size===bank.length,'IDs duplicados');
assert(new Set(bank.map(x=>x.text)).size===bank.length,'Textos duplicados');
assert(bank.every(x=>x.course==='greek1'&&x.approved===false),'Aprobación o asignatura indebida');
for(let u=1;u<=14;u++){
 const es=bank.filter(x=>x.unit===u),t=countBy(es,'difficulty');
 assert(es.length===25,'Cantidad UD'+u);
 assert(t.B===7&&t.M===12&&t.A===6,'Dificultades UD'+u);
}
assert(lex.records.length===bank.length,'Filas léxicas desajustadas');
const map=new Map(bank.map(x=>[x.id,x]));
for(const row of lex.records){
 const original=map.get(row.id);
 assert(!!original,'ID léxico desconocido: '+row.id);
 if(!original)continue;
 assert(row.unit===original.unit,'Unidad diferente: '+row.id);
 assert(row.tokens.map(x=>x[0]).join(' ' )===greek(original.text).join(' '),'Tokens léxicos desactualizados: '+row.id);
 assert(row.needsGloss===(row.issues.length>0),'Glosas desactualizadas: '+row.id);
}
assert(ud13.entries.length===25,'Formas UD13: entradas insuficientes');
for(const row of ud13.entries){
 const s=map.get(row.id);
 assert(!!s&&s.unit===13&&s.text===row.text,'Registro UD13 desactualizado: '+row.id);
 if(s)for(const v of row.forms)assert(s.text.includes(v.form),'Forma UD13 ausente: '+row.id+' '+v.form);
}
function lcsRatio(a,b){
 const x=clean(a),y=clean(b),d=Array(y.length+1).fill(0);
 for(const t of x){let p=0;for(let j=1;j<=y.length;j++){let v=d[j];d[j]=t===y[j-1]?p+1:Math.max(d[j],d[j-1]);p=v;}}
 return 2*d[y.length]/(x.length+y.length);
}
for(let i=0;i<bank.length;i++)for(let j=i+1;j<bank.length;j++)
 if(bank[i].unit===bank[j].unit&&lcsRatio(bank[i].text,bank[j].text)>=0.75)
  problems.push('Pseudoduplicado bloqueante (>=0.75): '+bank[i].id+' / '+bank[j].id);
if(problems.length){process.stderr.write(problems.join('\n')+'\n');process.exit(1);}
process.stdout.write('OK: 350 oraciones, 350 registros léxicos, 25 análisis UD13, sin pseudoduplicados >=0.75\n');
