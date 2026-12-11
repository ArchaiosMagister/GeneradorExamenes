'use strict';
// Auditoría de los documentos de vocabulario exigible y los paradigmas latinos
// (perfectum, imperfecto, futuro), sin convertir inferencias en flexiones verificadas.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=pathName=>fs.readFileSync(path.join(root,pathName),'utf8');
const ctx={window:{},document:{readyState:'loading',addEventListener(){}}};
vm.runInNewContext(read('required-latin-units.js'),ctx);
for(const file of ['offline-lemmas.js','vocabulary-generator.js'])
 vm.runInNewContext(read(file),ctx,{filename:file});
const source=JSON.parse(JSON.stringify(ctx.window.ExaminaRequiredLatinUnits));
const engine=ctx.window.ExaminaVocabulary;
const data=JSON.parse(read('data/lemmas/teacher-forms.json'));
assert.equal(source.schema,1);
const html=read('index.html'),marker='let vocab=';
const start=html.indexOf(marker)+marker.length;
assert(start>=marker.length,'El banco docente no está integrado');
const bank=JSON.parse(html.slice(start,html.indexOf(';',start)));
for(const found of html.matchAll(/vocab\.push\(\.\.\.(\[.*\])\);/g))
 bank.push(...JSON.parse(found[1]));
const perCourse={latin1:bank.filter(x=>(x.course||'latin1')==='latin1'),
 latin4:bank.filter(x=>x.course==='latin4')};
const expectedCounts={latin1:117,latin4:127,greek1:172};
const expectedUnits={
 latin1:{UD1:23,UD2:18,UD3:12,UD4:21,UD5:19,UD6:9,UD7:15},
 latin4:{UD1:14,UD2:19,UD3:17,UD4:17,UD5:17,UD6:7,UD7:13,'UD8–9':17,UD10:6},
 greek1:{'Básicas':11,Preposiciones:11,'UDs 1–4':29,UD5:39,'UDs 6–7':28,UD8:30,UD9:14,UD10:10}
};
const normal=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'')
 .replace(/æ/g,'ae').replace(/œ/g,'oe').toLowerCase();
const normalizedLemma=value=>normal(value).replace(/v/g,'u');
const keyOf=entry=>normal(entry.split(',')[0].replace(/\s*\([^)]*\).*/u,'').trim());
for(const [course,units] of Object.entries(expectedUnits)){
 assert.deepEqual(Object.fromEntries(Object.entries(source.courses[course]).map(([u,a])=>[u,a.length])),units);
 assert.equal(source.rows.filter(row=>row.course===course).length,expectedCounts[course]);
 for(const [unit,entries] of Object.entries(source.courses[course])){
  const rows=source.rows.filter(row=>row.course===course&&row.unit===unit);
  assert.deepEqual(rows.map(row=>row.entry),entries);
  assert(rows.every(row=>row.meaning.trim()));
 }
}
const listed=(course,lemma,limit)=>source.rows.some(row=>row.course===course&&keyOf(row.entry).replace(/ς/gu,'σ')===lemma.replace(/ς/gu,'σ')&&
 (row.unit==='Básicas'?0:row.unit==='Preposiciones'?4:Math.max(...row.unit.match(/\d+/g).map(Number)))<=limit);
for(const lemma of ['bos','probus','rex','civis','corpus','silva','peto','porta'])assert(!listed('latin1',lemma,4),lemma);
for(const lemma of ['dux','consul','miles','hostis','urbs','castra','vinco'])assert(listed('latin1',lemma,4),lemma);
for(const lemma of ['civis','corpus','silva'])assert(listed('latin1',lemma,6),lemma);
assert(!listed('latin4','adventus',8)&&listed('latin4','adventus',9));
assert(!listed('greek1','δουλος',3)&&listed('greek1','δουλος',4));
assert(!source.courses.latin1.UD8&&!source.courses.latin1.UD9&&!source.courses.latin1.UD10);
assert.equal(perCourse.latin1.length,1106,'El banco general debe conservarse íntegro');
assert.equal(perCourse.latin4.length,541,'El banco general debe conservarse íntegro');
const api=ctx.window.ExaminaRequiredLatinUnits;
const old=[{course:'latin1',unit:'UD4',entry:'bos, bovis (m.)',key:'bos'}];
const map=new Map([['examina_required_v9',JSON.stringify(old)]]);
const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
const migrated=api.initialize(old,storage,keyOf);
assert.equal(migrated.rows.length,416);
assert.equal(migrated.persisted,true);
assert.deepEqual(JSON.parse(map.get(api.backupKey)),old);
assert(!migrated.rows.some(row=>row.course==='latin1'&&row.key==='bos'));
assert.equal(api.initialize([],storage,keyOf).rows.length,0,'No repoblar lista vaciada');
const custom=[{course:'latin1',unit:'UD4',entry:'bos, bovis (m.)',key:'bos'}];
assert.equal(api.initialize(custom,storage,keyOf).rows,custom,'Conservar ediciones posteriores');
const blocked=api.initialize(old,{getItem:k=>k==='examina_required_v9'?JSON.stringify(old):null,
 setItem(){throw Error('quota')}},keyOf);
assert.equal(blocked.rows,old,'No reemplazar si no se puede conservar la copia');
assert.equal(blocked.persisted,false);
assert(html.includes('requiredSource.initialize'),'Falta migración única');
assert(html.includes('latinRequiredStart'),'Falta umbral de bloque exigible');
assert(read('sw.js').includes('required-latin-units.js'),'La PWA debe funcionar sin red');
assert(read('scripts/build-offline.mjs').includes("const requiredLatinExternal"),
 'El HTML único debe llevar las listas docentes');
assert(read('scripts/pack-site.sh').includes('required-latin-units.js'),
 'GitHub Pages debe publicar el recurso');

// Probar realmente la lematización, con enunciados originales de los bancos.
const cases=[
 ['latin1','amaverunt','amo','perfecto de 3.ª plural'],
 ['latin1','amavisse','amo','infinitivo de perfecto'],
 ['latin1','amaverat','amo','pluscuamperfecto'],
 ['latin1','amabamus','amo','imperfecto'],
 ['latin1','amabo','amo','futuro'],
 ['latin1','duxerunt','duco','perfecto en -x-'],
 ['latin1','dixerant','dico','pluscuamperfecto en -x-'],
 ['latin1','miserunt','mitto','perfecto en -s-'],
 ['latin1','scripserunt','scribo','perfecto en -ps-'],
 ['latin1','vicerunt','vinco','perfecto en -c-'],
 ['latin1','solverunt','solvo','perfecto explícito con conjugación mal anotada'],
 ['latin1','vixerunt','vivo','perfecto explícito con conjugación mal anotada'],
 ['latin1','fuerant','sum','pluscuamperfecto irregular'],
 ['latin4','laudaverunt','laudo','perfecto de 1.ª'],
 ['latin4','pugnaverat','pugno','pluscuamperfecto de 1.ª'],
 ['latin4','fecerunt','facio','perfecto mixto'],
 ['latin4','habuerunt','habeo','perfecto de 2.ª'],
 ['latin4','duxerunt','duco','perfecto de 3.ª'],
 ['latin4','ducebant','duco','imperfecto de 3.ª'],
 ['latin4','legebant','lego','imperfecto de 3.ª'],
 ['latin4','fuerunt','sum','perfecto irregular']
];
for(const [course,form,lemma,desc] of cases){
 const row=engine.analyze(data,form,course==='latin1'?'lat1':'lat4',perCourse[course],{contextual:true})[0];
 assert(row,course+' '+form+': no se produjo un análisis');
 assert(row.candidates.some(x=>normalizedLemma(x.lemma)===normalizedLemma(lemma)),
  course+' '+form+' ('+desc+'): no se localizó el lema '+lemma+
  '; propuestas: '+row.candidates.map(x=>x.lemma).join(', '));
}
// Auditoría adicional de todos los enunciados latinos que citan expresamente
// un perfecto en -i; sin prometer que una forma homógrafa tenga lectura única.
let verbHeads=0,supported=0,absent=[];
for(const [course,items] of Object.entries(perCourse)){
 const seen=new Set();
 for(const row of items){
  const fields=row.entry.split(',').map(x=>normal(x).replace(/\([^)]*\)/g,'').trim());
  if(fields.length<3||!/\((?:1ª|2ª|3ª|4ª|mx\.)\)/u.test(row.entry))continue;
  const perf=fields[1],lemma=fields[0];
  if(!/^[a-z]+i$/.test(perf)||perf.length<3||seen.has(lemma))continue;
  seen.add(lemma);verbHeads++;
  const form=perf.slice(0,-1)+'erunt';
  const result=engine.analyze(data,form,course==='latin1'?'lat1':'lat4',items,{contextual:true})[0];
  if(result?.candidates.some(x=>normalizedLemma(x.lemma)===normalizedLemma(lemma)))supported++;
  else absent.push(course+': '+row.entry+' → '+form);
 }
}
assert(verbHeads>=100,'No se han auditado suficientes paradigmas completos');
if(absent.length)console.log('Perfectos docentes aún sin candidato automático:',absent);
assert.equal(supported,verbHeads,
 'No se recuperan todos los perfectos docentes con tema explícito: '+supported+'/'+verbHeads+
 ' pendientes: '+absent.slice(0,20).join('; '));
// No añadir filas al índice verificado por el simple hecho de que el documento
// incluye el tema de perfecto; las flexiones extrapoladas se distinguen por origen.
assert(data.rows.lat.some(row=>row[3]===2),'Debe preservarse la categoría de propuestas');
console.log('Exigible latín:',expectedCounts,
 ' | formas de perfecto derivables:',supported+'/'+verbHeads,
 ' | pendientes:',absent.length);

const exported=api.wordFiles(source.rows,'latin1');
assert.equal(exported.count,117);
assert.equal(exported.missing,0);
const document=exported.files.find(([path])=>path==='word/document.xml')[1];
assert(document.includes('Palatino')===false,'Tipografía en styles.xml');
assert(document.includes('w:num="2"')&&document.includes('w:num="1"'));
assert(document.includes('w:w="11906"')&&document.includes('w:left="1701"'));
assert(document.includes('ambulo, ambulavi, ambulatum')&&!document.includes('mercātŏr'));
assert(!document.includes('(m.)</w:t></w:r><w:r><w:rPr></w:rPr><w:t xml:space="preserve">: ‘marinero’'));
assert(exported.files.some(([path])=>path==='word/footer1.xml'));
assert.equal(api.wordFiles(source.rows,'latin4',{includeReserve:true}).count,127);
assert.equal(api.wordFiles(source.rows,'latin4').count,104);
assert.equal(api.wordFiles(source.rows,'greek1').count,172);
const greekDoc=api.wordFiles(source.rows,'greek1').files.find(([path])=>path==='word/document.xml')[1];
assert(!greekDoc.includes('<w:i/>'));
assert(api.programmedUnits('latin1').includes('UD8'));
assert(api.programmedUnits('greek1').includes('UDs 1–4'));
assert(!api.programmedUnits('greek1').includes('Banco general'));
