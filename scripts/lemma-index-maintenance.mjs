import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot=fileURLToPath(new URL('../',import.meta.url));
const file='teacher-forms.json';
// Ancla independiente del manifiesto. Aprobar otra versión exige revisar
// el candidato y actualizar expresamente esta referencia en el código.
const approved={
 sha256:'a16f6d70c26862175ed34955df9ab9fc66f7b29fb5651a0673d0c003f9039034',
 baselineCommit:'89b219ce09ee9fff027545f17779e756071c20a5'
};
const languages=['lat','grc'];
const courses={lat:['lat1','lat4'],grc:['gr1']};
const sourceLabels=['unimorph','docente','modelo','lema','wikcionario','contrastado'];
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const readData=async (root,name)=>JSON.parse(await readFile(join(root,'data/lemmas',name),'utf8'));
const rowKey=row=>JSON.stringify(row);
const dictionary=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const nonempty=value=>typeof value==='string'&&value.trim().length>0;

export async function validateIndex(data,root=projectRoot){
 assert.equal(data.schema,1,'Esquema de índice incompatible');
 assert.equal(data.kind,'referencia-lematizacion-no-calificacion');
 assert(nonempty(data.scope)&&dictionary(data.source)&&dictionary(data.extensions),'Metadatos incompletos');
 const overrides=await readData(root,'verified-overrides.json');
 assert.equal(overrides.schema,1);
 assert.equal(overrides.sourceCode,5);
 const references=overrides.paradigms.flatMap(({lang,lemma,reference,blocks})=>[
  {lang,lemma,reference},
  ...blocks.filter(block=>block.reference).map(block=>({lang,lemma,tags:block.tags,reference:block.reference}))
 ]);
 references.push(...overrides.singleForms.map(({lang,lemma,form,reference})=>({lang,lemma,form,reference})));
 assert.deepEqual(data.source.externalVerification,references,'Referencias de las lecturas cotejadas divergentes');
 for(const correction of overrides.entryCorrections){
  assert.equal(data.vocabulary[correction.lang]?.[correction.lemma]?.[correction.course]?.entry,
   correction.to,'Enunciado cotejado incorrecto: '+correction.lemma);
 }
 for(const lang of languages){
  const words=data.vocabulary[lang],rows=data.rows[lang];
  assert(dictionary(words)&&Array.isArray(rows),'Falta el índice de '+lang);
  for(const [lemma,records] of Object.entries(words)){
   assert(nonempty(lemma)&&dictionary(records)&&Object.keys(records).length,'Lema inválido en '+lang);
   for(const [course,record] of Object.entries(records)){
    assert(courses[lang].includes(course)&&nonempty(record?.entry)&&Array.isArray(record.units)&&
     record.units.every(unit=>/^UD\s+[1-9]\d*(?:[–-][1-9]\d*)?$/u.test(unit))&&
     new Set(record.units).size===record.units.length,'Ficha curricular inválida: '+lang+'/'+lemma);
   }
  }
  const seen=new Set(),verified=new Set(),counts=Array(8).fill(0);
  for(const row of rows){
   assert(Array.isArray(row)&&row.length===4,'Fila inválida en '+lang);
   const [lemma,form,tags,source]=row;
   assert(Object.hasOwn(words,lemma)&&nonempty(form)&&nonempty(tags)&&Number.isInteger(source)&&
    source>=0&&source<=7,'Lectura inválida: '+rowKey(row));
   assert((source===3)===(tags==='LEX;ENTRY')&&(source!==3||form===lemma),'Cita inválida: '+lemma);
   assert(source!==4||(lang==='grc'&&/^(N|ADJ);/.test(tags)),'Candidatura impropia: '+lemma);
   assert(source!==6||lang==='lat','Fuente Collatinus incompatible: '+lemma);
   assert(source!==7||lang==='grc','Fuente Eulexis incompatible: '+lemma);
   const key=rowKey(row);
   assert(!seen.has(key),'Lectura duplicada: '+key);
   seen.add(key);
   counts[source]++;
   if(source===5)verified.add(key);
  }
  for(const [code,label] of sourceLabels.entries()){
   assert.equal(counts[code],data.counts[lang]?.[label]??0,'Recuento incoherente: '+lang+'/'+label);
  }
  assert.equal(counts[3],data.extensions.citation_only[lang],'Recuento de citas incoherente: '+lang);
  assert.equal(counts[lang==='lat'?6:7],data.extensions.readerEnrichment?.counts?.[lang]??0,
   'Recuento de lectores incoherente: '+lang);
  const expected=overrides.singleForms.filter(r=>r.lang===lang).map(r=>[r.lemma,r.form,r.tags,5]);
  for(const paradigm of overrides.paradigms.filter(r=>r.lang===lang)){
   for(const block of paradigm.blocks){
    block.forms.forEach((form,i)=>expected.push([
     paradigm.lemma,form,block.tags+';'+(i%3+1)+';'+(i<3?'SG':'PL'),5
    ]));
   }
  }
  assert.deepEqual(verified,new Set(expected.map(rowKey)),'Lecturas cotejadas divergentes en '+lang);
 }
}

export async function validateApprovedIndex(bytes,manifest,root=projectRoot){
 assert.equal(manifest.schema,1,'Esquema de manifiesto incompatible');
 assert.equal(manifest.file,file,'Archivo de índice inesperado');
 assert.equal(manifest.baselineCommit,approved.baselineCommit,'Revisión de custodia no autorizada');
 const digest=sha256(bytes);
 assert.equal(digest,manifest.sha256,'SHA-256 del índice distinto del manifiesto');
 assert.equal(digest,approved.sha256,'El índice difiere de la revisión autorizada');
 const data=JSON.parse(bytes.toString('utf8'));
 for(const field of ['repository','revision','unimorph']){
  assert.deepEqual(manifest.source[field],data.source[field],'Procedencia incoherente: '+field);
 }
 for(const evidence of manifest.source.localEvidence){
  assert.match(evidence,/^[a-z0-9-]+\.json$/,'Ruta de expediente inválida');
  await readData(root,evidence);
 }
 await validateIndex(data,root);
 return data;
}

export async function readApprovedIndex(root=projectRoot){
 const [bytes,manifest]=await Promise.all([
  readFile(join(root,'data/lemmas',file)),readData(root,'teacher-forms.manifest.json')
 ]);
 return {bytes,data:await validateApprovedIndex(bytes,manifest,root)};
}

function differences(before,after){
 const changes={};
 for(const lang of languages){
  const aRows=new Set(before.rows[lang].map(rowKey)),bRows=new Set(after.rows[lang].map(rowKey));
  const aWords=before.vocabulary[lang],bWords=after.vocabulary[lang];
  changes[lang]={
   rowsAdded:after.rows[lang].filter(row=>!aRows.has(rowKey(row))),
   rowsRemoved:before.rows[lang].filter(row=>!bRows.has(rowKey(row))),
   vocabulary:Object.fromEntries([...new Set([...Object.keys(aWords),...Object.keys(bWords)])]
    .filter(lemma=>JSON.stringify(aWords[lemma])!==JSON.stringify(bWords[lemma]))
    .map(lemma=>[lemma,{before:aWords[lemma]??null,after:bWords[lemma]??null}]))
  };
 }
 const metadata=({rows,vocabulary,...rest})=>rest;
 return {...changes,metadataBefore:metadata(before),metadataAfter:metadata(after)};
}

export async function writeIndexCandidate(output,data){
 const baseline=await readApprovedIndex();
 await validateIndex(data);
 const bytes=JSON.stringify(data)+'\n';
 const directory=resolve(output);
 // mkdir sin recursive exige un destino nuevo y evita sustituir un índice existente.
 await mkdir(directory);
 await writeFile(join(directory,file),bytes,{flag:'wx'});
 await writeFile(join(directory,'differences.json'),JSON.stringify({
  baselineSha256:sha256(baseline.bytes),
  candidateSha256:sha256(bytes),
  ...differences(baseline.data,data)
 },null,2)+'\n',{flag:'wx'});
 console.log('Candidato e informe guardados en '+directory);
}
