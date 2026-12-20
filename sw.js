/* PWA de Exámenes Clásicos. VERSION se sustituye por SHA en GitHub Pages. */
'use strict';
const CACHE_PREFIX='examina-pwa-';
// LEXICON SHELL START
const LEXICON_VERSION="1.0.0";
const LEXICON_FILES=[
 "./lexicon-core/bailly-candidates.mjs",
 "./lexicon-core/bailly-editorial.mjs",
 "./lexicon-core/bailly-install.mjs",
 "./lexicon-core/bailly-meanings.mjs",
 "./lexicon-core/bailly-store.mjs",
 "./lexicon-core/bailly-worker.mjs",
 "./lexicon-core/bergamot.mjs",
 "./lexicon-core/collatinus-gloss.js",
 "./lexicon-core/collatinus-school-glosses.json",
 "./lexicon-core/core-assets.json",
 "./lexicon-core/core.mjs",
 "./lexicon-core/dictionary-worker.mjs",
 "./lexicon-core/eulexis-data.mjs",
 "./lexicon-core/eulexis-pack-pin.mjs",
 "./lexicon-core/eulexis-worker.mjs",
 "./lexicon-core/greek-paradigms-worker.mjs",
 "./lexicon-core/greek-paradigms.mjs",
 "./lexicon-core/latin-enunciation.mjs",
 "./lexicon-core/latin-family-candidates.mjs",
 "./lexicon-core/latin-paradigms-worker.js",
 "./lexicon-core/lexicon-classicum.mjs",
 "./lexicon-core/lexicon-compounds-rho.mjs",
 "./lexicon-core/lexicon-compounds.mjs",
 "./lexicon-core/lexicon-contract.mjs",
 "./lexicon-core/lexicon-core.mjs",
 "./lexicon-core/lexicon-entry-evidence.mjs",
 "./lexicon-core/lexicon-greek-tags.mjs",
 "./lexicon-core/lexicon-normalizers.mjs",
 "./lexicon-core/lexicon-paradigms.mjs",
 "./lexicon-core/lexicon-storage.mjs",
 "./lexicon-core/morph-worker.js",
 "./lexicon-core/morpheus-pack.mjs",
 "./lexicon-core/morpheus-reader.mjs",
 "./lexicon-core/morpheus-store.mjs",
 "./lexicon-core/morpheus-worker.mjs",
 "./lexicon-core/online-translation.mjs",
 "./lexicon-core/page-index.mjs",
 "./lexicon-core/portable-analysis.mjs",
 "./lexicon-core/portable-glosses.mjs",
 "./lexicon-core/portable-greek-citation.mjs",
 "./lexicon-core/portable-identity.mjs",
 "./lexicon-core/reading-tools.mjs",
 "./lexicon-core/translation.mjs",
 "./lexicon-core/vendor/collatinus/FUENTES.md",
 "./lexicon-core/vendor/collatinus/GPL-3.txt",
 "./lexicon-core/vendor/collatinus/datos.js",
 "./lexicon-core/vendor/collatinus/incluidos.js",
 "./lexicon-core/vendor/collatinus/motor.js",
 "./lexicon-core/vendor/collatinus/shim.js",
 "./lexicon-core/vendor/eulexis/greek-tagged.js",
 "./lexicon-core/vendor/eulexis/greek.js"
];
// LEXICON SHELL END
const CACHE_NAME=CACHE_PREFIX+'__PWA_BUILD_VERSION__'+'-'+LEXICON_VERSION;
const MORPHOLOGY_FILES=[
 './morphology-readers.js','./morphology-engine.js',
 './vendor/morphology/latin/latin.js','./vendor/morphology/greek/greek.js',
 ...['modeles.txt','lexique.txt','extra.json','tags.txt'].map(file=>
  './vendor/morphology/latin/data/'+file+'.gz'),
 './vendor/morphology/greek/data/morph.json.gz',
 ...[['f',128],['l',32]].flatMap(([kind,count])=>Array.from({length:count},(_,i)=>
  './vendor/morphology/greek/data/'+kind+'/'+i+'.txt.gz'))
];
const CORE_FILES=[
 './lexicon-loader.js','./lexicon-c27.bin',
 './exam-lexicon.js',...LEXICON_FILES,
 // Una sola copia del documento principal: la navegación a ./ usa index.html.
 './index.html','./offline.html','./offline-lemmas.js','./verification-review.js','./greek-review.js','./eulexis-local.js',
 './culture-lat4.js','./lexicon-valenciano.js','./required-latin-units.js','./vocabulary-quality.js','./vocabulary-generator.js','./greek-choice-number.js','./greek-choice-retroversion.js','./greek-choice-etymology.js','./greek-choice-groups.js','./exam-scoring.js','./unified-backup.js','./exam-selection-summary.js','./pwa.js',
 './vendor/html2pdf.bundle.min.js','./pdf-export.js','./export-workspace.js','./manifest.webmanifest',
 './suite.css','./fonts.css','./sentence-bank.js','./sentence-bank-ui.js','./suite.js',
 './latin-gloss-quantities.js','./data/lemmas/latin-gloss-quantity-data.js',
 ...['latin','latin-ext'].flatMap(subset=>[400,700].flatMap(weight=>['normal','italic'].map(style=>
  './fonts/gentium-book-plus-'+subset+'-'+weight+'-'+style+'.woff2'))),
 ...['greek','greek-ext'].flatMap(subset=>[400,700].map(weight=>
  './fonts/gentium-book-plus-'+subset+'-'+weight+'-normal.woff2')),
 './icons/icon-192.png','./icons/icon-512.png','./icons/icon-maskable-512.png',
 './icons/apple-touch-icon-180.png','./icons/favicon-48.png',
 './data/latin4-sentences.json','./data/latin1-sentences.json','./data/greek1-sentences.json','./data/unimorph/lat-v.json','./data/lemmas/teacher-forms.json',
 './data/review/latin4-sentences-draft.json','./data/review/latin1-sentences-draft.json','./data/review/greek1-sentences-draft.json',
 './data/review/sentence-glosses.json',
 './data/latinismos-docente.json','./data/prefijos-docente.json','./data/modificacion-preverbial-docente.json',
 './data/modificacion-preverbial-unidades-lat1.json','./data/lat4-progresion-lexico.json',
 './data/fonetica/banco_examenes.json','./data/fonetica/lat1-programacion.json',
 ...MORPHOLOGY_FILES
];
const scopedUrl=path=>new URL(path,self.registration.scope).href;
const cacheable=new Set(CORE_FILES.map(scopedUrl));
const pagePaths=new Set(['','index.html','offline.html']);
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE_NAME);
  try{
   // Validar cada recurso con el servidor: no-cache permite revalidación
   // HTTP condicional (ETag/Last-Modified), pero nunca acepta un archivo
   // desfasado sin comprobarlo. 'reload' forzaba transferir de nuevo incluso
   // los grandes bancos académicos que seguían idénticos.
   // Instalar en lotes pequeños reduce picos de peticiones y memoria
   // en Safari/iPad sin perder el precache íntegro ni la atomicidad.
   const batchSize=6;
   for(let i=0;i<CORE_FILES.length;i+=batchSize){
    await cache.addAll(CORE_FILES.slice(i,i+batchSize).map(path=>
     new Request(scopedUrl(path),{cache:'no-cache'})));
   }
  }catch(error){await caches.delete(CACHE_NAME);throw error}
  // No hacer skipWaiting: la actualización debe ser una decisión del docente.
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith(CACHE_PREFIX)&&key!==CACHE_NAME)
   .map(key=>caches.delete(key)));
  await self.clients.claim();
 })());
});
self.addEventListener('message',event=>{
 if(event.data?.type==='SKIP_WAITING')self.skipWaiting();
 if(event.data?.type==='EXAMINA_MORPHOLOGY_CACHE')event.ports[0]?.postMessage({cacheName:CACHE_NAME});
});
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const url=new URL(request.url),scope=new URL(self.registration.scope);
 if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
 const relativePath=url.pathname.slice(scope.pathname.length);
 if(request.mode==='navigate'){
  // Las vistas previas, los documentos y las rutas desconocidas siguen en red.
  if(!pagePaths.has(relativePath))return;
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE_NAME);
   const page=relativePath==='offline.html'?'./offline.html':'./index.html';
   return (await cache.match(scopedUrl(page)))||fetch(request);
  })());
  return;
 }
 if(cacheable.has(url.href)){
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE_NAME);
   return (await cache.match(url.href))||fetch(request);
  })());
 }
 // No se interceptan datos de usuario, URLs externas ni peticiones desconocidas.
});
