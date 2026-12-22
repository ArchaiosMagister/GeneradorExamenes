import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {erroresBancoFonetico,erroresProgramacionFonetica} from '../data/fonetica/criterios-docentes.mjs';
import {readApprovedIndex} from './lemma-index-maintenance.mjs';

const projectRoot=resolve(dirname(fileURLToPath(import.meta.url)),'..');

/**
 * HTML totalmente autónomo: interfaz más bancos ya incluidos en el repositorio.
 * No descarga recursos externos y conserva index.html como fuente de la web pública.
 */
export async function renderOffline(root=projectRoot){
 const sourceHtml=await readFile(resolve(root,'index.html'),'utf8');
 // Los enlaces y controles PWA no deben aparecer en el HTML de archivo único.
 const metadata=['<meta name="theme-color" content="#16355d">',
  '<link rel="manifest" href="./manifest.webmanifest">',
  '<link rel="icon" href="./icons/icon-192.png" type="image/png">',
  '<link rel="icon" href="./icons/favicon-48.png" type="image/png" sizes="48x48">',
  '<link rel="apple-touch-icon" href="./icons/apple-touch-icon-180.png" sizes="180x180">'];
 const begin='<!-- EXAMINA_PWA_START -->',end='<!-- EXAMINA_PWA_END -->';
 const first=sourceHtml.indexOf(begin),last=sourceHtml.indexOf(end,first);
 if(!metadata.every(tag=>sourceHtml.includes(tag))||first<0||last<0||
    !sourceHtml.includes('<script src="pwa.js" defer></script>')){
  throw new Error('Faltan los marcadores PWA en index.html');
 }
 const noHead=metadata.reduce((html,tag)=>html.replace(tag,''),sourceHtml);
 const noPanel=noHead.slice(0,noHead.indexOf(begin))+noHead.slice(noHead.indexOf(end)+end.length);
 let html=noPanel.replace('<script src="pwa.js" defer></script>','');
 for(const file of ['sentence-bank.js','latin-gloss-quantities.js','data/lemmas/latin-gloss-quantity-data.js',
  'morphology-readers.js','lexicon-loader.js','exam-lexicon.js','sentence-bank-ui.js','suite.js']){
  const loading=['sentence-bank-ui.js','suite.js'].includes(file)?' defer':'';
  const tag='<script src="'+file+'"'+loading+'></script>';
  if(!html.includes(tag))throw new Error('Falta el módulo: '+file);
  const code=await readFile(resolve(root,file),'utf8');
  html=html.replace(tag,()=>'<script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>');
 }
 const credit=await readFile(resolve(root,'THIRD_PARTY_LICENSES/Lexicon.txt'),'utf8');
 const lexiconPack=await readFile(resolve(root,'lexicon-c27.bin'));
 for(const file of ['fonts.css','suite.css']){
  const tag='<link rel="stylesheet" href="'+file+'">';
  if(!html.includes(tag))throw new Error('Falta la hoja de estilo: '+file);
  let style=await readFile(resolve(root,file),'utf8');
  for(const [url,path] of style.matchAll(/url\((fonts\/[^)]+\.woff2)\)/g)){
   const font=await readFile(resolve(root,path));
   style=style.replace(url,'url(data:font/woff2;base64,'+font.toString('base64')+')');
  }
  html=html.replace(tag,()=>'<style>'+style+'</style>');
 }
 // Conservar un único origen para los widgets de interfaz en la PWA
 // y el HTML autónomo, evitando dos implementaciones divergentes.
 const summaryExternal='<script src="exam-selection-summary.js" defer></script>';
 if(!html.includes(summaryExternal))throw new Error('Falta el resumen visual del examen');
 const summaryModule=await readFile(resolve(root,'exam-selection-summary.js'),'utf8');
 html=html.replace(summaryExternal,
  '<script>'+summaryModule.replace(/<\/script/gi,'<\\/script')+'</script>');
 const qualityModule=await readFile(resolve(root,'vocabulary-quality.js'),'utf8');
 const qualityExternal='<script src="vocabulary-quality.js" defer></script>';
 if(!html.includes(qualityExternal))throw new Error('Falta el módulo de auditoría de vocabulario');
 html=html.replace(qualityExternal,'<script>'+qualityModule.replace(/<\/script/gi,'<\\/script')+'</script>');
 const unifiedExternal='<script src="unified-backup.js" defer></script>';
 if(!html.includes(unifiedExternal))throw new Error('Falta la copia unificada');
 const unifiedModule=await readFile(resolve(root,'unified-backup.js'),'utf8');
 html=html.replace(unifiedExternal,'<script>'+unifiedModule.replace(/<\/script/gi,'<\\/script')+'</script>');
 const scoringModule=await readFile(resolve(root,'exam-scoring.js'),'utf8');
 const scoringExternal='<script src="exam-scoring.js" defer></script>';
 if(!html.includes(scoringExternal))throw new Error('Falta el gestor de puntuación por pregunta');
 html=html.replace(scoringExternal,'<script>'+scoringModule.replace(/<\/script/gi,'<\\/script')+'</script>');
 const vocabularyModule=(await readFile(resolve(root,'vocabulary-generator.js'),'utf8'))
  .replace(/^ *\/\/ BEGIN LEXICON WEB\n[\s\S]*?^ *\/\/ END LEXICON WEB\n/gm,'');
 const vocabularyExternal='<script src="vocabulary-generator.js" defer></script>';
 if(!html.includes(vocabularyExternal))throw new Error('Falta el generador de vocabulario independiente');
 html=html.replace(vocabularyExternal,'<script>'+vocabularyModule.replace(/<\/script/gi,'<\\/script')+'</script>');
 const latin=JSON.parse(await readFile(resolve(root,'data/unimorph/lat-v.json'),'utf8'));
 if(!Array.isArray(latin.rows)||!latin.rows.length||
    !latin.rows.every(row=>Array.isArray(row)&&row.length>=4)){
  throw new Error('El banco latino no tiene el formato esperado');
 }
 if(!html.includes('function examinaEmbeddedAsset(path)')){
  throw new Error('index.html no admite bancos morfológicos embebidos');
 }
 const {data:lemmatizer}=await readApprovedIndex(root);
 if(lemmatizer.schema!==1||!Array.isArray(lemmatizer.rows?.lat)||!Array.isArray(lemmatizer.rows?.grc)||
    lemmatizer.rows.lat.length<10000||lemmatizer.rows.grc.length<1400){
  throw new Error('Falta el índice bilingüe para la versión autónoma');
 }
 const lexicalPaths=['data/latinismos-docente.json','data/prefijos-docente.json','data/modificacion-preverbial-docente.json'];
 const lexicalAssets={};
 for(const path of lexicalPaths){
  const data=JSON.parse(await readFile(resolve(root,path),'utf8'));
  if(data.schema!==1||!Array.isArray(data.items)||!data.items.length)throw new Error('Banco léxico docente incompleto: '+path);
  lexicalAssets[path]=data;
 }
 const latin4ProgressPath='data/lat4-progresion-lexico.json';
 const latin4Progress=JSON.parse(await readFile(resolve(root,latin4ProgressPath),'utf8'));
 if(latin4Progress.schema!==1||latin4Progress.course!=='latin4'||
   latin4Progress.units?.length!==8)throw new Error('Falta programación de léxico de Latín 4.º');
 const syllabusPath='data/modificacion-preverbial-unidades-lat1.json';
 const syllabus=JSON.parse(await readFile(resolve(root,syllabusPath),'utf8'));
 if(syllabus.schema!==1||syllabus.course!=='latin1'||!Array.isArray(syllabus.units)||
    syllabus.units.reduce((n,x)=>n+(x.verbs?.length||0),0)!==28)
  throw new Error('Programa docente de modificación preverbial incompleto');
 const phonetics=JSON.parse(await readFile(resolve(root,'data/fonetica/banco_examenes.json'),'utf8'));
 if(phonetics.esquema!=='evoluciones-latin-castellano/v1'||phonetics.items?.length<510||
  new Set(phonetics.items.map(x=>x.id)).size!==phonetics.items.length)
  throw new Error('El banco fonético integrado debe contener al menos 510 fichas distintas');
 const lat1PhoneticsPath='data/fonetica/lat1-programacion.json';
 const lat1Phonetics=JSON.parse(await readFile(resolve(root,lat1PhoneticsPath),'utf8'));
 if(lat1Phonetics.schema!==1||lat1Phonetics.course!=='latin1'||lat1Phonetics.unidades?.length!==11||
  lat1Phonetics.unidades.reduce((n,u)=>n+(u.palabras?.length||0),0)!==73)
  throw new Error('Falta la programación acumulativa de las 73 evoluciones de Latín I');
 const erroresFon=[...erroresBancoFonetico(phonetics),...erroresProgramacionFonetica(lat1Phonetics)];
 if(erroresFon.length)throw new Error('Criterios docentes fonéticos: '+erroresFon.slice(0,12).join('; '));
 const sentenceAssets={};
 for(const [course,scope,count] of [
  ['latin4','exam',200],['latin1','exam',750],['greek1','exam',350],
  ['latin4','review',320],['latin1','review',400],['greek1','review',560]
 ]){
  const path=scope==='review'?'data/review/'+course+'-sentences-draft.json':'data/'+course+'-sentences.json';
  const bank=JSON.parse(await readFile(resolve(root,path),'utf8'));
  if(!Array.isArray(bank)||bank.length!==count||new Set(bank.map(row=>row.id)).size!==count||
   !bank.every(row=>row.course===course&&row.approved===true&&(scope==='review'?row.scope==='review':row.scope==null||row.scope==='exam')&&typeof row.text==='string'&&row.text.trim()&&
    Number.isInteger(row.unit)&&row.unit>=1&&row.unit<=(course==='greek1'?14:course==='latin1'?10:8)&&
    ['B','M','A'].includes(row.difficulty)&&Array.isArray(row.tags)&&row.tags.length&&row.tags.every(tag=>typeof tag==='string'&&tag.trim())))
   throw new Error('Banco de oraciones docente incompleto: '+path);
  sentenceAssets[path]=bank;
 }
 const reviewGlossPath='data/review/sentence-glosses.json';
 const reviewGlosses=JSON.parse(await readFile(resolve(root,reviewGlossPath),'utf8'));
 const assets={...sentenceAssets,[reviewGlossPath]:reviewGlosses,'data/unimorph/lat-v.json':latin,'data/lemmas/teacher-forms.json':lemmatizer,...lexicalAssets,[syllabusPath]:syllabus,[latin4ProgressPath]:latin4Progress,[lat1PhoneticsPath]:lat1Phonetics,'data/fonetica/banco_examenes.json':phonetics};
 // Evita cerrar prematuramente el elemento HTML script inerte.
 const json=JSON.stringify(assets).replace(/</g,'\\u003c');
 const marker='<script>';
 if(!html.includes(marker))throw new Error('No existe el script de la webapp');
 const offlineModule=await readFile(resolve(root,'offline-lemmas.js'),'utf8');
 const reviewModule=await readFile(resolve(root,'verification-review.js'),'utf8');
 const greekReviewModule=await readFile(resolve(root,'greek-review.js'),'utf8');
 const eulexisModule=await readFile(resolve(root,'eulexis-local.js'),'utf8');
 const cultureModule=await readFile(resolve(root,'culture-lat4.js'),'utf8');
 const valencianModule=await readFile(resolve(root,'lexicon-valenciano.js'),'utf8');
 const requiredLatinExternal='<script src="required-latin-units.js"></script>';
 const requiredLatinModule=await readFile(resolve(root,'required-latin-units.js'),'utf8');
 if(!html.includes(requiredLatinExternal))throw new Error('Faltan listas exigibles latinas');
 html=html.replace(requiredLatinExternal,
  '<script>'+requiredLatinModule.replace(/<\/script/gi,'<\\/script')+'</script>');
 const valencianExternal='<script src="lexicon-valenciano.js"></script>';
 if(!html.includes(valencianExternal))throw new Error('Falta el léxico valenciano en index.html');
 html=html.replace(valencianExternal,()=>'<script>'+valencianModule.replace(/<\/script/gi,'<\\/script')+'</script>');
 const cultureExternal='<script src="culture-lat4.js"></script>';
 if(!html.includes(cultureExternal))throw new Error('Falta banco de cultura en index.html');
 html=html.replace(cultureExternal,'<script>'+cultureModule.replace(/<\/script/gi,'<\\/script')+'</script>');
 const reviewExternal='<script src="verification-review.js" defer></script>';
 if(!html.includes(reviewExternal))throw new Error('Falta el panel de revisión filológica');
 const reviewScript='<script>'+reviewModule.replace(/<\/script/gi,'<\\/script')+'</script>';
 const eulexisExternal='<script src="eulexis-local.js" defer></script>';
 if(!html.includes(eulexisExternal))throw new Error('Falta adaptador local Eulexis');
 const eulexisScript='<script>'+eulexisModule.replace(/<\/script/gi,'<\\/script')+'</script>';
 const greekReviewExternal='<script src="greek-review.js" defer></script>';
 if(!html.includes(greekReviewExternal))throw new Error('Falta la cola de revisión griega');
 const greekReviewScript='<script>'+greekReviewModule.replace(/<\/script/gi,'<\\/script')+'</script>';
 const external='<script src="offline-lemmas.js" defer></script>';
 if(!html.includes(external))throw new Error('No existe el lematizador en index.html');
 const script='<script>'+offlineModule.replace(/<\/script/gi,'<\\/script')+'</script>';
 const offline=html.replace(external,script).replace(reviewExternal,reviewScript).replace(greekReviewExternal,greekReviewScript).replace(eulexisExternal,eulexisScript).replace(marker,
  '<script id="examina-offline-assets" type="application/json">'+json+'</script>\n'+marker);
 // Bibliotecas PDF y organización docente inyectadas en el HTML único:
 // sin CDN, sin URL de red y sin introducir scripts tras cerrar el documento.
 let bundled=offline;
 // HTML autónomo: mismos cuatro motores del examen griego que en la PWA.
 for(const file of ['greek-choice-number.js','greek-choice-retroversion.js',
  'greek-choice-etymology.js','greek-choice-groups.js']){
  const tag='<script src="'+file+'" defer></script>';
  if(!bundled.includes(tag))throw new Error('Falta la extensión griega: '+file);
  const code=await readFile(resolve(root,file),'utf8');
  bundled=bundled.replace(tag,'<script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>');
 }
 for(const file of ['vendor/html2pdf.bundle.min.js','pdf-export.js','export-workspace.js']){
  // La PWA carga el motor PDF bajo demanda, pero el HTML único debe seguir
  // conteniéndolo sin ninguna descarga ni dependencia de la caché del navegador.
  const tag='<script src="'+(file==='vendor/html2pdf.bundle.min.js'?'pdf-export.js':file)+'" defer></script>';
  if(!bundled.includes(tag))throw new Error('Falta el módulo offline: '+file);
  const code=await readFile(resolve(root,file),'utf8');
  if(file==='vendor/html2pdf.bundle.min.js'){
   // El bundle contiene cadenas HTML/expresiones que pueden confundir al
   // extractor de scripts estático. Base64 inerte + ejecución local síncrona:
   // ningún fetch, CDN ni eval; también funciona abierto con file://.
   const encoded=Buffer.from(code,'utf8').toString('base64');
   const bootstrap="(function(){var s=document.createElement('script');s.textContent=atob('"+
    encoded+"');document.head.appendChild(s);})();";
   bundled=bundled.replace(tag,'<script>'+bootstrap+'</script>\n'+tag);
  }else{
   bundled=bundled.replace(tag,'<script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>');
  }
 }
 const readers=JSON.parse(await readFile(resolve(root,'vendor/morphology/manifest.json'),'utf8'));
 const readerAssets=['morphology-engine.js'];
 for(const [language,{files}] of Object.entries(readers))
  for(const path of Object.keys(files))readerAssets.push('vendor/morphology/'+language+'/'+path);
 const embeddedReaders=await Promise.all(readerAssets.map(async path=>{
  const bytes=await readFile(resolve(root,path));
  const match=path.match(/^vendor\/morphology\/([^/]+)\/(.+)$/u);
  if(match&&createHash('sha256').update(bytes).digest('hex')!==readers[match[1]].files[match[2]].sha256)
   throw Error('Recurso morfológico modificado: '+path);
  return '<template id="examina-morphology:'+path+'">'+bytes.toString('base64')+'</template>';
 }));
 const lexiconPath='lexicon-core/collatinus-school-glosses.json';
 const lexicon=await readFile(resolve(root,lexiconPath));
 const lexiconManifest=JSON.parse(await readFile(resolve(root,'lexicon-core/core-assets.json'),'utf8'));
 if(lexiconManifest.files.find(f=>f.path==='collatinus-school-glosses.json')?.sha256!==createHash('sha256').update(lexicon).digest('hex'))
  throw Error('Catálogo Lexicon modificado');
 const gzip=gzipSync(lexicon,{level:9});
 // RFC 1952: el byte OS solo describe el sistema que comprimió el archivo.
 // Usar «desconocido» para obtener el mismo HTML en macOS y Linux.
 gzip[9]=255;
 const compressed=gzip.toString('base64');
 const modules={};
 const imports=/\b(?:from|import) (['"])(\.[^'"\n]+)\1/gu;
 const readModule=async path=>{
  if(Object.hasOwn(modules,path))return;
  const code=await readFile(resolve(root,path),'utf8');
  if(path!=='offline-lexicon.mjs'){
   const file=lexiconManifest.files.find(f=>path==='lexicon-core/'+f.path);
   if(file?.sha256!==createHash('sha256').update(code).digest('hex'))
    throw Error('Módulo Lexicon modificado: '+path);
  }
  modules[path]=code;
  for(const [,quote,relative] of code.matchAll(imports)){
   const dependency=resolve(root,dirname(path),relative).slice(root.length+1);
   await readModule(dependency);
  }
 };
 await readModule('offline-lexicon.mjs');
 const offlineLexiconModules='<template id="examina-lexicon-modules">'+
  Buffer.from(JSON.stringify(modules),'utf8').toString('base64')+'</template>';
 const collatinusNotice=await readFile(resolve(root,'lexicon-core/vendor/collatinus/FUENTES.md'),'utf8');
 const embeddedLexicon='<template id="examina-lexicon-glosses">'+compressed+'</template>';
 const notices=await readFile(resolve(root,'vendor/morphology/NOTICE.md'),'utf8');
 const gpl=await readFile(resolve(root,'THIRD_PARTY_LICENSES/GPL-3.0.txt'),'utf8');
 const documentEnd=bundled.lastIndexOf('</html>');
 if(documentEnd<0)throw Error('Falta el cierre del documento autónomo');
 bundled=bundled.slice(0,documentEnd)+'\n<!--\n'+notices+collatinusNotice+gpl+'\n-->\n'+embeddedReaders.join('\n')+'\n'+ '\n<!-- '+credit+' -->\n<template id="lexicon-backup">'+lexiconPack.toString('base64')+'</template>'+embeddedLexicon+'\n'+offlineLexiconModules+'\n'+bundled.slice(documentEnd);
 return {content:bundled,datasetCount:Object.keys(assets).length,latinRows:latin.rows.length,lemmaRows:lemmatizer.rows.lat.length+lemmatizer.rows.grc.length};
}
export async function buildOffline(output=resolve(projectRoot,'offline.html')){
 const result=await renderOffline();
 await mkdir(dirname(output),{recursive:true});
 await writeFile(output,result.content,'utf8');
 console.log('HTML autónomo creado:',output,'·',result.latinRows,'formas latinas y',result.lemmaRows,'análisis bilingües de lematización');
 return result;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 await buildOffline();
}
