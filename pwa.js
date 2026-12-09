/* Gestión PWA no intrusiva: sin recargas automáticas ni cambios en los exámenes. */
(function(){
 'use strict';
 const panel=document.getElementById('pwaPanel');
 if(!panel||!('serviceWorker' in navigator)||
    !/^https?:$/.test(location.protocol)||location.pathname.endsWith('/offline.html'))return;
 const byId=id=>document.getElementById(id);
 const status=byId('pwaStatus'),note=byId('pwaNote');
 const install=byId('pwaInstall'),persist=byId('pwaPersist');
 const update=byId('pwaUpdate'),reload=byId('pwaReload');
 let registration=null,installPrompt=null,applyingUpdate=false;
 let hadController=!!navigator.serviceWorker.controller,ready=false;
 const language=byId('lang');
 const tr=(es,va)=>language.value==='va'?va:es;
 let noteText=[];
 panel.hidden=false;
 function paint(){
  status.textContent=!navigator.onLine
   ?(ready?tr('Sin conexión · aplicación disponible','Sense connexió · aplicació disponible'):
    tr('Sin conexión · caché no preparada','Sense connexió · memòria cau sense preparar'))
   :(ready?tr('Preparada para funcionar sin conexión','Preparada per a funcionar sense connexió'):
    tr('Preparando uso sin conexión…','Preparant l’ús sense connexió…'));
  install.textContent=tr('Instalar','Instal·la');
  persist.textContent=tr('Proteger almacenamiento','Protegix l’emmagatzematge');
  update.textContent=tr('Preparar actualización','Prepara l’actualització');
  reload.textContent=tr('Recargar versión nueva','Recarrega la versió nova');
  note.textContent=noteText.length?tr(...noteText):'';
 }
 function guidance(es,va){noteText=[es,va];paint()}
 language.addEventListener('change',paint);
 function showWaiting(){
  if(!registration?.waiting||applyingUpdate)return;
  update.hidden=false;
  guidance('Nueva versión preparada. Guarda el borrador antes de actualizar: la página no se recargará sola.','Hi ha una versió nova. Guarda l’esborrany abans d’actualitzar.');
 }
 function readyToReload(){
  update.hidden=true;reload.hidden=false;
  guidance('Versión nueva activada. Guarda o exporta el borrador antes de recargar.','Versió nova activada. Guarda o exporta l’esborrany abans de recarregar.');
 }
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  const wasControlled=hadController;hadController=true;ready=true;paint();
  if(wasControlled||applyingUpdate)readyToReload();
 });
 install.addEventListener('click',async()=>{
  if(!installPrompt)return;
  const prompt=installPrompt;installPrompt=null;install.hidden=true;
  try{await prompt.prompt();await prompt.userChoice}
  catch{guidance('Puedes instalarla desde el menú del navegador cuando esté disponible.','Pots instal·lar-la des del menú del navegador quan estiga disponible.')}
 });
 window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();installPrompt=event;install.hidden=false;
 });
 window.addEventListener('appinstalled',()=>{install.hidden=true;installPrompt=null});
 byId('pwaDataBackup').addEventListener('click',()=>{
  const backup=byId('examinaBackupExport');
  (backup||byId('exportData'))?.click();
  guidance('Se ha solicitado una copia unificada de los datos y del borrador visible. Guarda el JSON fuera de este dispositivo.','S’ha sol·licitat una còpia unificada de les dades i de l’esborrany.');
 });
 byId('pwaExamBackup').addEventListener('click',()=>{
  byId('downloadDraft')?.click();
  guidance('Se ha solicitado la descarga del borrador. Conserva también una copia de tus datos.','S’ha sol·licitat la descàrrega de l’esborrany.');
 });
 if(navigator.storage?.persist&&navigator.storage?.persisted){
  navigator.storage.persisted().then(granted=>{
   if(!granted)persist.hidden=false;
  }).catch(()=>{});
  persist.addEventListener('click',async()=>{
   try{
    const granted=await navigator.storage.persist();
    if(granted){
     persist.hidden=true;
     guidance('Almacenamiento persistente concedido. Sigue conservando copias de seguridad.','Emmagatzematge persistent concedit.');
    }else guidance('El navegador no concedió persistencia. Exporta regularmente tus datos.','El navegador no ha concedit persistència.');
   }catch{guidance('No se pudo solicitar persistencia. Exporta copias de seguridad.')}
  });
 }
 update.addEventListener('click',()=>{
  if(!registration?.waiting)return;
  applyingUpdate=true;update.hidden=true;
  guidance('Activando versión nueva; no se recargará el examen hasta que lo autorices.','S’està activant la versió nova.');
  registration.waiting.postMessage({type:'SKIP_WAITING'});
 });
 reload.addEventListener('click',()=>{
  if(!window.confirm(tr('¿Has guardado o exportado el examen?','Has guardat o exportat l’examen?')))return;
  location.reload();
 });
 window.addEventListener('online',()=>{paint();registration?.update().catch(()=>{})});
 window.addEventListener('offline',paint);
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&navigator.onLine)registration?.update().catch(()=>{});
 });
 paint();
 navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(async reg=>{
  registration=reg;
  const watch=worker=>{
   if(!worker)return;
   worker.addEventListener('statechange',()=>{
    if(worker.state==='installed'&&navigator.serviceWorker.controller)showWaiting();
   });
  };
  watch(reg.installing);
  reg.addEventListener('updatefound',()=>watch(reg.installing));
  if(reg.waiting)showWaiting();
  try{
   await navigator.serviceWorker.ready;
   ready=true;paint();
   if(!('onbeforeinstallprompt' in window))
    guidance('Puedes añadirla a la pantalla de inicio desde el navegador. Exporta tus copias periódicamente.','Pots afegir-la a la pantalla d’inici des del navegador.');
  }catch(error){guidance('No se pudo preparar la caché: '+error.message,'No s’ha pogut preparar la memòria cau: '+error.message)}
  reg.update().catch(()=>{});
 }).catch(error=>{
  ready=false;paint();guidance('No se pudo activar el modo sin conexión: '+error.message,'No s’ha pogut activar el mode sense connexió: '+error.message);
 });
})();
