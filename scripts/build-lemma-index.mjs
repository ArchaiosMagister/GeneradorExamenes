#!/usr/bin/env node
/**
 * Builds an OFFLINE, reference-only lemmatization index for both classical
 * languages using the teacher-vocabulary-sharded UniMorph source.
 * Uses the authenticated historical snapshot in this repository by default.
 * Alternative sources require an explicit, local repository and exact commit.
 * This maintenance command writes a candidate and a report for review.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {proposeRegularLatin} from './regular-latin.mjs';
import {writeIndexCandidate} from './lemma-index-maintenance.mjs';
import {loadHistoricalLemmaSource} from './historical-lemma-source.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const greekCandidatePath=path.join(root,'data/lemmas/greek-nominal-candidates.json');
const verifiedOverridesPath=path.join(root,'data/lemmas/verified-overrides.json');
const greekEditorialPath=path.join(root,'data/lemmas/greek-editorial-decisions.json');
const latinEditorialPath=path.join(root,'data/lemmas/latin-editorial-decisions.json');
const norm=s=>String(s||'').toLowerCase().normalize('NFD')
 .replace(/\u0345/g,'ι').replace(/\p{M}/gu,'').replace(/æ/g,'ae').replace(/œ/g,'oe')
 .replace(/ς/g,'σ').trim();
const head=s=>{const first=String(s||'').split(/[,+(]/)[0].trim().split('/')[0];return first&&!/\s/u.test(first)?({'mуro':'myro','stуlus':'stilus'}[norm(first)]||norm(first)):null};
function arrayLiteral(source,marker){
 const start=source.indexOf(marker);
 if(start===-1)throw Error('Formato inesperado de '+marker);
 const left=source.indexOf('[',start),right=source.lastIndexOf(']');
 if(left<0||right<=left)throw Error('No se encontró el JSON de '+marker);
 return JSON.parse(source.slice(left,right+1));
}
async function main(){
 const {values:{checkout,repository:externalRepo,revision:externalRevision,output}}=parseArgs({
  options:{checkout:{type:'string'},repository:{type:'string'},revision:{type:'string'},output:{type:'string'}}
 });
 if(!output)throw Error('Uso: node scripts/build-lemma-index.mjs --output <directorio nuevo>');
 let repository,commit,readSource;
 if(checkout||externalRepo||externalRevision){
  if(!checkout||!/^[\w.-]+\/[\w.-]+$/.test(externalRepo||'')||!/^[0-9a-f]{40}$/.test(externalRevision||''))
   throw Error('Para otro origen indicar --checkout <repositorio local> --repository <titular/repositorio> --revision <SHA completo>');
  repository=externalRepo;commit=externalRevision;
  const git=(...args)=>execFileSync('git',['-C',checkout,'--no-replace-objects',...args],{
   encoding:'utf8',env:{...process.env,GIT_NO_LAZY_FETCH:'1'},maxBuffer:32*1024*1024
  });
  if(git('rev-parse','--verify',commit+'^{commit}').trim()!==commit)
   throw Error('La revisión debe identificar un commit exacto del repositorio local');
  readSource=name=>git('show',commit+':'+name);
 }else{
  const snapshot=loadHistoricalLemmaSource();
  repository=snapshot.repository;commit=snapshot.revision;readSource=snapshot.readSource;
 }
 const [vocabSource,manifestSource,paradigmSource,latinSource,greekSource]=[
  'data.js','data/unimorph-syllabus/manifest.json','gramatica-paradigmas.js',
  'gramatica-latin-imperfectos.js','gramatica-griego-ampliacion.js'
 ].map(readSource);
 const manifest=JSON.parse(manifestSource);
 const vocabulary=arrayLiteral(vocabSource,'window.VOCAB=');
 const paradigms=[
  ...arrayLiteral(paradigmSource,'window.GRAMMAR_PARADIGMS='),
  ...arrayLiteral(latinSource,'window.GRAMMAR_PARADIGMS.push(...'),
  ...arrayLiteral(greekSource,'window.GRAMMAR_PARADIGMS.push(...')
 ];
 const overrides=JSON.parse(await fs.readFile(verifiedOverridesPath,'utf8'));
 if(overrides.schema!==1||overrides.sourceCode!==5||!Array.isArray(overrides.entryCorrections)||!Array.isArray(overrides.paradigms)||
    !Array.isArray(overrides.singleForms))
  throw Error('Listado de formas contrastadas inválido');
 const catalog={lat:{},grc:{}};
 for(const entry of vocabulary){
  const lang=entry.subject==='gr1'?'grc':['lat1','lat4'].includes(entry.subject)?'lat':null;
  if(!lang)continue;
  const lemma=head(entry.form);
  if(!lemma)continue;
  const record=catalog[lang][lemma]||(catalog[lang][lemma]={});
  if(!record[entry.subject])record[entry.subject]={entry:entry.form,units:[]};
  const dst=record[entry.subject].units;
  for(const unit of entry.units||[]){
   if(!/^UD\s*[1-9]/.test(String(unit)))continue;
   if(!dst.includes(unit))dst.push(unit);
  }
 }
 // Las correcciones aprobadas se mantienen separadas del repositorio fuente
 // para que reconstruir el índice no vuelva a introducir las erratas.
 for(const item of overrides.entryCorrections){
  const slot=catalog[item.lang]?.[item.lemma]?.[item.course];
  if(!slot||![item.from,item.to].includes(slot.entry))throw Error('Corrección sin entrada reconocible: '+item.lemma);
  slot.entry=item.to;
 }
 // Las decisiones docentes cambian el lema y el enunciado, nunca
 // autentican por sí solas las formas de un paradigma latino.
 const latinEditorial=JSON.parse(await fs.readFile(latinEditorialPath,'utf8'));
 if(latinEditorial.schema!==1||latinEditorial.course!=='lat1'||
    latinEditorial.verifiedMorphology!==false||
    !Array.isArray(latinEditorial.decisions)||!latinEditorial.decisions.length)
  throw Error('Decisiones editoriales latinas inválidas');
 const latinEditorialLemmaRekeys=new Map();
 let mergedLatinEditorialLemmas=0;
 for(const decision of latinEditorial.decisions){
  if(decision.type!=='entry'||decision.verifiedMorphology!==false||
     head(decision.fromEntry)!==decision.fromLemma||
     head(decision.toEntry)!==decision.toLemma||
     decision.fromLemma===decision.toLemma)
   throw Error('Decisión latina mal formada: '+decision.id);
  const original=catalog.lat[decision.fromLemma],revised=catalog.lat[decision.toLemma];
  if(original?.lat1){
   // Proteger ambos tipos de unificación por identificador y curso.
   // La fusión solis -> sol comparte curso y debe conservar las DOS UDs.
   const joiningOther=decision.mergeExistingCourse==='lat4';
   const joiningSame=decision.mergeExistingCourse==='lat1';
   if(joiningOther&&(decision.fromLemma!=='commito'||decision.toLemma!=='committo'))
    throw Error('Fusión intercurso no autorizada: '+decision.id);
   if(joiningSame&&(
      decision.id!=='solis-ud7-sol'||
      decision.fromLemma!=='solis'||decision.toLemma!=='sol'||
      decision.existingEntry!=='sol, solis (m.)'||
      JSON.stringify(decision.existingUnits)!==JSON.stringify(['UD 11–12'])||
      !revised?.lat1||revised.lat1.entry!==decision.existingEntry||
      JSON.stringify(revised.lat1.units)!==JSON.stringify(decision.existingUnits)||
      original.lat4||revised.lat4))
    throw Error('Fusión latina dentro del mismo curso no autorizada: '+decision.id);
   if((revised&&!joiningOther&&!joiningSame)||
      (!revised&&(joiningOther||joiningSame))||
      (joiningOther&&(original.lat4||!revised.lat4||revised.lat1))||
      original.lat1.entry!==decision.fromEntry||
      JSON.stringify([...original.lat1.units].sort())!==JSON.stringify([...decision.units].sort()))
    throw Error('La ficha latina cambió inesperadamente: '+decision.id);
   catalog.lat[decision.toLemma]=joiningSame?{
    ...revised,lat1:{
     ...revised.lat1,entry:decision.toEntry,
     units:[...new Set([...revised.lat1.units,...original.lat1.units])]
    }
   }:{
    ...(joiningOther?revised:original),
    lat1:{...original.lat1,entry:decision.toEntry}
   };
   delete catalog.lat[decision.fromLemma];
   if(joiningOther||joiningSame)mergedLatinEditorialLemmas++;
  }else if(!revised?.lat1||revised.lat1.entry!==decision.toEntry){
   throw Error('No se puede reproducir la decisión latina: '+decision.id);
  }
  latinEditorialLemmaRekeys.set(decision.fromLemma,decision.toLemma);
 }
 for(const lang of ['lat','grc'])if(Object.keys(catalog[lang]).length!==manifest.languages[lang].vocabulary_lemmas-
  (lang==='lat'?mergedLatinEditorialLemmas:0))
  throw Error('Inventario de lemas distinto del manifiesto: '+lang+' '+Object.keys(catalog[lang]).length);
 // Las correcciones filológicas aprobadas NO proceden del índice externo fijado.
 // Aplicarlas en cada compilación preserva las elecciones sin falsear UniMorph
 // ni declarar contrastadas las nuevas flexiones. Validar siempre la fuente.
 const greekEditorial=JSON.parse(await fs.readFile(greekEditorialPath,'utf8'));
 if(greekEditorial.schema!==1||greekEditorial.course!=='gr1'||
    greekEditorial.verifiedMorphology!==false||!Array.isArray(greekEditorial.decisions)||
    greekEditorial.decisions.length!==19)throw Error('Revisión editorial griega desconocida');
 const replacedGreekKeys=new Set(),suspendedGreekCandidates=new Set();
 let greekEditorialAdded=0,greekEditorialRekeyed=0;
 for(const item of greekEditorial.decisions){
  if(item.course!=='gr1'||typeof item.entry!=='string'||typeof item.original!=='string')
   throw Error('Decisión editorial sin curso o entrada: '+item.id);
  const previous=head(item.original),next=head(item.entry);
  if(!previous||!next)throw Error('Lema editorial inválido: '+item.id);
  const existing=catalog.grc[previous]?.gr1;
  if(item.sourceEntry===null){
   if(existing||catalog.grc[next])throw Error('Una entrada supuestamente ausente ya existe: '+item.id);
   catalog.grc[next]={gr1:{entry:item.entry,units:[]}};
   greekEditorialAdded++;
  }else{
   if(!existing||![item.sourceEntry,item.entry].includes(existing.entry))
    throw Error('Entrada fuente inesperada al regenerar: '+item.id+' ('+(existing?.entry||'ausente')+')');
   if(previous!==next){
    if(catalog.grc[next])throw Error('Colisión entre lemas editoriales: '+item.id);
    catalog.grc[next]=catalog.grc[previous];
    delete catalog.grc[previous];
    replacedGreekKeys.add(previous);
    greekEditorialRekeyed++;
   }
   catalog.grc[next].gr1.entry=item.entry;
  }
  if(item.candidatePolicy==='suppress-source-4')
   suspendedGreekCandidates.add(next);
  else if(item.candidatePolicy)throw Error('Política de candidatas no reconocida: '+item.id);
 }
 // Corrupción identificada en el extracto griego fijado: el paradigma de
 // ὄνομα mezcla rótulos ingleses con casillas morfológicas desplazadas.
 // Excluir SOLO estas once filas y fallar si cambia la fuente; jamás
 // reinterpretar un caso por analogía ni verificar automáticamente formas.
 const badOnomaCells=new Set([
  'Dual|N;GEN;DU','Plural|N;GEN;PL','Singular|N;GEN;SG',
  'ὄνομᾰ|N;DAT;SG','ὀνόμᾰσῐ|N;VOC;PL',
  'ὀνόμᾰτᾰ|N;DAT;PL','ὀνόμᾰτε|N;DAT;DU',
  'ὀνομᾰ́τοιν|N;ACC;DU','ὀνομᾰ́τοιν|N;VOC;DU',
  'ὀνόμᾰτος|N;ACC;SG','ὀνομᾰ́των|N;ACC;PL'
 ]);
 const quarantinedOnomaCells=new Set();
 const rows={lat:[],grc:[]};
 const counts={lat:{unimorph:0,docente:0,modelo:0,lema:0,contrastado:0},grc:{unimorph:0,docente:0,modelo:0,lema:0,wikcionario:0,contrastado:0}};
 const seen={lat:new Set(),grc:new Set()};
 function add(lang,lemma,form,features,source){
  if(!['lat','grc'].includes(lang)||typeof form!=='string'||!form.trim()||typeof features!=='string')return;
  const original=head(lemma);
  const k=lang==='lat'?(latinEditorialLemmaRekeys.get(original)||original):original;
  if(!catalog[lang][k])return;
  const sig=k+'\u0001'+norm(form)+'\u0001'+features+'\u0001'+source;
  if(seen[lang].has(sig))return;
  seen[lang].add(sig);
  rows[lang].push([k,form,features,({unimorph:0,docente:1,modelo:2,lema:3,wikcionario:4,contrastado:5})[source]]);
  counts[lang][source]++;
 }
 // Cotejo individual del extracto heredado: conservar las 42 lecturas de fuente 0
 // mientras se estudian cantidades métricas o discutidas, sin promoción.
 const quantityLedger=JSON.parse(await fs.readFile(
  path.join(root,'data/lemmas/latin-legacy-double-quantity-collation-20261122.json'),'utf8'));
 if(quantityLedger.schema!==1||quantityLedger.expected?.total!==42||
    quantityLedger.expected.corrected!==0||quantityLedger.expected.retainedVariant!==42||
    quantityLedger.automaticGradingEnabled!==false||quantityLedger.morphologyPromotion!==false||
    quantityLedger.items?.length!==42)
  throw Error('Cotejo de cantidades heredadas inexistente o incompleto');
 const quantityRows=new Map(),quantitySeen=new Set();
 for(const item of quantityLedger.items){
  const key=item.lemma+'|'+item.form+'|'+item.features;
  if(quantityRows.has(key)||item.source!==0||!item.reference?.startsWith('https://')||
     !['alter','custos','nullus','princeps'].includes(item.lemma)||
     (item.after!==item.form||!item.classification.endsWith('_RESERVADA')))
   throw Error('Cantidad heredada inconsistente: '+key);
  quantityRows.set(key,item);
 }
 // Read all prefiltered teacher-vocabulary shards, keeping every attested
 // feature interpretation (including ambiguous ones) without guessing a lemma.
 for(const lang of ['lat','grc']){
  const n=manifest.languages[lang].part_count;
  const expected=manifest.languages[lang].retained_rows;
  if(!Number.isSafeInteger(n)||n<1||!Number.isSafeInteger(expected)||expected<1||
     !/^[0-9a-f]{40}$/.test(manifest.languages[lang].source_commit))
   throw Error('Manifiesto UniMorph inválido: '+lang);
  let total=0;
  for(let part=0;part<n;part++){
   const shard=JSON.parse(readSource(
    'data/unimorph-syllabus/'+lang+'/part-'+String(part).padStart(2,'0')+'.json'
   ));
   if(!Array.isArray(shard))throw Error('Fragmento UniMorph incorrecto: '+lang+'/'+part);
   for(const row of shard){
    total++;
    if(!Array.isArray(row)||row.length<3)throw Error('Fila UniMorph incorrecta');
    if(lang==='grc'&&norm(row[0])==='ονομα'){
     const sig=row[1]+'|'+row[2];
     if(!badOnomaCells.has(sig)||quarantinedOnomaCells.has(sig))
      throw Error('Revisar origen griego de ὄνομα: casilla inesperada '+sig);
     quarantinedOnomaCells.add(sig);
     continue;
    }
    const key=head(row[0])+'|'+row[1]+'|'+row[2];
    const audited=lang==='lat'?quantityRows.get(key):undefined;
    if(audited){
     if(quantitySeen.has(key))throw Error('Fila de cantidad heredada duplicada: '+key);
     quantitySeen.add(key);
    }
    add(lang,row[0],audited?audited.after:row[1],row[2],'unimorph');
   }
  }
  if(total!==expected||counts[lang].unimorph<expected*0.99)
   throw Error(lang+': filas inesperadas '+total+' de '+expected);
 }
 if(quantitySeen.size!==42)throw Error('No se cotejaron las 42 formas heredadas: '+quantitySeen.size);
 if(quarantinedOnomaCells.size!==badOnomaCells.size)
  throw Error('Han cambiado las 11 casillas de ὄνομα: cotejo individual obligatorio');
 // Explicit teacher models also contribute forms when their lemma belongs to
 // the course vocabulary. Descriptions remain separate from UniMorph tags.
 for(const p of paradigms){
  const lang=p.lang==='lat'?'lat':p.lang==='grc'?'grc':null;
  if(!lang||!p.forms||!p.lemma)continue;
  for(const [feature,forms]of Object.entries(p.forms)){
   const interpretations=String(forms).split(/\s+\/\s+/);
   for(const x of interpretations){
    const alternatives=x.includes('(ν)')?[x.replaceAll('(ν)',''),x.replaceAll('(ν)','ν')]:[x];
    for(const surface of alternatives)add(lang,p.lemma,surface,
     'DOCENTE;'+String(p.desc||p.kind||'paradigma')+';'+feature,'docente');
   }
  }
 }
 // Incorporar exclusivamente casillas publicadas con fuente y rasgos completos.
 // No extender por analogía a otras personas, tiempos ni verbos.
 const externalReferences=[];
 for(const record of overrides.paradigms){
  if(!['lat','grc'].includes(record.lang)||!catalog[record.lang]?.[record.lemma]||!/^https:\/\//.test(record.reference))
   throw Error('Referencia externa desconocida: '+record.lemma);
  externalReferences.push({lang:record.lang,lemma:record.lemma,reference:record.reference});
  for(const block of record.blocks){
   if(block.reference){
    if(!/^https:\/\//.test(block.reference))throw Error('Referencia del bloque morfológico inválida: '+record.lemma);
    externalReferences.push({lang:record.lang,lemma:record.lemma,tags:block.tags,reference:block.reference});
   }
   if(!/^V;IND;(?:ACT|MID|DEP);(?:PRS|PST;IPFV|PST;PFV|FUT|PRF|PSTP)$/.test(block.tags)||block.forms.length!==6||
       (block.tags.includes(';DEP;')&&record.lang!=='lat')||
       (block.tags.includes('PST;PFV')&&record.lang!=='grc'))
    throw Error('Paradigma contrastado sin seis casillas completas: '+record.lemma);
   for(let i=0;i<6;i++){
    const form=block.forms[i];
    if(typeof form!=='string'||!form.trim()||!/^\p{L}[\p{L}\p{M}]*$/u.test(form))
     throw Error('Forma contrastada inválida: '+record.lemma+' '+form);
    const features=block.tags+';'+String((i%3)+1)+';'+(i<3?'SG':'PL');
    add(record.lang,record.lemma,form,features,'contrastado');
   }
  }
 }
 // Revisiones individuales: una única superficie, un lema y una lectura
 // respaldada por una referencia explícita. No completar otras casillas del
 // paradigma por analogía ni modificar los enunciados del profesor.
 const verifiedSingleKeys=new Set();
 for(const record of overrides.singleForms){
  if(!['lat','grc'].includes(record.lang)||!catalog[record.lang]?.[record.lemma]||
     typeof record.form!=='string'||!/^https:\/\//.test(record.reference)||
     !( /^(?:V;IMP;ACT;PRS;2;PL|V;PTCP;(?:ACT|PASS);PRF;(?:NOM|GEN|DAT|ACC|ABL|VOC);(?:SG|PL)(?:;(?:MASC|FEM|NEUT))?|N;(?:NOM|GEN|DAT|ACC|ABL|VOC);(?:SG|PL))$/.test(record.tags) || (record.lang==='grc' && /^ADJ;(?:NOM|GEN|DAT|ACC|VOC);(?:SG|PL);(?:MASC|FEM|NEUT)$/.test(record.tags)) ))
   throw Error('Incidencia individual sin documentación o rasgos explícitos: '+record.lemma);
  const k=record.lang+'|'+record.lemma+'|'+norm(record.form)+'|'+record.tags;
  if(verifiedSingleKeys.has(k))throw Error('Forma duplicada en la revisión individual: '+k);
  verifiedSingleKeys.add(k);
  externalReferences.push({lang:record.lang,lemma:record.lemma,form:record.form,
   reference:record.reference});
  add(record.lang,record.lemma,record.form,record.tags,'contrastado');
 }
 // Preserve lexicon citation forms even when a lemma has no attested
 // inflections. Citation is NOT a verified morphological analysis.
 const verifiedByLang={
  lat:new Set(rows.lat.map(row=>row[0])),
  grc:new Set(rows.grc.map(row=>row[0]))
 };
 const extensions={candidate_lemmas:0,candidate_rows:0,rejected_for_conflict:[],
  citation_only:{lat:0,grc:0},
  warning:'Generated forms are provisional lookup suggestions, NEVER exam solutions.'};
 extensions.verifiedIndividualForms=overrides.singleForms.length;
 extensions.quarantinedGreekOnoma={
  lemma:'ονομα',count:quarantinedOnomaCells.size,source:0,
  policy:'Excluidas lecturas corruptas; lema consultable, flexiones no acreditadas',
  automaticallyVerified:false
 };
 const verifiedCells=new Map();
 for(const [lemma,surface,features]of rows.lat){
  const id=lemma+'|'+features;
  if(!verifiedCells.has(id))verifiedCells.set(id,new Set());
  verifiedCells.get(id).add(norm(surface));
 }
 for(const [lemma,v]of Object.entries(catalog.lat)){
  // Lemas normalizados: ninguna forma adicional sin contraste individual.
  if(lemma==='myro'||lemma==='stilus')continue;
  const entry=Object.values(v).sort((a,b)=>
   (b.entry.match(/,/g)||[]).length-(a.entry.match(/,/g)||[]).length)[0]?.entry;
  const proposals=proposeRegularLatin(lemma,entry);
  if(!proposals.length)continue;
  const contradictory=proposals.filter(([surface,feature])=>{
   const known=verifiedCells.get(lemma+'|'+feature);
   return known?.size&&!known.has(norm(surface));
  });
  if(contradictory.length){
   extensions.rejected_for_conflict.push({lemma,entry,features:contradictory.map(row=>row[1])});
   continue;
  }
  let accepted=0;
  for(const [surface,feature]of proposals){
   // Don't repeat a documented cell; the attested source takes priority.
   if(verifiedCells.has(lemma+'|'+feature))continue;
   add('lat',lemma,surface,feature,'modelo');
   accepted++;
  }
  if(accepted){extensions.candidate_lemmas++;extensions.candidate_rows+=accepted}
 }
 // Las diez lecturas femeninas de ἐχθρός y cuatro dativos singulares
 // contrastados por separado se migran a fuente 5; el resto permanece fuente 4.
 let greekCandidateData;
 try{greekCandidateData=JSON.parse(await fs.readFile(greekCandidatePath,'utf8'))}
 catch(e){throw Error('Falta el extracto nominal griego (ejecuta build-greek-nominal-candidates.mjs): '+e.message)}
 if(greekCandidateData.schema!==1||
   greekCandidateData.status!=='WIKTIONARY_CANDIDATES_NOT_FOR_GRADING'||
   !Array.isArray(greekCandidateData.entries))
   throw Error('Las formas griegas no han superado la fase de preselección');
 const greekCountBefore=counts.grc.wikcionario;
 const documentedGreekSlots=new Map();
 for(const [lemma,form,tags,source] of rows.grc){
  if(![0,1,5].includes(source)||!/^(?:N|ADJ);/.test(tags))continue;
  const k=lemma+'|'+tags;
  if(!documentedGreekSlots.has(k))documentedGreekSlots.set(k,new Set());
  documentedGreekSlots.get(k).add(norm(form));
 }
 for(const record of greekCandidateData.entries){
  // θέα ('vista') y θεά ('diosa') no comparten paradigma: no reciclar candidatas.
  if(suspendedGreekCandidates.has(record.lemma)||replacedGreekKeys.has(record.lemma))continue;
  if(!catalog.grc[record.lemma]||!['N','ADJ'].includes(record.kind)||!Array.isArray(record.forms))
   throw Error('Candidata griega ajena al inventario docente');
  for(const [surface,features] of record.forms){
   if(!new RegExp('^'+record.kind+';').test(features)||/;DU(?:;|$)/.test(features))continue;
   const prior=documentedGreekSlots.get(record.lemma+'|'+features);
   if(prior?.size)continue; // Never override a documented morphological slot.
   add('grc',record.lemma,surface,features,'wikcionario');
  }
 }
 // Conservar las 49 fichas originales de fuente 4 que ya no se reproducen
 // en el extracto nominal. Son SOLO históricos, sin adscripción curricular.
 // Una reconstrucción no debe borrar sus IDs ni simular procedencia nueva.
 const historicGreek=JSON.parse(await fs.readFile(
  path.join(root,'data/lemmas/revision-559-griego-20261113.json'),'utf8'));
 const echthrosLedger=JSON.parse(await fs.readFile(
  path.join(root,'data/lemmas/cotejo-10-echthros-20261113.json'),'utf8'));
 if(echthrosLedger.schema!=='examina-greek-individual-morphology-collation/v1'||
    echthrosLedger.lemma!=='εχθροσ'||echthrosLedger.items?.length!==10||
    echthrosLedger.summary?.source5Promotions!==10)
  throw Error('Cotejo individual de ἐχθρός ausente o inconsistente');
 const historicalById=new Map(historicGreek.items.map(x=>[x.id,x]));
 for(const record of echthrosLedger.items){
  const original=historicalById.get(record.id);
  if(!original||original.lemma!=='εχθροσ'||original.originalSource!==4||
     original.sourceForm!==record.originalSourceForm||original.schoolForm!==record.schoolForm||
     original.analysis!==record.analysis||!record.spellingVerified||!record.analysisVerified||
     record.indexSourceCode!==5||record.automaticGradingEnabled!==false||
     !rows.grc.some(r=>r[0]==='εχθροσ'&&r[1]===record.schoolForm&&
      r[2]===record.analysis&&r[3]===5))
   throw Error('Forma femenina de ἐχθρός no migrada exactamente una vez: '+record.id);
 }
 const dativesLedger=JSON.parse(await fs.readFile(
  path.join(root,'data/lemmas/cotejo-4-dativos-fuente5-20261115.json'),'utf8'));
 if(dativesLedger.schema!=='examina-greek-individual-morphology-collation/v1'||
    dativesLedger.subject!=='gr1'||dativesLedger.items?.length!==4||
    dativesLedger.summary?.source5Promotions!==4||
    dativesLedger.summary?.newAutomaticGradingPermissions!==0)
  throw Error('Falta el cotejo individual de los cuatro dativos griegos');
 const dativesSeen=new Set();
 for(const record of dativesLedger.items){
  const original=historicalById.get(record.id);
  const backing=overrides.singleForms.filter(x=>x.lang==='grc'&&x.historicalId===record.id);
  if(dativesSeen.has(record.id)||!original||
     original.originalSource!==4||original.verifiedIndividual!==false||original.gradeEligible!==false||
     original.lemma!==record.lemma||original.sourceForm!==record.originalSourceForm||
     original.schoolForm!==record.schoolForm||original.analysis!=='N;DAT;SG'||
     JSON.stringify(original.units)!==JSON.stringify(record.units)||
     norm(record.originalSourceForm)!==norm(record.schoolForm)||
     record.indexSourceCode!==5||record.automaticGradingEnabled!==false||
     !record.spellingVerified||!record.analysisVerified||
     !/^https:\/\//.test(record.reference)||!/^https:\/\//.test(record.independentParadigmCrosscheck)||
     backing.length!==1||backing[0].form!==record.schoolForm||
     backing[0].sourceForm!==record.originalSourceForm||backing[0].tags!==record.analysis||
     !rows.grc.some(r=>r[0]===record.lemma&&r[1]===record.schoolForm&&
      r[2]===record.analysis&&r[3]===5)||
     rows.grc.some(r=>r[0]===record.lemma&&r[1]===record.originalSourceForm&&
      r[2]===record.analysis&&r[3]===4))
   throw Error('Dativo griego individual no migrado con historia exacta: '+record.id);
  dativesSeen.add(record.id);
 }
 const missingGreek=historicGreek.items.filter(x=>x.originalSource===4&&!x.extractPresent);
 if(historicGreek.items.length!==559||missingGreek.length!==49)
  throw Error('Auditoría de 559 registros griegos modificada inesperadamente');
 for(const x of missingGreek){
  const slot=catalog.grc[x.lemma]?.gr1;
  if(!slot||slot.units?.length!==0||x.gradeEligible||x.verifiedIndividual||
     !/^grc-pending-\d{3}$/.test(x.id)||!x.sourceForm||!x.analysis)
   throw Error('Ficha histórica griega no segura: '+x.id);
  add('grc',x.lemma,x.sourceForm,x.analysis,'wikcionario');
 }
 // Cuaternario histórico: 24 fichas de πρῶτος mantienen su ID, pero
 // las grafías erróneas no pueden estar en el índice vivo ni en el examen.
 const quarantinedGreek=historicGreek.items.filter(x=>x.lemma==='πρωτοσ'&&
  x.status==='ACENTO_INCORRECTO_EN_FUENTE');
 if(quarantinedGreek.length!==24||quarantinedGreek.some(x=>!x.extractPresent||
    x.gradeEligible||x.verifiedIndividual)||
    greekCandidateData.entries.some(x=>x.lemma==='πρωτοσ')||
    rows.grc.some(x=>x[0]==='πρωτοσ'&&x[3]===4))
  throw Error('Las 24 formas de πρῶτος no se han mantenido bajo cuarentena');
 if(counts.grc.wikcionario-greekCountBefore!==559-
    echthrosLedger.items.length-dativesLedger.items.length-quarantinedGreek.length)
  throw Error('La reconstrucción no concilia cotejos, cuarentena e inventario histórico');
 extensions.greek_nominal_candidates={
  lemmas:greekCandidateData.entries.length,
  rows:counts.grc.wikcionario-greekCountBefore,
  historicalRows:historicGreek.items.length,
  migratedIndividualSource5:echthrosLedger.items.length+dativesLedger.items.length,
  archivedRowsWithoutExtract:missingGreek.length,
  quarantinedAccentForms:quarantinedGreek.length,
  license:greekCandidateData.license,
  attribution:greekCandidateData.attribution,
  status:greekCandidateData.status,
  source:greekCandidateData.source
 };
 extensions.latin_editorial_decisions={
  count:latinEditorial.decisions.length,
  rekeyedLemmas:latinEditorialLemmaRekeys.size,
  verifiedFormsAdded:0,
  note:'Decisiones editoriales del profesor sin certificación morfológica.'
 };
 // Conservar variantes docentes tras reconstruir sin certificar nuevas flexiones.
 const variantPolicy=JSON.parse(await fs.readFile(path.join(root,'data/lemmas/filological-variant-decisions.json'),'utf8'));
 if(variantPolicy.schema!==1||variantPolicy.decisions?.length!==5)
  throw Error('Decisiones morfológicas no reconocidas');
 for(const choice of variantPolicy.decisions){
  for(const lemma of choice.lemmas||[choice.lemma]){
   const record=catalog[choice.lang]?.[lemma]?.[choice.course];
   if(!record)throw Error('Lema filológico ausente: '+lemma);
   if(choice.unitPolicy==='UNASSIGNED_NOT_FOR_EXAM'&&record.units.length)
    throw Error('Se asignó una unidad sin autorización: '+lemma);
  }
 }
 extensions.filological_variants=variantPolicy;
 // Política docente de ADJETIVOS: enunciado aprobado ≠ forma verificada.
 // Las candidatas originales de fuente 4 se mantienen para historial,
 // pero no pueden convertirse por analogía en fuente 5.
 const adjectivePolicy=JSON.parse(await fs.readFile(
  path.join(root,'data/lemmas/greek-adjective-decisions.json'),'utf8'));
 if(adjectivePolicy.schema!=='examina-greek-adjective-decisions/v1'||
    adjectivePolicy.course!=='gr1'||adjectivePolicy.decisions?.length!==3)
  throw Error('Política de adjetivos griegos incompleta');
 const adjectiveAudit=JSON.parse(await fs.readFile(
  path.join(root,'data/lemmas/revision-559-griego-20261113.json'),'utf8'));
 const auditById=new Map(adjectiveAudit.items.map(x=>[x.id,x]));
 const expectedAdjectives=[['αθανατοσ',8,'DOS_TERMINACIONES','EXCLUIR',0],
  ['εχθροσ',10,'TRES_TERMINACIONES','VERIFICADAS_INDIVIDUALMENTE',10],
  ['αισχροσ',3,'DOS_TERMINACIONES','EXCLUIR',0]];
 const approvedIds=new Set();
 for(const [lemma,n,paradigm,policy,verified] of expectedAdjectives){
  const d=adjectivePolicy.decisions.find(x=>x.lemma===lemma);
  if(!d||d.paradigm!==paradigm||d.policy!==policy||d.verifiedFormsAdded!==verified||
     !Array.isArray(d.candidateIds)||d.candidateIds.length!==n||
     catalog.grc[lemma]?.gr1?.entry!==d.entry)
   throw Error('Decisión docente inconsistente: '+lemma);
  for(const id of d.candidateIds){
   const historical=auditById.get(id);
   if(!historical||historical.lemma!==lemma||historical.analysis?.split(';').at(-1)!=='FEM'||
      historical.originalSource!==4||approvedIds.has(id)||
      !(lemma==='εχθροσ'
        ?rows.grc.some(r=>r[0]===lemma&&r[1]===historical.schoolForm&&r[2]===historical.analysis&&r[3]===5)&&
         !rows.grc.some(r=>r[0]===lemma&&r[1]===historical.sourceForm&&r[2]===historical.analysis&&r[3]===4)
        :rows.grc.some(r=>r[0]===lemma&&r[1]===historical.sourceForm&&r[2]===historical.analysis&&r[3]===4)))
    throw Error('Candidatura histórica o promoción no reproducible: '+id);
   approvedIds.add(id);
  }
 }
 extensions.greek_adjective_decisions=adjectivePolicy;
 extensions.greek_editorial_decisions={
  count:greekEditorial.decisions.length,
  addedCitationOnlyEntries:greekEditorialAdded,
  rekeyedLemmas:greekEditorialRekeyed,
  suspendedCandidateLemmas:[...suspendedGreekCandidates],
  verifiedFormsAdded:0,
  note:'Enunciados y significados aprobados por el docente; no verifican ninguna flexión.'
 };
 for(const lang of ['lat','grc']){
  for(const lemma of Object.keys(catalog[lang])){
   if(verifiedByLang[lang].has(lemma))continue;
   add(lang,lemma,lemma,'LEX;ENTRY','lema');
   extensions.citation_only[lang]++;
  }
 }
 for(const lang of ['lat','grc'])rows[lang].sort((a,b)=>
  a[0].localeCompare(b[0])||norm(a[1]).localeCompare(norm(b[1]))||a[2].localeCompare(b[2]));
 const data={
  schema:1,kind:'referencia-lematizacion-no-calificacion',
  source:{repository,revision:commit,
   externalVerification:externalReferences,
   unimorph:{
    lat:{revision:manifest.languages.lat.source_commit,license:'CC BY-SA 3.0'},
    grc:{revision:manifest.languages.grc.source_commit,license:'CC BY-SA 3.0'}
   }},
  scope:'UniMorph filtrado por lemas del vocabulario docente y paradigmas explícitos; no es un diccionario exhaustivo.',
  vocabulary:catalog,rows,counts,extensions
 };
 if(rows.lat.length<10000||rows.grc.length<1400)throw Error('Índice anormalmente pequeño');
 await writeIndexCandidate(output,data);
 console.log('Lematización de referencia generada:',JSON.stringify({
  lemmas:{lat:Object.keys(catalog.lat).length,grc:Object.keys(catalog.grc).length},
  rows:{lat:rows.lat.length,grc:rows.grc.length},counts
 }));
}
main().catch(e=>{console.error(e);process.exitCode=1});
