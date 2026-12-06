'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.join(__dirname,'..','data','review');
const file=fs.readFileSync(path.join(root,'greek1-sentences-draft.json')),rows=JSON.parse(file),audit=require(path.join(root,'greek1-lexical-audit.json'));
const tok=s=>s.match(/[\p{Script=Greek}\p{M}]+/gu)||[];
assert.equal(crypto.createHash('sha1').update('blob '+file.length+'\0').update(file).digest('hex'),audit.corpusBlob);
assert.equal(rows.length,560);assert.equal(audit.rows.length,560);
const gl=new Map(audit.glossary.map(x=>[x.lemma,x.glossEs]));let n=0;
for(let i=0;i<rows.length;i++){const r=rows[i],a=audit.rows[i];assert.equal(r.id,a.id);assert.deepEqual(a.items.map(x=>x[0]),tok(r.text),r.id);
 for(const [w,l,display,first,s] of a.items){assert(l&&display,r.id+' '+w);assert(['required','gloss','grammatical'].includes(s));if(s==='required')assert(first!==null&&first<=r.unit);if(s==='gloss')assert(gl.get(l),r.id+' '+l);n++;}
}
assert.equal(n,audit.checks.totalOccurrences);assert.equal(audit.unresolved.length,0);assert(audit.glossary.every(x=>x.glossEs));assert.equal(audit.missingMeanings.length,0);
for(let u=1;u<=14;u++){const lot=rows.filter(x=>x.unit===u);for(const [d,c] of Object.entries({B:10,M:20,A:10}))assert.equal(lot.filter(x=>x.difficulty===d).length,c);assert(lot.every(x=>x.scope==='review'&&x.approved===false));lot.forEach((x,i)=>assert.equal(x.id,'review-greek1-'+u+'.'+String(i+1).padStart(2,'0')));}
console.log('Griego I: 560 oraciones, '+n+' apariciones y glosas registradas.');
