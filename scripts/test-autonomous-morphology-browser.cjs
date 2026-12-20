'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(process.env.CI_SITE_DIR||path.join(__dirname,'..'));
const artifacts=process.env.MORPHOLOGY_TEST_ARTIFACTS;
const prefix='/examina/';
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css',
 '.webmanifest':'application/manifest+json','.png':'image/png','.woff2':'font/woff2'};
let denyServer=false;
const server=http.createServer(async(req,res)=>{
 if(denyServer){res.writeHead(503).end();return}
 const url=new URL(req.url,'http://127.0.0.1');
 if(!url.pathname.startsWith(prefix)){res.writeHead(404).end();return}
 const file=path.resolve(root,url.pathname.slice(prefix.length)||'index.html');
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 try{
  const bytes=await fs.readFile(file);
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(bytes);
 }catch{res.writeHead(404).end()}
});
const within=(locator,re)=>locator.evaluate((node,source)=>new RegExp(source,'u').test(node.textContent),re.source);
function zipEntry(bytes,wanted){
 for(let pos=0;pos+30<=bytes.length&&bytes.readUInt32LE(pos)===0x04034b50;){
  const count=bytes.readUInt16LE(pos+26),extra=bytes.readUInt16LE(pos+28);
  const start=pos+30+count+extra,size=bytes.readUInt32LE(pos+18);
  if(bytes.toString('utf8',pos+30,pos+30+count)===wanted)return bytes.toString('utf8',start,start+size);
  pos=start+size;
 }
 throw Error('Archivo ausente del Word: '+wanted);
}
async function configure(page,course,model,unit){
 await page.evaluate(({course,model,unit})=>{
  for(const [id,value] of [['course',course],['model',model]]){
   const control=document.getElementById(id);
   control.value=value;control.dispatchEvent(new Event('change',{bubbles:true}));
  }
  const unitsList=[...document.querySelectorAll('#unitChoices .unit-choice')];
  const target=unitsList.find(el=>units[Number(el.value)]===unit);
  if(!target)throw Error('Unidad no disponible: '+course+'/'+unit);
  for(const option of unitsList)option.checked=option===target;
  target.dispatchEvent(new Event('change',{bubbles:true}));
  document.getElementById('examFinalMode').checked=false;
  generate();
 },{course,model,unit});
}
async function edit(page,word,expect,{formsOnly=false,menu=false}={}){
 const forms='#paper [data-analysis-slot] > i[data-exam-editor-link],#paper [data-greek-form-surface][data-exam-editor-link]';
 const verbs='#paper .reference-verb-table tbody td:first-child > i[data-exam-editor-link]';
 const id=await page.locator(formsOnly?forms:verbs+','+forms).first()
  .getAttribute('data-exam-editor-link');
 const preview=page.locator('#paper [data-exam-editor-link='+JSON.stringify(id)+']');
 const input=page.locator('input[data-exam-editor-link='+JSON.stringify(id)+']');
 await (menu?input:preview).evaluate((target,value)=>{
  if(target.tagName==='INPUT')target.value=value;
  else target.textContent=value;
  target.dispatchEvent(new InputEvent('input',{data:value,bubbles:true,inputType:'insertText'}));
 },word);
 assert.equal(await input.inputValue(),word);
 assert.equal(await preview.textContent(),word);
 if(expect)await page.waitForFunction(({id,source})=>{
  const target=document.querySelector('#paper [data-exam-editor-link='+JSON.stringify(id)+']');
  return new RegExp(source,'u').test(target?.nextElementSibling?.textContent.normalize('NFC')||'');
 },{id,source:expect.source});
 return preview.locator('xpath=following-sibling::*[1]');
}
async function morphologyRegressions(page){
 for(const [course,model,early,late] of [
  ['latin1','morf','UD3','UD4'],['latin4','tablas','UD5','UD6']
 ]){
  await configure(page,course,model,early);
  const normalize=text=>text.normalize('NFD').replace(/\p{M}/gu,'').replace(/\s+/gu,' ').trim();
  for(const [word,options] of [['oppugnant',{menu:true}],['oppugnent',{menu:true}],['oppugnarent',{}]]){
   const citation=await edit(page,word,undefined,options);
   assert.equal(normalize(await citation.textContent()),'(oppugno, 1ª)',course+'/'+early+'/'+word);
  }
  for(const [word,expected] of [['essem','(sum, irr. / edo, irr.)'],['fuissem','(sum, irr.)'],
   ['duxissent','(duco, 3ª)']]){
   const citation=await edit(page,word,undefined,{menu:word!=='duxissent'});
   assert.equal(normalize(await citation.textContent()),expected,course+'/'+early+'/'+word);
  }
  await configure(page,course,model,late);
  for(const word of ['oppugnent','oppugnaverint']){
   const citation=await edit(page,word,undefined,{menu:true});
   assert.equal(normalize(await citation.textContent()),'(oppugno, oppugnavi, oppugnatum, 1ª)');
  }
  for(const [word,expected] of [['essem','(sum, fui –, irr. / edo, edi, esum, irr.)'],
   ['fuissem','(sum, fui –, irr.)'],['duxissent','(duco, duxi, ductum, 3ª)']]){
   const citation=await edit(page,word,undefined,{menu:word==='duxissent'});
   assert.equal(normalize(await citation.textContent()),expected,course+'/'+late+'/'+word);
  }
  const audeo=await edit(page,'ausim',/ausus sum/u);
  assert.match(normalize(await audeo.textContent()),/audeo, ausus sum, 2ª/u);
  assert.match(normalize(await (await edit(page,'Sophoclae',/Sophocles/u,{formsOnly:true})).textContent()),/Sophocles/u);
 }
 await configure(page,'greek1','morphology','UD8');
 for(const [word,citation] of [['ἁρμονίαιν',/ἁρμονία/u],['εἰκόνοιν',/εἰκών/u],
  ['κόσμοιν',/κόσμος/u],['δερμάτοιν',/δέρμα/u],['δῠ́ναμῐ',/δύναμις/u]]){
  await edit(page,word,citation,{formsOnly:true,menu:true});
 }
 await edit(page,'γεγραμμένοι γὰρ εἰσίν',/γράφω/u);
 await edit(page,'ἀπολιπεῖν',/ἀπολείπω/u); // respaldo Eulexis fuera de la forma docente
}
async function download(page,pdf,filename){
 const waiting=page.waitForEvent('download',{timeout:45000});
 const finished=page.evaluate(pdf=>pdf?ExaminaPdfExport.generate():exportWord(),pdf);
 const file=await waiting;
 await finished;
 const bytes=await fs.readFile(await file.path());
 if(artifacts)await fs.writeFile(path.join(artifacts,filename),bytes);
 return bytes;
}
async function readBoth(page){
 const result=await page.evaluate(async()=>{
  const [lat,grc,compound]=await Promise.all([
   ExaminaMorphologyReaders.query('Collatinus','flagitaverint'),
   ExaminaMorphologyReaders.query('Eulexis','θριξί'),
   ExaminaMorphologyReaders.query('Eulexis','γεγραφώς ἔσται')
  ]);
  return {lat:lat.map(r=>r.citation),greek:grc.filter(r=>r.exact).map(r=>r.citation),
   compound:compound.map(r=>r.lemme)};
 });
 assert(result.lat.includes('flagito, flagitavi, flagitatum (1ª)'),JSON.stringify(result));
 assert(result.greek.includes('θρίξ, τριχός, ἡ'),JSON.stringify(result));
 assert(result.compound.includes('γράφω'),JSON.stringify(result));
}
async function sentenceGlosses(page){
 for(const [course,model,unit,text,citation] of [
  ['latin1','mixto','UD3','Oppugnent.','oppugno'],
  ['latin1','mixto','UD3','Dissimulavisset.','dissimulo'],
  ['latin1','mixto','UD7','Dissimulavisset.','dissimulo'],
  ['greek1','complete','UD8','Κροκόδειλον βλέπει. πεπαιδευμένοι εἰσίν. γεγραμμένοι γὰρ εἰσίν.','κροκόδειλος']
 ]){
  await configure(page,course,model,unit);
  await page.evaluate(value=>{
   $('autoGloss').checked=true;
   $('count-sent').value='1';
   $('newSentences').value=value;
   $('newSentences').dispatchEvent(new Event('input',{bubbles:true}));
   generate();
  },text);
  await page.waitForFunction(value=>[...document.querySelectorAll('#examSentenceGlossary .gloss-item')]
   .some(node=>node.textContent.toLowerCase().normalize('NFC').includes(value)),citation);
  if(citation==='dissimulo'){
   const entry=await page.locator('#examSentenceGlossary .gloss-item').filter({hasText:'dissimulo'}).textContent();
   // El respaldo puede aportar una traducción sin cambiar la conjugación exigible.
   const [head,...gloss]=entry.split(':');
   if(gloss.length)assert.match(gloss.join(':'),/disimular/u);
   assert.match(head,unit==='UD3'?/^dissimulo\s+\(1ª\)$/u:/dissimulo, dissimulavi, dissimulatum/u);
  }
  assert.equal(await page.locator('#newSentences').inputValue(),text);
 }
 await page.waitForFunction(()=>[...document.querySelectorAll('.exam-passive-choice')]
  .some(node=>node.options.length>=3&&node.textContent.normalize('NFC').includes('παιδεύω')));
 await page.waitForFunction(()=>[...document.querySelectorAll('.exam-passive-choice')]
  .some(node=>node.getAttribute('aria-label')==='γεγραμμένοι γὰρ εἰσίν'&&node.textContent.normalize('NFC').includes('γράφω')));
}
async function examExports(page){
 await configure(page,'latin4','tablas','UD5');
 const before=await edit(page,'flagitaverint',/\bflagito\b/u);
 assert(await within(before,/flagito, 1ª/u));
 assert.doesNotMatch(await before.textContent(),/flagitavi/);
 await configure(page,'latin4','tablas','UD6');
 const later=await edit(page,'flagitaverint',/flagitavi/u);
 assert.equal(await later.locator('i').textContent(),'flagito, flagitavi, flagitatum');
 assert.match(await later.textContent(),/flagitatum, 1ª\)/u);
 await edit(page,'dissimulavissem');
 const lat=await download(page,false,'latin-morfologia.docx');
 const latXml=zipEntry(lat,'word/document.xml');
 assert.match(latXml,/<w:i\/><\/w:rPr><w:t xml:space="preserve">dissim[\p{L}, ]+dissimulatum<\/w:t>/u);
 assert.match(latXml,/<w:r><w:t xml:space="preserve">, 1ª\)/u);
 assert.doesNotMatch(latXml,/Solucionario|pluscuamperfecto de subjuntivo/i);
 const pdfLatin=await download(page,true,'latin-morfologia.pdf');
 assert.equal(pdfLatin.toString('ascii',0,4),'%PDF');
 await configure(page,'greek1','morphology','UD8');
 const greek=await edit(page,'πεπαιδευμένοι εἰσίν',/παιδεύω/u);
 assert.equal(await greek.locator('i').count(),0);
 assert.equal(await greek.evaluate(node=>getComputedStyle(node).fontStyle),'normal');
 await edit(page,'ἀπολιπεῖν'); // Word debe esperar el análisis pendiente.
 const grc=await download(page,false,'griego-morfologia.docx');
 const grcXml=zipEntry(grc,'word/document.xml');
 assert.match(grcXml.normalize('NFC'),/ἀπολιπεῖν/u);
 assert.match(grcXml.normalize('NFC'),/ἀπολείπω/u);
 assert(!/<w:i\/>|Solucionario|infinitivo de aoristo|ἀπολείψω/iu.test(grcXml.normalize('NFC')),
  'El Word griego debe conservar la cita breve en redonda y las casillas de respuesta vacías');
 const pdfGreek=await download(page,true,'griego-morfologia.pdf');
 assert.equal(pdfGreek.toString('ascii',0,4),'%PDF');
}
(async()=>{
 if(artifacts)await fs.mkdir(artifacts,{recursive:true});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const engine=process.env.EXAM_TEST_BROWSER==='webkit'?webkit:chromium;
 const browser=await engine.launch({headless:true});
 const errors=[],blocked=[];
 try{
  const mobile={viewport:{width:820,height:1180},isMobile:true,hasTouch:true,acceptDownloads:true};
  const web=await browser.newContext(mobile);
  await web.route(url=>/^https?:$/u.test(url.protocol)&&url.origin!==origin,route=>{
   const url=new URL(route.request().url());
   blocked.push(url.hostname+url.pathname);
   return route.abort('blockedbyclient');
  });
  const page=await web.newPage();
  page.on('pageerror',error=>errors.push(String(error)));
  await page.goto(origin+prefix,{waitUntil:'load'});
  assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').filter(
   entry=>/vendor\/morphology\//u.test(entry.name)).length),0,'Carga prematura de motores en la ventana');
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const cached=await page.evaluate(async()=>{
   const entries=await Promise.all((await caches.keys()).map(key=>caches.open(key).then(cache=>cache.keys())));
   return new Set(entries.flat().filter(entry=>entry.url.includes('/vendor/morphology/')).map(entry=>entry.url)).size;
  });
  assert.equal(cached,167);
  denyServer=true;
  if(engine===chromium)await web.setOffline(true);
  await page.reload({waitUntil:'load'});
  await web.setOffline(true);
  await readBoth(page);
  await sentenceGlosses(page);
  await morphologyRegressions(page);
  await configure(page,'greek1','morphology','UD1');
  await edit(page,'ἀπολιπεῖν',/ἀπολείπω/u);
  await web.close();
  const file=await browser.newContext(mobile);
  await file.route(/^https?:\/\//u,route=>{
   blocked.push(route.request().url());return route.abort('blockedbyclient');
  });
  const standalone=await file.newPage();
  standalone.on('pageerror',error=>errors.push(String(error)));
  await standalone.goto(pathToFileURL(path.join(root,'offline.html')).href,{waitUntil:'load'});
  await file.setOffline(true);
  await readBoth(standalone);
  await morphologyRegressions(standalone);
  await examExports(standalone);
  const limited=await file.newPage();
  limited.on('pageerror',error=>errors.push(String(error)));
  await limited.addInitScript(()=>{
   globalThis.Worker=class {
    constructor(){throw new DOMException('Trabajador bloqueado en la vista previa','SecurityError')}
   };
  });
  await file.setOffline(false);
  await limited.goto(pathToFileURL(path.join(root,'offline.html')).href,{waitUntil:'load'});
  await file.setOffline(true);
  await readBoth(limited);
  assert.deepEqual(blocked,[],'Se intentó acceder a un origen externo bloqueado');
  assert.deepEqual(errors,[],'Errores de navegador');
  console.log(engine.name()+': carga diferida, PWA precargada, file:// sin red también con workers bloqueados, unidades, Word y PDF en latín y griego.');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
})().catch(error=>{console.error(error);process.exitCode=1});
