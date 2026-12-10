/* Carga diferida y datos locales para Collatinus y Eulexis. */
(function(root){
'use strict';
const base='vendor/morphology/';
const names={Collatinus:'latin',Eulexis:'greek'};
const embeddedPath=path=>'examina-morphology:'+path;
const cacheNames=new WeakMap();
function activeCacheName(controller){
 if(!cacheNames.has(controller)){
  const task=new Promise((resolve,reject)=>{
   const channel=new MessageChannel();
   const timeout=setTimeout(()=>{
    channel.port1.close();
    reject(Error('La PWA no ha identificado su caché'));
   },1500);
   channel.port1.onmessage=({data})=>{
    clearTimeout(timeout);
    channel.port1.close();
    resolve(data.cacheName);
   };
   controller.postMessage({type:'EXAMINA_MORPHOLOGY_CACHE'},[channel.port2]);
  });
  cacheNames.set(controller,task);
  task.catch(()=>{if(cacheNames.get(controller)===task)cacheNames.delete(controller)});
 }
 return cacheNames.get(controller);
}
async function asset(path){
 const inline=document.getElementById(path==='lexicon-core/collatinus-school-glosses.json'?
  'examina-lexicon-glosses':embeddedPath(path));
 if(inline){
  const encoded=atob(inline.content.textContent);
  return Uint8Array.from(encoded,character=>character.charCodeAt(0)).buffer;
 }
 // WebKit puede interrumpir fetch al desconectar, incluso con un SW activo.
 // Leer directamente la caché activa evita pasar por su capa de red.
 const controller=navigator.serviceWorker?.controller;
 const cached=controller&&globalThis.caches&&await activeCacheName(controller).then(cacheName=>
  caches.match(new URL(path,location.href),{cacheName})).catch(()=>null);
 const response=cached||await fetch(path,{credentials:'same-origin'});
 if(!response.ok)throw Error('Recurso morfológico no disponible: '+path);
 return response.arrayBuffer();
}
async function text(buffer){
 if(new Uint8Array(buffer,0,Math.min(buffer.byteLength,2)).join(',')!=='31,139')
  return new TextDecoder().decode(buffer);
 const bytes=new ReadableStream({
  start(controller){controller.enqueue(new Uint8Array(buffer));controller.close()}
 });
 const stream=bytes.pipeThrough(new DecompressionStream('gzip'));
 return new Response(stream).text();
}
function readData(name,path){
 if(!Object.values(names).includes(name)||!/^data\/(?:[a-z]+\.(?:txt|json)|[fl]\/\d{1,3}\.txt)$/u.test(path))
  return Promise.reject(Error('Recurso morfológico desconocido'));
 return asset(base+name+'/'+path+'.gz');
}
// Los trabajadores reciben activos locales, incluso bajo file://.
// Las palabras y los análisis no salen del navegador.
function workerMain(name,decode){
 if(typeof DecompressionStream!=='function'){
  postMessage({type:'unavailable'});
  return;
 }
 let serial=0;
 const files=new Map();
 const read=path=>new Promise((resolve,reject)=>{
  const id=++serial;
  files.set(id,{resolve,reject});
  postMessage({type:'asset',id,path});
 });
 const engine=ExaminaMorphologyEngine.createReader(name,read);
 onmessage=async({data})=>{
  const {id,type,request,buffer,error}=data;
  if(type==='asset'){
   const pending=files.get(id);
   if(!pending)return;
   files.delete(id);
   try{
    if(error)throw Error(error);
    pending.resolve(await decode(buffer));
   }catch(failure){pending.reject(failure)}
  }else if(type==='query'){
   try{postMessage({id,results:await engine.query(request)})}
   catch(failure){postMessage({id,error:failure.message})}
  }
 };
 postMessage({type:'ready'});
}
const sessions=new Map();
function startWorker(name,language,source){
 const code=[...source,'('+workerMain.toString()+')('+JSON.stringify(name)+','+text.toString()+');'].join('\n');
 // WebKit puede tratar el arranque desde blob: como una carga de red.
 // Este código procede solo de los activos locales y el worker no hace fetch.
 const worker=new Worker('data:text/javascript;charset=utf-8,'+encodeURIComponent(code));
 const pending=new Map();
 let id=0,ready=false;
 let resolveStartup,rejectStartup;
 const startup=new Promise((resolve,reject)=>{resolveStartup=resolve;rejectStartup=reject});
 const startupTimeout=setTimeout(()=>failed(Error(name+': el trabajador no se ha iniciado')),4000);
 const session={
  query(request){
   return new Promise((resolve,reject)=>{
    const queryId=++id;
    const timeout=setTimeout(()=>failed(Error(name+': se agotó el tiempo de consulta')),30000);
    pending.set(queryId,{
     resolve:results=>{clearTimeout(timeout);resolve(results)},
     reject:error=>{clearTimeout(timeout);reject(error)}
    });
    worker.postMessage({id:queryId,type:'query',request});
   });
  }
 };
 function failed(error){
  clearTimeout(startupTimeout);
  worker.terminate();
  if(ready)sessions.delete(name);
  else rejectStartup(error);
  for(const item of pending.values())item.reject(error);
  pending.clear();
 }
 worker.onerror=event=>failed(Error(event.message||name+': no se pudo iniciar el motor'));
 worker.onmessage=async({data})=>{
  if(data.type==='ready'){
   clearTimeout(startupTimeout);
   ready=true;
   resolveStartup(session);
   return;
  }
  if(data.type==='unavailable'){
   failed(Error(name+': descompresión no disponible en el trabajador'));
   return;
  }
  if(data.type==='asset'){
   try{
    const buffer=await readData(language,data.path);
    worker.postMessage({type:'asset',id:data.id,buffer},[buffer]);
   }catch(error){worker.postMessage({type:'asset',id:data.id,error:error.message})}
   return;
  }
  const task=pending.get(data.id);
  if(!task)return;
  pending.delete(data.id);
  if(data.error)task.reject(Error(data.error));
  else task.resolve(data.results);
 };
 return startup;
}
async function start(name){
 const language=names[name];
 if(!language)throw Error('Motor morfológico desconocido');
 const source=await Promise.all([base+language+'/'+language+'.js','morphology-engine.js']
  .map(async path=>text(await asset(path))));
 try{return await startWorker(name,language,source)}
 catch{
  // Algunas vistas previas bloquean la creación de workers. Usar sus
  // mismos motores y activos en la página, solo al necesitarlos.
  const script=document.createElement('script');
  script.textContent=source.join('\n');
  document.head.append(script);
  script.remove();
  return root.ExaminaMorphologyEngine.createReader(name,async path=>text(await readData(language,path)));
 }
}
async function query(name,request){
 if(!sessions.has(name))sessions.set(name,start(name).catch(error=>{sessions.delete(name);throw error}));
 const results=await (await sessions.get(name)).query(request);
 return name==='Collatinus'&&root.ExaminaLexicon?root.ExaminaLexicon.enrich(results):results;
}
root.ExaminaMorphologyReaders={query,readAsset:async path=>text(await asset(path)),readText:async(name,path)=>text(await readData(names[name],path))};
})(globalThis);
