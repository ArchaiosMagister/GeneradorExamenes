import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readApprovedIndex,validateApprovedIndex,validateIndex,writeIndexCandidate} from './lemma-index-maintenance.mjs';

const manifest=JSON.parse(await readFile(new URL('../data/lemmas/teacher-forms.manifest.json',import.meta.url),'utf8'));
const {bytes,data}=await readApprovedIndex();
const candidate=structuredClone(data);
const original=candidate.vocabulary.lat.amo.lat1.units.slice();
candidate.vocabulary.lat.amo.lat1.units=['UD 14'];
const altered=Buffer.from(JSON.stringify(candidate)+'\n');
await validateIndex(candidate);
await assert.rejects(validateApprovedIndex(altered,manifest),/SHA-256 del índice distinto del manifiesto/);
const sha256=createHash('sha256').update(altered).digest('hex');
await assert.rejects(validateApprovedIndex(altered,{...manifest,sha256}),/revisión autorizada/);
await assert.rejects(validateApprovedIndex(bytes,{
 ...manifest,source:{...manifest.source,revision:'0'.repeat(40)}
}),/Procedencia incoherente/);

const falsified=structuredClone(data);
falsified.rows.lat.find(row=>row[3]===5)[1]='formaapocrifa';
await assert.rejects(validateIndex(falsified),/Lecturas cotejadas divergentes/);

const temp=await mkdtemp(join(tmpdir(),'examina-lemma-check-'));
try{
 const output=join(temp,'candidate');
 await writeIndexCandidate(output,candidate);
 const report=JSON.parse(await readFile(join(output,'differences.json'),'utf8'));
 assert.equal(report.baselineSha256,manifest.sha256);
 assert.equal(report.candidateSha256,sha256);
 assert.deepEqual(report.lat.vocabulary.amo.before.lat1.units,original);
 assert.deepEqual(report.lat.vocabulary.amo.after.lat1.units,['UD 14']);
 assert.deepEqual(await readFile(join(output,manifest.file)),altered);
 await assert.rejects(writeIndexCandidate(output,data),{code:'EEXIST'});
 assert.deepEqual((await readApprovedIndex()).bytes,bytes);
}finally{
 await rm(temp,{recursive:true,force:true});
}
console.log('Integridad del índice: el sello recalculado no autoriza cambios y la reconstrucción escribe por separado.');
