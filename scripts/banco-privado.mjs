import fs from 'node:fs';
import assert from 'node:assert/strict';
import {join} from 'node:path';
const [year,input,bank,output,site]=process.argv.slice(2);
assert(['2026-2027','2027-2028'].includes(year));
assert(output && output!==input);
let html=fs.readFileSync(input,'utf8');
assert.equal(html.includes('2027-2028-prep-v1'),year==='2027-2028');
const rows=JSON.parse(fs.readFileSync(bank,'utf8'));
const ids=new Set(),texts=new Set();
for(const r of rows){
 const key=r.text.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/æ/g,'ae').replace(/œ/g,'oe').replace(/ς/g,'σ').replace(/[^\p{L}]/gu,'');
 assert(key&&!texts.has(key)&&!ids.has(r.id)&&r.approved===true,r.id);
 assert(['exam','review'].includes(r.scope)&&Number.isInteger(r.unit)&&r.unit>=1&&r.unit<={latin4:8,latin1:10,greek1:14}[r.course]);
 assert(['ia','propia','docente','externa','libro'].includes(r.origin)&&['B','M','A'].includes(r.difficulty)&&r.tags.length);
 ids.add(r.id);texts.add(key);
}
// El banco distribuido incluye referencias con § y tildes. Conservar sus
// identificadores exactos al leer historiales, ediciones y copias anteriores.
const specialIds=rows.map(r=>r.id).filter(id=>!/^[a-z0-9][a-z0-9._-]{0,119}$/i.test(id));
for(const id of specialIds)assert(/^source-[a-z0-9][a-z0-9._§áéíóúüñ-]{0,112}$/i.test(id),id);
function adaptIds(script){
 const marker="function validId(id){return ";
 assert.equal(script.split(marker).length,2);
 return script.replace(marker,()=>`const publishedSourceIds=new Set(${JSON.stringify(specialIds)});
 function validId(id){return publishedSourceIds.has(id)||`);
}
html=adaptIds(html);
if(site){
 const modulePath=join(site,'sentence-bank.js');
 fs.writeFileSync(modulePath,adaptIds(fs.readFileSync(modulePath,'utf8')));
}
const start=html.indexOf('id="examina-offline-assets" type="application/json">');
const i=html.indexOf('>',start)+1,j=html.indexOf('</script>',i);
assert(start>=0&&j>i);
const data=JSON.parse(html.slice(i,j));
for(const c of ['latin4','latin1','greek1'])for(const scope of ['exam','review']){
 const path=scope==='exam'?'data/'+c+'-sentences.json':'data/review/'+c+'-sentences-draft.json';
 assert(Array.isArray(data[path]));
 data[path]=rows.filter(r=>r.course===c&&r.scope===scope);
 assert(data[path].length);
 if(site)fs.writeFileSync(join(site,path),JSON.stringify(data[path]));
}
function change(a,b){
 assert.equal(html.split(a).length,2,a);
 html=html.replace(a,()=>b);
}
html=html.slice(0,i)+'__BANK_ASSETS__'+html.slice(j);
function applyChanges(){
// Griego completo ya ofrece los pronombres como formas pf-/apf- en análisis.
// No crear el antiguo editor sin pregunta que quedaba debajo de los acordeones.
change('for(const [kind,pair] of Object.entries(labels)){',`for(const [kind,pair] of Object.entries(labels)){
  if(kind==='pronouns'&&!examQuestionAvailable('pronouns'))continue;`);
change('for(const item of alternatives){\n    const verbLabel=',`const pronounOptions=kind==='forms'?document.createElement('optgroup'):null;
   if(pronounOptions)pronounOptions.label=examUiText('Pronombres','Pronoms');
   for(const item of alternatives){
    const verbLabel=`);
change('select.append(new Option(description,item.id));\n   }',`const target=pronounOptions&&/^(pf|apf)-/.test(item.id)?pronounOptions:select;
    target.append(new Option(description,item.id));
   }
   if(pronounOptions?.childElementCount)select.append(pronounOptions);`);
change('const priority=rotating?', 'const curricularPriority=rotating?');
change('const age=rotating?',`// La procedencia se aplica después de dificultad, bloqueos y compatibilidad.
   const priority=curricularPriority+(row.origin==='ia'?0:32);
   const age=rotating?`);
change('function renderRow(row){',`function sourceBadge(row){
 const labels={ia:['IA','IA'],docente:['Material docente','Material docent'],propia:['Elaboración propia','Elaboració pròpia'],libro:['Libro','Llibre'],externa:['Fuente externa','Font externa']};
 const label=tr(...(labels[row.origin]||labels.docente));
 const badge=node('span',label+(row.reference?' · '+row.reference:''),'sentence-bank-meta');
 const [fg,bg]=row.origin==='libro'?['#124783','#e1efff']:['ia','externa'].includes(row.origin)?['#8e2222','#ffe8e8']:['#145436','#e0f6e8'];
 badge.style.cssText='display:inline-block;font-size:12px;padding:2px 6px;border-radius:6px;max-width:100%;overflow-wrap:anywhere;color:'+fg+';background:'+bg;
 badge.title=[row.sourceName, row.locator&&Object.entries(row.locator).map(([k,v])=>k+' '+v).join(' · ')].filter(Boolean).join(' · ');
 return badge;
}
function renderRow(row){`);
change('content.append(text,meta);','content.append(text,sourceBadge(row),meta);');
change("item.append(select,node('span','UD'","item.append(select,sourceBadge(row),node('span','UD'");
change("normalize(row.text+' '+row.tags.join(' '))","normalize([row.text,row.tags.join(' '),row.sourceName,row.reference,row.origin].join(' '))");
change('function buildFinalLexicon(chosen,sentences){',`function buildFinalLexicon(chosen,sentences){
 const result=baseGlossary(chosen,sentences);
 if(currentCourse()!=='latin4'||!chosen?.length||!chosen.every(u=>u==='UD1'))return result;
 const support=new Map();
 const scope=sentenceDocumentType()==='exam'?approvedSentenceBank:approvedReviewSentenceBank;
 for(const {text} of sentences){
  const item=scope.find(r=>r.course==='latin4'&&r.text===text.trim());
  for(const [w,pair] of Object.entries(item?.support||{}))support.set(w,pair[$('lang').value==='va'?1:0]);
 }
 return (support.size?'<p>'+($('lang').value==='va'?'Formes verbals':'Formas verbales')+' · '+[...support].map(([w,t])=>'<i>'+esc(w)+'</i> (‘'+esc(t)+'’)').join(' · ')+'</p>':'')+result;
}
function baseGlossary(chosen,sentences){`);
change('latin1-\\d+\\.\\d+|teacher-', 'latin1-\\d+\\.\\d+|source-[a-zA-Z0-9._-]+|teacher-20261210-[a-zA-Z0-9._-]+|teacher-');
}
applyChanges();
if(!site)for(const key of ['examina_teacher_sentence_bank_v1','examina_latin1_exam_sentence_rotation_v1','examina_sentence_selection_v1'])html=html.replaceAll(key,key+'_'+year.replace('-','_'));
if(!site)html=html.replace(/<h1>(Generador de exámenes|Vocabulario 2027–2028 · Borrador)<\/h1>/,'<h1>Generador · '+year+' · Privado</h1>').replace('Solo cambia el vocabulario exigible. Gramática y banco de la versión de origen.','Banco y vocabulario actualizados. Los demás ejercicios conservan la programación de origen.');
change('__BANK_ASSETS__',JSON.stringify(data).replaceAll('<','\\u003c'));
fs.writeFileSync(output,html);

if(site){
 const index=join(site,'index.html'),ui=join(site,'sentence-bank-ui.js');
 const marker='<!--@@SPLIT_BANK@@-->';
 html=fs.readFileSync(index,'utf8')+marker+fs.readFileSync(ui,'utf8');
 applyChanges();
 const parts=html.split(marker);
 assert.equal(parts.length,2);
 fs.writeFileSync(index,parts[0]);
 fs.writeFileSync(ui,parts[1]);
}
