'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.join(__dirname,'..','data','review');
const file=fs.readFileSync(path.join(root,'latin1-sentences-draft.json')),rows=JSON.parse(file),audit=require(path.join(root,'latin1-lexical-audit.json'));
const norm=s=>s.toLowerCase().normalize('NFKD').replace(/æ/g,'ae').replace(/œ/g,'oe').replace(/\p{M}/gu,'').match(/\p{L}+/gu)?.join(' ')||'';
assert.equal(crypto.createHash('sha1').update('blob '+file.length+'\0').update(file).digest('hex'),audit.corpusBlob);
assert.equal(rows.length,400);assert.equal(audit.rows.length,400);
const gl=new Map(audit.glossary.map(x=>[x.lemma,x.glossEs]));let n=0;
for(let i=0;i<rows.length;i++){const row=rows[i],r=audit.rows[i];assert.equal(row.id,r.id);assert.deepEqual(r.items.map(x=>x[0]),norm(row.text).split(' '),row.id);
 for(const [w,l,b,s] of r.items){assert(l,row.id+' '+w);assert(['required','required-final-block','gloss','grammatical','pronoun','numeral'].includes(s));if(s==='required')assert(/^UD[1-8]$/.test(b)&&+b.slice(2)<=row.unit);if(s==='required-final-block')assert(b==='UD9–10'&&row.unit===10);if(s==='gloss')assert(gl.get(l),row.id+' '+l);n++;}
}
assert.equal(n,audit.checks.totalOccurrences);assert.equal(audit.unresolved.length,0);assert(audit.glossary.every(x=>x.glossEs));
for(let u=1;u<=10;u++){const lot=rows.filter(x=>x.unit===u);for(const [d,c] of Object.entries({B:10,M:20,A:10}))assert.equal(lot.filter(x=>x.difficulty===d).length,c);assert(lot.every(x=>x.scope==='review'&&x.approved===false));lot.forEach((x,i)=>assert.equal(x.id,'review-latin1-'+u+'.'+String(i+1).padStart(2,'0')));}
const has=(u,p)=>rows.some(x=>x.unit===u&&p.test(x.tags.join(';')));
assert(has(1,/Infinitivo/));assert(has(2,/Locativo/));assert(has(2,/Imperfecto/));assert(has(3,/Imperativo/));assert(has(3,/pasivo/));assert(has(4,/Dativo de aproximación/));assert(has(4,/Aposición/));assert(has(5,/Predicativo/));assert(has(5,/fórico|Fórico/));assert(has(6,/Relativo/));assert(has(7,/Dativo posesivo/));assert(has(7,/Deponente/));assert(has(8,/Acusativo con infinitivo/));assert(has(8,/Causal con quod/));assert(has(9,/semideponente/));assert(has(9,/Pluscuamperfecto pasivo/));assert(has(10,/Ablativo absoluto nominal/));assert(has(10,/Acusativo de extensión/));assert(has(10,/Régimen verbal/));
assert(!rows.some(x=>x.unit<10&&x.tags.some(t=>/ablativo absoluto|participio de (?:presente|perfecto) concertado/i.test(t))));
console.log('Latín I: 400 oraciones, '+n+' apariciones y glosas comprobadas.');
