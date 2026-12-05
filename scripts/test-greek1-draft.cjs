#!/usr/bin/env node
'use strict';
// Comprobación reproducible del corpus en borrador. NO certifica su corrección filológica.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = name => JSON.parse(fs.readFileSync(path.join(root, 'data', name), 'utf8'));
const corpus = read('greek1-sentences-draft.json');
const lexicon = read('greek1-lexical-audit-draft.json');
const required = read('greek1-required-default-audit.json');
const verbal = read('greek1-ud13-verbal-audit.json');
const surfaces = text => String(text).match(/\p{Script=Greek}[\p{Script=Greek}\p{M}]*/gu) || [];
const normalized = text => surfaces(text.normalize('NFD').replace(/\p{M}/gu,''))
  .join(' ').toLowerCase().replace(/ς/g,'σ').trim().split(/\s+/).filter(Boolean);
const lcs = (a,b) => {
  const d = new Array(b.length + 1).fill(0);
  for (const token of a) {
    let prev=0;
    for (let j=1; j<=b.length; j++){
      const before=d[j];
      d[j]=token===b[j-1]?prev+1:Math.max(d[j],d[j-1]);
      prev=before;
    }
  }
  return d[b.length];
};
assert.equal(corpus.length, 350, 'Total de frases');
assert.equal(new Set(corpus.map(e=>e.id)).size,350,'IDs repetidos');
assert.equal(new Set(corpus.map(e=>e.text)).size,350,'Textos repetidos');
const byId = new Map(corpus.map(e=>[e.id,e]));
for (let unit=1; unit<=14; unit++) {
  const rows=corpus.filter(x=>x.course==='greek1'&&x.unit===unit);
  assert.equal(rows.length,25,'UD'+unit+' no tiene 25 entradas');
  for(const [difficulty,expected] of [['B',7],['M',12],['A',6]])
    assert.equal(rows.filter(x=>x.difficulty===difficulty).length,expected,'UD'+unit+' '+difficulty);
}
for(const e of corpus){
  assert.equal(e.approved,false,'Aprobación indebida: '+e.id);
  assert.equal(e.text.normalize('NFC'),e.text,'Unicode no normalizado: '+e.id);
  assert.ok(Array.isArray(e.tags)&&e.tags.length>0,'Sin etiquetas: '+e.id);
  assert.ok(surfaces(e.text).length>=3,'Frase sin contenido griego suficiente: '+e.id);
}
assert.equal(lexicon.records.length,350);
assert.equal(required.records.length,350);
for(const [name,records] of [['léxico',lexicon.records],['exigibilidad',required.records]]){
  for(const x of records){
    const src=byId.get(x.id);
    assert.ok(src,'Registro '+name+' sin frase: '+x.id);
    assert.equal(x.unit,src.unit,'Unidad diferente: '+x.id);
    assert.deepEqual(x.tokens.map(t=>t[0]),surfaces(src.text),'Tokens de '+name+' desfasados: '+x.id);
  }
}
assert.equal(verbal.entries.length,25,'UD13 sin 25 registros');
let forms=0;
for(const a of verbal.entries){
  const src=byId.get(a.id);
  assert.ok(src&&src.unit===13,'Registro verbal no pertenece a UD13: '+a.id);
  assert.equal(a.text,src.text,'Auditoría verbal desfasada: '+a.id);
  for(const form of a.forms){
    assert.ok(src.text.includes(form.form),'Forma verbal no coincide: '+a.id+' '+form.form);
    forms++;
  }
}
assert.equal(forms,26,'UD13: cantidad de formas del inventario');
assert.equal(byId.get('greek1-13.22').text.includes('κεκελεύκασιν'),true);
assert.equal(byId.get('greek1-14.03').text.includes('μεγάλα ἐστίν'),true);
const correctedLemmas=new Map([['φιλόσοφος','φιλόσοφος'],['φιλόσοφοι','φιλόσοφος'],['φιλοσόφῳ','φιλόσοφος'],['φιλοσόφου','φιλόσοφος'],['σοφία','σοφία'],['σοφίαν','σοφία'],['σοφίας','σοφία'],['ἥκουσιν','ἥκω'],['βασιλεὺς','βασιλεύς'],['διδάσκαλος','διδάσκαλος'],['Ἀθηναία','Ἀθηναῖος'],['οὗ','ὅς'],['ἣ','ὅς'],['ᾗ','ὅς'],['ὃ','ὅς'],['οἳ','ὅς'],['διδασκάλου','διδάσκαλος'],['πόσοι','πόσος']]);
for(const rows of [lexicon.records,required.records])for(const row of rows)for(const token of row.tokens){const expected=correctedLemmas.get(token[0]);if(expected)assert.equal(token[1],expected,'Lema incorrecto '+row.id+': '+token[0]);}
const requiredById=new Map(required.records.map(x=>[x.id,x]));
for(const row of lexicon.records)assert.deepEqual(row.tokens.map(t=>t[1]),requiredById.get(row.id).tokens.map(t=>t[1]),'Registros de lema desincronizados '+row.id);
const coverage=read('greek1-glossary-coverage-draft.json');
const used=lexicon.records.flatMap(x=>x.tokens).filter(t=>t[2]!=='functional');
assert.equal(coverage.summary.nonFunctionalOccurrences,used.length,'Cobertura léxica desactualizada');
assert.equal(coverage.summary.uniqueLemmas,new Set(used.map(t=>t[1])).size,'Lemas de cobertura desactualizados');
assert.equal(coverage.entries.reduce((n,x)=>n+x.occurrences,0),used.length,'Suma de ocurrencias del glosario incorrecta');

let strongSimilar=[];
for(let i=0;i<corpus.length;i++){
  const first=normalized(corpus[i].text);
  for(let j=i+1;j<corpus.length;j++){
    const second=normalized(corpus[j].text);
    const score=(2*lcs(first,second))/(first.length+second.length);
    if(score>=0.75)strongSimilar.push([corpus[i].id,corpus[j].id,score]);
  }
}
assert.deepEqual(strongSimilar,[],'Pseudoduplicados >=75%: '+JSON.stringify(strongSimilar));
const summary={sentences:corpus.length,units:14,lexicalRows:lexicon.records.length,
  requiredRows:required.records.length,verbalRows:verbal.entries.length,
  verbalForms:forms,approved:0,strongSimilarPairs:strongSimilar.length,
  note:'Comprobaciones estructurales. No implican certificación filológica o léxica'};
console.log(JSON.stringify(summary,null,2));
