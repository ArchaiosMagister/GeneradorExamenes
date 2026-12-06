/* Prueba de regresión del generador con diez frases latinas originales. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const ctx={window:{},document:{readyState:'loading',addEventListener(){}}};
for(const file of ['lexicon-valenciano.js','offline-lemmas.js','vocabulary-generator.js'])
 vm.runInNewContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});
const api=ctx.window.ExaminaVocabulary;
const dataset=JSON.parse(fs.readFileSync(path.join(root,'data/lemmas/teacher-forms.json'),'utf8'));
const corpus=JSON.parse(fs.readFileSync(path.join(root,'tests/latin-vocabulary-sentences.json'),'utf8'));
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const start=html.indexOf('let vocab=')+10;
assert.ok(start>10,'No se encuentra el banco docente');
const bank=JSON.parse(html.slice(start,html.indexOf(';',start)));
for(const m of html.matchAll(/vocab\.push\(\.\.\.(\[.*\])\);/g))bank.push(...JSON.parse(m[1]));
const latin=bank.filter(row=>!row.course||row.course==='latin1');
assert.equal(corpus.sentences.length,10);
const analyzed=corpus.sentences.map((text,i)=>({title:'UD'+(i+1),text,mode:'complete',
 rows:api.analyze(dataset,text,'lat1',latin),analyzed:true}));
let total=0,documented=0,unknown=[];
for(const [i,u] of analyzed.entries()){
 assert.ok(u.rows.length>=3,'La frase '+(i+1)+' no se ha tokenizado');
 total+=u.rows.length;
 documented+=u.rows.filter(r=>r.status==='documented').length;
 const unresolved=u.rows.filter(r=>r.status!=='documented');
 unknown.push(...unresolved.map(r=>({sentence:i+1,form:r.form,status:r.status,candidates:r.candidates.map(c=>c.entry)})));
 console.log('Frase '+(i+1)+': '+u.text+' -> '+u.rows.map(r=>r.form+'='+r.entry+' ('+r.status+')').join(' | '));
}
const coverage=Number((100*documented/total).toFixed(1));
console.log('Cobertura de las diez frases: '+documented+'/'+total+' ('+coverage+' %); incidencias: '+JSON.stringify(unknown));
const all=analyzed.flatMap(u=>u.rows);
for(const w of ['ab','ad','in','de','per','et']){
 const found=all.find(r=>r.form.toLowerCase()===w);
 assert.equal(found?.status,'documented','Invariable sin reconocimiento: '+w);
 assert.ok(found.entry&&found.meaning,'Enunciado/glosa ausente para '+w);
}
const external=!!dataset.source.readers;
assert.ok(coverage>=95,'Cobertura insuficiente con las conjugaciones latinas escolares: '+coverage+' %');
const withPreposition=api.analyze(dataset,'de vita','lat1',latin);
if(external)assert.equal(withPreposition.find(x=>x.form==='vita')?.status,'documented',
 'El ablativo tras de debe resolver el homógrafo de vita/vito');
const withoutContext=api.analyze(dataset,'vita','lat1',latin);
if(external)assert.equal(withoutContext[0].status,'review',
 'Sin contexto vita sigue siendo homógrafa; no se debe adivinar');
assert.ok(!unknown.some(x=>x.status==='unknown'),'Queda una forma escolar completamente desconocida');
// Evitar que una conjugación irregular o un lema sin clase explícita
// reciba falsas flexiones del motor regular.
const independent={rows:{lat:[],grc:[]},vocabulary:{lat:{},grc:{}}};
const paradigms=[{entry:'laudo, laudavi, laudatum (1ª)',meaning:'alabar'},
 {entry:'facio, feci, factum (mx.)',meaning:'hacer'},
 {entry:'fero, tuli, latum (irr.)',meaning:'llevar'}];
assert.equal(api.analyze(independent,'laudant','lat1',paradigms)[0].status,'documented');
assert.equal(api.analyze(independent,'faciunt','lat1',paradigms)[0].status,'documented');
assert.notEqual(api.analyze(independent,'ferunt','lat1',paradigms)[0].status,'documented',
 'No generar presentes de un verbo irregular por analogía');
const project={course:'lat1',lang:'es',count:10,units:analyzed};
const xml=api.documentXml(project);
assert.match(xml,/Vocabulario por unidades de Latín I/);
assert.match(xml,/<w:smallCaps\/>/);
assert.match(xml,/<w:sz w:val="28"/);
assert.match(xml,/<w:top w:val="single" w:sz="4"/);
assert.match(xml,/<w:cols w:num="1"/);
assert.doesNotMatch(xml,/<w:cols w:num="2"/);
assert.match(xml,/<w:i\/>[^]*puella/i);
assert.match(xml,/UD10/);
assert.equal((xml.match(/<w:sectPr>/g)||[]).length,1);
project.lang='va';
const vaXml=api.documentXml(project);
assert.match(vaXml,/Vocabulario por unidades de Latín I/);
assert.match(vaXml,/des de|davant de|hui|per/,'La glosa valenciana de invariables debe exportarse');
console.log('Corpus latino y Word castellano/valenciano: validación superada.');

 // Cobertura local del glosario: todas las frases aprobadas, sin red.
 // No certifica la lectura contextual de las formas ambiguas.
 for(const [course,code,expected] of [['latin1','lat1',750],['latin4','lat4',200],['greek1','gr1',350]]){
  const approved=JSON.parse(fs.readFileSync(path.join(root,'data/'+course+'-sentences.json'),'utf8')).filter(row=>row.approved===true);
  assert.equal(approved.length,expected);
  const shared=bank.filter(row=>code==='gr1'?row.course==='greek1':!row.course||['latin1','latin4'].includes(row.course));
  const rawRows=api.analyze(dataset,approved.map(row=>row.text).join('\n'),code,shared,{contextual:true,sentenceGlossary:true});
  // Las 500 nuevas frases tienen glosas editoriales de contexto, no
  // entradas en el índice morfológico. Probar la ruta real de la web:
  // texto íntegro de examen, sin conceder una lectura a otros textos.
  let rows=rawRows;
  if(course==='latin1'){
   const contextCode=html.slice(html.indexOf('function reviewGlossContext('),html.indexOf('function analyzeExamVocabulary('));
   const contexts=new Function('sentences','course','approvedSentenceBank','approvedReviewSentenceBank','reviewSentenceGlosses','sentenceDocumentType',contextCode+';return reviewGlossContext(sentences,course);')(approved,course,approved,[],{},()=> 'exam');
   const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[æÆ]/g,'ae').replace(/[œŒ]/g,'oe').replace(/[᾽’']/g,'').toLowerCase().replace(/[^a-zα-ω\u0370-\u03ff\u1f00-\u1fff]/g,'');
   const applied=new Map();
   const apply=new Function('row','context','course','normLex','glossType','reviewGlossRows','examGlossIdentity',contextCode+';return applyReviewGloss(row,context,course);');
   rows=rawRows.map(row=>apply(row,contexts.get(row.context),course,norm,e=>api.classifyVocabularyEntry(e,code),applied,(c,id)=>c+'|'+id));
   // Las frases originales siguen teniendo que resolverse sin el respaldo nuevo.
   const original=approved.filter(row=>Number(row.id.split('.')[1])<=25);
   assert.equal(original.length,250);
   const legacy=api.analyze(dataset,original.map(row=>row.text).join('\n'),code,shared,{contextual:true,sentenceGlossary:true});
   assert.equal(legacy.filter(row=>row.status==='unknown').length,0,'Regresión del banco original');
  }
  assert.equal(rows.filter(row=>row.status==='unknown').length,0,course+': '+rows.filter(row=>row.status==='unknown').map(row=>row.form).join(', '));
  console.log(course+': '+approved.length+' oraciones, '+rows.length+' palabras, '+rows.filter(row=>row.status==='review').length+' lecturas por revisar');
 }
 const options={contextual:true,sentenceGlossary:true};
 const glossaryRows=api.analyze(dataset,'Periculis petiverat petivit pericula amicæ.', 'lat1',latin,options);
 for(const [form,lemma] of [['Periculis','periculum'],['petiverat','peto'],['petivit','peto'],['pericula','periculum']]){
  const row=glossaryRows.find(row=>row.form===form);
  assert.equal(row?.status,'documented',form);
  assert.equal(row.lemma,lemma,form);
  assert.ok(row.meaning,form);
  assert.ok(api.localizedVocabularyGloss(row,'lat1','va').ready,form+' en valenciano');
 }
 assert.equal(glossaryRows.find(row=>row.form==='amicæ').status,'review','No elegir entre amica y amicus sin contexto');
 assert.equal(api.analyze(independent,'periculis','lat1',[],{contextual:true})[0].status,'unknown','El respaldo del glosario no debe invadir otros motores');
 console.log('Cobertura de oraciones y regresión de periculis/petiverat superadas.');
