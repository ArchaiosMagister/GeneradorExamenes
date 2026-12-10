#!/usr/bin/env node
// Propuestas curriculares a partir del índice local sellado, sin Vocabula.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {resolve,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readApprovedIndex,validateIndex,writeIndexCandidate} from './lemma-index-maintenance.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
export async function makeLocalCandidate(patch,baseRoot=root){
 const {bytes,data:baseline}=await readApprovedIndex(baseRoot);
 const sha=createHash('sha256').update(bytes).digest('hex');
 assert.equal(patch.schema,1);
 assert.equal(patch.baselineSha256,sha,'La propuesta no corresponde al índice aprobado');
 assert.equal(patch.status,'candidate-not-approved');
 assert.equal(patch.kind,'general-curricular-membership-only');
 assert.match(patch.documentSha256,/^[a-f0-9]{64}$/);
 assert.ok(Array.isArray(patch.decisions)&&patch.decisions.length>0);
 const candidate=structuredClone(baseline),seen=new Set();
 for(const x of patch.decisions){
  assert.ok(['lat1','lat4'].includes(x.course),'Curso no autorizado para esta conciliación');
  const signature=x.course+'|'+x.lemma;
  assert.ok(!seen.has(signature),'Propuesta duplicada: '+signature);
  seen.add(signature);
  const slot=candidate.vocabulary.lat[x.lemma]?.[x.course];
  assert.ok(slot,'No crear lemas sin cotejo: '+signature);
  assert.equal(slot.entry,x.entry,'Enunciado histórico divergente');
  assert.deepEqual(slot.units,x.before,'Adscripciones históricas divergentes');
  assert.ok(Array.isArray(x.add)&&x.add.length>0);
  assert.ok(Number.isInteger(x.paragraph)&&x.paragraph>0);
  for(const u of x.add){
   const m=/^UD ([1-9]\d*)$/.exec(u);
   assert.ok(m&&Number(m[1])<=(x.course==='lat4'?8:10),'Unidad de reserva o no acreditada: '+u);
   assert.ok(!slot.units.includes(u),'Adscripción ya existente: '+signature);
   slot.units.push(u);
  }
  slot.units.sort((a,b)=>a.localeCompare(b,'es',{numeric:true}));
 }
 // La procedencia histórica no se sustituye: se añade el expediente local.
 candidate.source.localCurricularReconciliation={
  kind:patch.kind,baselineSha256:sha,documentSha256:patch.documentSha256,
  decisions:patch.decisions.length,status:patch.status
 };
 assert.deepEqual(candidate.rows,baseline.rows,'No modificar ninguna forma');
 assert.deepEqual(candidate.counts,baseline.counts,'No modificar recuentos morfológicos');
 assert.deepEqual(candidate.extensions,baseline.extensions,'No alterar auditorías');
 await validateIndex(candidate,baseRoot);
 return candidate;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const {values}=parseArgs({options:{patch:{type:'string'},output:{type:'string'}}});
 if(!values.patch||!values.output)throw Error('Uso: node scripts/propose-local-lemma-index.mjs --patch expediente.json --output directorio-nuevo');
 const patch=JSON.parse(await readFile(resolve(values.patch),'utf8'));
 const candidate=await makeLocalCandidate(patch);
 await writeIndexCandidate(values.output,candidate);
}
