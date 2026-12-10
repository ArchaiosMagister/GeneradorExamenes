import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {makeLocalCandidate} from './propose-local-lemma-index.mjs';
import {readApprovedIndex,writeIndexCandidate} from './lemma-index-maintenance.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const patch=JSON.parse(await readFile(join(root,'data/lemmas/local-curricular-reconciliation-20261210.json'),'utf8'));
const baseline=await readApprovedIndex();
const candidate=await makeLocalCandidate(patch);
assert.deepEqual(candidate.rows,baseline.data.rows);
const expected=structuredClone(baseline.data.vocabulary);
for(const x of patch.decisions){
 const slot=expected.lat[x.lemma][x.course];
 slot.units=[...slot.units,...x.add].sort((a,b)=>a.localeCompare(b,'es',{numeric:true}));
}
assert.deepEqual(candidate.vocabulary,expected);
assert.equal(patch.decisions.length,3);
for(const x of patch.decisions)assert.deepEqual(x.add,['UD 3']);
const forbidden=structuredClone(patch);
forbidden.decisions[0].add=['UD 11'];
await assert.rejects(makeLocalCandidate(forbidden),/Unidad de reserva/);
const wrong=structuredClone(patch);
wrong.baselineSha256='0'.repeat(64);
await assert.rejects(makeLocalCandidate(wrong),/índice aprobado/);
const scratch=await mkdtemp(join(tmpdir(),'lemma-local-candidate-'));
try{
 const output=join(scratch,'proposal');
 await writeIndexCandidate(output,candidate);
 const report=JSON.parse(await readFile(join(output,'differences.json'),'utf8'));
 assert.deepEqual(report.lat.rowsAdded,[]);
 assert.deepEqual(report.lat.rowsRemoved,[]);
 assert.deepEqual(report.grc.rowsAdded,[]);
 assert.deepEqual(report.grc.rowsRemoved,[]);
 assert.deepEqual(Object.keys(report.lat.vocabulary).sort(),['neque','non','noster']);
 assert.deepEqual(report.grc.vocabulary,{});
 assert.deepEqual((await readApprovedIndex()).bytes,baseline.bytes);
}finally{await rm(scratch,{recursive:true,force:true});}
console.log('Conciliación autónoma: tres adscripciones, ninguna forma ni índice aprobado modificados.');
