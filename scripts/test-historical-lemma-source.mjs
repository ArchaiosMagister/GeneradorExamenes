import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {loadHistoricalLemmaSource} from './historical-lemma-source.mjs';
import {readApprovedIndex,validateIndex} from './lemma-index-maintenance.mjs';
const source=loadHistoricalLemmaSource();
assert.equal(source.manifest.files.length,46);
assert.equal(source.manifest.bytes,1035004);
assert(source.readSource('data.js').includes('window.VOCAB='));
assert.throws(()=>source.readSource('../README.md'),/ajeno/);
const manifest=JSON.parse(source.readSource('data/unimorph-syllabus/manifest.json'));
assert.equal(manifest.languages.lat.source_commit,'050924c9f013e6aba4d7c87be243a1d79b6c5b10');
assert.equal(manifest.languages.grc.source_commit,'7f4a58df733726c75c1355dd3a038e950d5e308f');
const approved=await readApprovedIndex();
assert.equal(source.revision,approved.data.source.revision);
const temp=await mkdtemp(join(tmpdir(),'examina-historical-source-'));
try{
 const output=join(temp,'candidate');
 execFileSync(process.execPath,['scripts/build-lemma-index.mjs','--output',output],{cwd:new URL('../',import.meta.url),encoding:'utf8',timeout:120000});
 const candidate=JSON.parse(await readFile(join(output,'teacher-forms.json'),'utf8'));
 assert.equal(candidate.source.revision,source.revision);
 await validateIndex(candidate);
 assert.deepEqual((await readApprovedIndex()).bytes,approved.bytes);
}finally{await rm(temp,{recursive:true,force:true})}
console.log('Instantánea histórica: 46 blobs verificados, candidato local y original intacto.');
