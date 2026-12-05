#!/usr/bin/env node
// Validación estructural y editorial del corpus griego en BORRADOR. No certifica filología.
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const read = p => JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const bank = read('data/greek1-sentences-draft.json');
const lex = read('data/greek1-lexical-audit-draft.json');
const ud13 = read('data/greek1-ud13-verbal-audit.json');
const fail = message => { throw Error(message); };
const assert = (condition,message) => {if(!condition)fail(message);};
const greekTokens = text => text.match(/\p{Script=Greek}[\p{Script=Greek}\p{M}]*/gu) || [];
const normalizedTokens = text => greekTokens(text).map(w => w.toLowerCase().normalize('NFD')
 .replace(/\p{M}/gu,'').replace(/ς/g,'σ'));
const similarity = (a,b) => {
 let prev = Array(b.length + 1).fill(0);
 for(const word of a) {
  const curr = [0];
  for(let j=1;j<=b.length;j++)
   curr[j] = word===b[j-1] ? prev[j-1]+1 : Math.max(curr[j-1],prev[j]);
  prev=curr;
 }
 return 2*prev[b.length]/(a.length+b.length);
};
assert(Array.isArray(bank) && bank.length===350,'Banco: se esperaban 350 oraciones');
assert(Array.isArray(lex.records) && lex.records.length===350,'Inventario léxico incompleto');
assert(Array.isArray(ud13.entries) && ud13.entries.length===25,'Cotejo UD13 incompleto');
const ids=new Map(),texts=new Set(),byUnit=new Map(),byId=new Map(),tokenized=[];
for(const e of bank){
 assert(e.course==='greek1','Curso incoherente: '+e.id);
 assert(/^greek1-(?:[1-9]|1[0-4])\.(?:0[1-9]|1\d|2[0-5])$/.test(e.id),'ID incorrecto: '+e.id);
 assert(e.id.startsWith('greek1-'+e.unit+'.'),'ID y UD no coinciden: '+e.id);
 assert(!ids.has(e.id),'ID repetido: '+e.id);ids.set(e.id,true);byId.set(e.id,e);
 assert(e.approved===false,'Hay una oración aprobada: '+e.id);
 assert(['B','M','A'].includes(e.difficulty),'Dificultad inválida: '+e.id);
 assert(Array.isArray(e.tags)&&e.tags.length>0,'Faltan etiquetas: '+e.id);
 assert(e.text===e.text.normalize('NFC'),'No NFC: '+e.id);
 assert(!e.text.includes('?'),'Signo de interrogación ASCII: '+e.id);
 assert(!texts.has(e.text),'Texto repetido: '+e.id);texts.add(e.text);
 assert(/[.;;]$/.test(e.text),'Puntuación final inválida: '+e.id);
 const x=byUnit.get(e.unit)||{B:0,M:0,A:0};x[e.difficulty]++;byUnit.set(e.unit,x);
 tokenized.push(normalizedTokens(e.text));
}
for(let n=1;n<=14;n++){
 const x=byUnit.get(n);assert(x&&x.B===7&&x.M===12&&x.A===6,'Reparto UD'+n);
}
const warnings=[];
for(let i=0;i<bank.length;i++)for(let j=i+1;j<bank.length;j++){
 const sim=similarity(tokenized[i],tokenized[j]);
 if(sim>=0.75)fail('Pseudoduplicado >=0.75: '+bank[i].id+' / '+bank[j].id+': '+sim.toFixed(3));
 if(sim>=0.68)warnings.push([bank[i].id,bank[j].id,Number(sim.toFixed(3))]);
}
const lexicalIds=new Set(),counts={functional:0,exact:0,manual:0,unresolved:0,glossRequired:0,unknownUnit:0,notInAppLexicon:0,lexiconRequired:0};
let tokenCount=0,glossCount=0;
for(const row of lex.records) {
 assert(byId.has(row.id),'Inventario léxico tiene ID extraño: '+row.id);
 assert(!lexicalIds.has(row.id),'ID léxico repetido: '+row.id);lexicalIds.add(row.id);
 const text=byId.get(row.id).text;
 const actual=greekTokens(text),recorded=row.tokens.map(t=>t[0]);
 assert(actual.join('|')===recorded.join('|'),'Inventario desactualizado: '+row.id);
 const issues=row.tokens.filter(t=>!['grammatical','eligible'].includes(t[4]));
 assert(row.needsGloss===(issues.length>0),'Necesidad de glosa incoherente: '+row.id);
 assert(JSON.stringify(row.issues)===JSON.stringify(issues.map(t=>[t[0],t[1],t[4],t[3]])),'Detalle de glosas no coincide: '+row.id);
 if(row.needsGloss)glossCount++;
 for(const t of row.tokens){
  tokenCount++;
  const kind=t[2];
  if(kind==='functional')counts.functional++;
  else if(kind==='editorial')counts.manual++;
  else if(kind==='unresolved')counts.unresolved++;
  else counts.exact++;
  const status=t[4];
  if(status==='gloss_later')counts.glossRequired++;
  else if(status==='gloss_no_unit')counts.unknownUnit++;
  else if(status==='not_indexed')counts.notInAppLexicon++;
  else if(status==='eligible')counts.lexiconRequired++;
 }
}
assert(tokenCount===lex.totalTokens,'Recuento total de tokens incorrecto');
assert(glossCount===lex.flaggedSentences,'Recuento de oraciones con glosas incorrecto');
for(const [k,v] of Object.entries(counts))assert(lex.stats[k]===v,'Estadística léxica incorrecta: '+k);
const verbalIds=new Set();
for(const row of ud13.entries) {
 const e=byId.get(row.id);
 assert(e?.unit===13,'Registro verbal fuera de UD13: '+row.id);
 assert(!verbalIds.has(row.id),'ID verbal repetido: '+row.id);verbalIds.add(row.id);
 assert(e.text===row.text,'Registro verbal desactualizado: '+row.id);
 for(const form of row.forms)assert(e.text.includes(form.form),'Forma verbal desactualizada: '+row.id+' '+form.form);
}
const result={ok:true,bank:bank.length,units:byUnit.size,lexicalRecords:lex.records.length,
 tokens:tokenCount,glossedSentences:glossCount,ud13Entries:ud13.entries.length,
 ud13Forms:ud13.entries.reduce((n,r)=>n+r.forms.length,0),
 similarities68plus:warnings,stats:counts,
 caveat:'Valida estructura y concordancia entre registros; no equivale a certificación filológica.'};
process.stdout.write(JSON.stringify(result,null,2)+'\n');
