'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const bank=require('../data/latin4-sentences.json');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
const code=html.slice(html.indexOf('const sentenceBankPath='),html.indexOf('function sentenceSelection(){'));
const {eligibleSentenceRows,selectApprovedSentences}=vm.runInNewContext(code+'\n({eligibleSentenceRows,selectApprovedSentences})');
assert.equal(bank.length,200);
assert.equal(new Set(bank.map(row=>row.id)).size,200);
assert.equal(new Set(bank.map(row=>row.text)).size,200);
for(let unit=1;unit<=8;unit++){
 const rows=bank.filter(row=>row.unit===unit);
 assert.equal(rows.length,25);
 rows.forEach((row,index)=>{
  assert.equal(row.id,'latin4-'+unit+'.'+String(index+1).padStart(2,'0'));
  assert.equal(row.course,'latin4');
  assert.equal(row.approved,true);
  assert(row.tags.length&&['B','M','A'].includes(row.difficulty));
 });
 assert.equal(eligibleSentenceRows(bank,'latin4',[unit],'balanced').length,25*unit);
 for(const difficulty of ['B','M','A']){
  const eligible=eligibleSentenceRows(bank,'latin4',[unit],difficulty);
  assert(eligible.every(row=>row.unit<=unit&&row.difficulty===difficulty));
 }
}
assert(!eligibleSentenceRows(bank,'latin1',[8],'balanced').length);
assert(eligibleSentenceRows(bank,'latin4',[2],'balanced').some(row=>row.id==='latin4-2.20'));
const run=options=>selectApprovedSentences({bank,course:'latin4',units:[4,6],difficulty:'balanced',
 lines:['','','','',''],indices:[0,1,2,3,4],random:()=>0,...options});
const picked=run({});
assert.equal(new Set(picked.lines).size,5);
assert(!picked.missing.length);
assert.equal(new Set(picked.lines.map(text=>bank.find(row=>row.text===text).difficulty)).size,3);
const pinned=[...picked.lines];pinned[1]='Oración editada por el profesor.';
const edited=run({lines:pinned,indices:[0]});
assert.equal(edited.lines.slice(1).join('|'),pinned.slice(1).join('|'));
assert.equal(edited.lines[0]===pinned[0],edited.shortage.includes(0));
const replacement=run({lines:[bank[0].text,'Edición conservada.'],units:[1],indices:[0]});
assert.notEqual(replacement.lines[0],bank[0].text);
assert.equal(replacement.lines[1],'Edición conservada.');
const scarce=run({bank:[bank[0]],lines:[bank[0].text,''],indices:[1],units:[1]});
assert.equal(scarce.lines[1],'');
assert.equal(scarce.shortage[0],1);
const offline=fs.readFileSync(require.resolve('../offline.html'),'utf8');
assert(offline.includes('"data/latin4-sentences.json":['));
assert(offline.includes(bank.at(-1).text));
console.log('Banco aprobado: integridad, elegibilidad, variedad, sustitución aislada y distribución autónoma.');
