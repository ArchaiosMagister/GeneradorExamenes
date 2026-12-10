// Fuente de mantenimiento local, nunca incluida en GitHub Pages.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,lstatSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../sources/',import.meta.url));
const dir=join(root,'vocabula-historical');
const expectedManifest='15eecd19ad9b925d5768e08678b559537e2df97c';
const gitBlob=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
function filesIn(directory,prefix=''){
 return readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
  const name=prefix+entry.name;
  if(entry.isDirectory())return filesIn(join(directory,entry.name),name+'/');
  assert(entry.isFile(),'Elemento no regular: '+name);
  return [name];
 });
}
export function loadHistoricalLemmaSource(){
 const bytes=readFileSync(join(root,'vocabula-historical.snapshot.json'));
 assert.equal(gitBlob(bytes),expectedManifest,'Manifiesto histórico no autorizado');
 const manifest=JSON.parse(bytes.toString('utf8'));
 assert.equal(manifest.schema,1);
 assert.equal(manifest.repository,'ArchaiosMagister/VocabulaLatinaGraecaque');
 assert.equal(manifest.revision,'8f1a7a3985e0bb60231d83daa85e422868c97683');
 assert.equal(manifest.originalTree,'954d6ed379fbc27c8450071bda600d9d9206c1c8');
 assert.equal(manifest.files.length,46);
 const cache=new Map();
 let total=0;
 for(const {path,sha,bytes:size} of manifest.files){
  assert.match(path,/^(?:data\.js|gramatica-(?:paradigmas|latin-imperfectos|griego-ampliacion)\.js|data\/unimorph-syllabus\/(?:manifest\.json|LICENSE-DATA\.md|(?:lat|grc)\/part-\d{2}\.json))$/);
  assert(!cache.has(path),'Ruta histórica duplicada');
  const source=join(dir,path);
  assert(lstatSync(source).isFile(),'Fuente no regular: '+path);
  const buffer=readFileSync(source);
  assert.equal(buffer.length,size,'Tamaño histórico incorrecto: '+path);
  assert.equal(gitBlob(buffer),sha,'Blob histórico incorrecto: '+path);
  cache.set(path,buffer.toString('utf8'));
  total+=size;
 }
 assert.equal(total,manifest.bytes);
 assert.deepEqual(filesIn(dir).sort(),[...cache.keys()].sort(),'Ficheros históricos inesperados');
 return {repository:manifest.repository,revision:manifest.revision,manifest,
  readSource(name){assert(cache.has(name),'Fichero ajeno a la instantánea: '+name);return cache.get(name)}};
}
