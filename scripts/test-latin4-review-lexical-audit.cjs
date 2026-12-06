'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.join(__dirname,'..','data','review');
const corpus=fs.readFileSync(path.join(root,'latin4-sentences-draft.json'));
const rows=JSON.parse(corpus);
const audit=require(path.join(root,'latin4-lexical-audit.json'));
const norm=s=>s.toLowerCase().normalize('NFKD').replace(/æ/g,'ae').replace(/œ/g,'oe').replace(/\p{M}/gu,'').match(/\p{L}+/gu)?.join(' ')||'';
const hash=crypto.createHash('sha1').update('blob '+corpus.length+'\0').update(corpus).digest('hex');
assert.equal(hash,audit.corpusBlob,'Cotejar de nuevo el corpus si se modifica una frase o etiqueta');
assert.equal(rows.length,320);
assert.equal(audit.rows.length,320);
const dict=new Map(audit.glossary.map(x=>[x.lemma,x]));
let n=0;
for(let i=0;i<rows.length;i++){
 const row=rows[i],record=audit.rows[i];assert.equal(row.id,record.id);
 assert.deepEqual(record.items.map(x=>x[0]),norm(row.text).split(' '),row.id);
 for(const [form,lemma,first,status] of record.items){
   assert(lemma, row.id+' '+form);
   assert(['required','gloss','grammatical','pronoun'].includes(status));
   if(status==='required')assert(first&&first<=row.unit);
   if(status==='gloss')assert(dict.get(lemma)?.glossEs,row.id+' '+lemma);
   if(status==='pronoun')assert.equal(row.unit,8);
   n++;
 }
}
assert.equal(n,audit.checks.totalOccurrences);
assert.equal(audit.glossary.length,audit.checks.glossaryLemmas);
for(let unit=1;unit<=8;unit++){
 const lot=rows.filter(x=>x.unit===unit);
 for(const [difficulty,count] of Object.entries({B:10,M:20,A:10}))assert.equal(lot.filter(x=>x.difficulty===difficulty).length,count);
}
const has=(u,p)=>rows.some(x=>x.unit===u&&p.test(x.tags.join(';')));
assert(has(2,/Infinitivo/));assert(has(2,/cuarta conjugación/));assert(has(2,/conjugación mixta/));
assert(has(3,/Imperativo singular irregular/));assert(has(3,/Imperativo plural regular/));
assert(has(4,/Locativo singular/));assert(has(4,/Locativo plural/));assert(has(4,/Locativo irregular/));
assert(has(5,/Genitivo plural en -ium/));
assert(has(6,/Presente pasivo/));assert(has(6,/Imperfecto pasivo/));
assert(has(8,/Genitivo plural partitivo/));assert(rows.some(x=>x.unit===8&&/\brei\b/i.test(x.text)));assert(rows.some(x=>x.unit===8&&/\brerum\b/i.test(x.text)));assert(rows.some(x=>x.unit===8&&/\brebus\b/i.test(x.text)));
assert(rows.every(x=>x.approved===false&&x.scope==='review'));
console.log('Latín 4.º repaso: 320 fichas de auditoría, '+n+' apariciones, glosas y cuotas comprobadas.');
