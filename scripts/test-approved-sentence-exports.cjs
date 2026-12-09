'use strict';
// Un examen automático intervenido por el docente debe exportar el texto
// vigente, incluso en el HTML autónomo sin acceso a otros recursos.
const {clickExamDownload}=require('./exam-export-test-helpers.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(__dirname,'..');
const artifacts=path.join(root,'test-artifacts','approved-sentence-exports');
const engineName=process.env.EXAM_TEST_BROWSER==='webkit'?'webkit':'chromium';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
 '.json':'application/json; charset=utf-8'};
const server=http.createServer((req,res)=>{
 const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '')||'index.html';
 const file=path.resolve(root,name);
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 fs.readFile(file,(error,bytes)=>{
  if(error){res.writeHead(404).end();return}
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
  res.end(bytes);
 });
});

function storedEntry(bytes,wanted){
 let pos=0;
 while(pos+30<=bytes.length&&bytes.readUInt32LE(pos)===0x04034b50){
  const method=bytes.readUInt16LE(pos+8),size=bytes.readUInt32LE(pos+18);
  const nameLength=bytes.readUInt16LE(pos+26),extraLength=bytes.readUInt16LE(pos+28);
  const name=bytes.toString('utf8',pos+30,pos+30+nameLength);
  const start=pos+30+nameLength+extraLength;
  assert(start+size<=bytes.length,'DOCX truncado: '+name);
  if(name===wanted){assert.equal(method,0);return bytes.toString('utf8',start,start+size)}
  pos=start+size;
 }
 throw Error('Falta el documento Word: '+wanted);
}

async function run(browser,file,courseId,scope){
 const label=file+'/'+courseId+'/'+scope;
 const context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
 if(file==='offline.html')await context.route('**/*',route=>
  new URL(route.request().url()).pathname==='/offline.html'?route.continue():route.abort());
 const page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('http://127.0.0.1:'+server.address().port+'/'+file,{waitUntil:'load'});
 await page.waitForFunction(()=>approvedSentenceBank.length===1300&&approvedReviewSentenceBank.length===1280&&!!window.ExaminaPdfExport);
 const initial=await page.evaluate(({courseId,scope})=>{
  for(const [id,value] of [['course',courseId],['model',courseId==='greek1'?'complete':'tablas'],['lang','es']]){
   const field=$(id);field.value=value;field.dispatchEvent(new Event('change',{bubbles:true}));
  }
  document.querySelectorAll('#unitChoices .unit-choice').forEach(box=>box.checked=units[Number(box.value)]==='UD6');
  $('sheetType').value=scope;$('sheetType').dispatchEvent(new Event('change',{bubbles:true}));
  $('count-sent').value='5';
  examSelectionCache.clear();generate();
  const panel=$('approvedSentenceControls');
  const mode=panel.querySelector('[data-mode]');
  // Ejercitar las ligaduras de las oraciones GENERADAS, no solo el texto manual.
  if(courseId==='latin1'&&scope==='exam')latin1ExamRotation=approvedSentenceBank.filter(row=>row.course==='latin1'&&!/[æœ]/iu.test(row.text)).map(row=>row.id);
  mode.value='automatic';mode.dispatchEvent(new Event('change',{bubbles:true}));
  const sentences=[...$('paper').querySelectorAll('[data-sentence-slot]')].map(slot=>slot.textContent);
  return {sentences,approved:sentences.every(text=>activeSentenceBank().some(row=>row.course===courseId&&row.text===text&&row.unit<=6))};
 },{courseId,scope});
 assert.equal(initial.sentences.length,5,label+': cantidad de oraciones');
 assert(initial.approved&&initial.sentences.every(Boolean),label+': generación automática incompleta');
 if(courseId==='latin1'&&scope==='exam')assert(initial.sentences.some(text=>/[æœ]/iu.test(text)),label+': no aparecen ligaduras en la generación');

 // Se edita la primera oración y se bloquea la segunda. Cambiar una tercera
 // conserva ambas decisiones y deja una muestra que mezcla las tres acciones.
 const edited=courseId==='greek1'?'ὁ μαθητὴς τὸ βιβλίον ἐν τῇ οἰκίᾳ γράφει.':courseId==='latin1'&&scope==='exam'?'Poeta puellæ de prœlio narrat.':'Magister puellis rosas atque tabulas dat.';
 const prepared=await page.evaluate(edited=>{
  const panel=$('approvedSentenceControls');
  const fields=panel.querySelectorAll('[data-rows] [data-sentence-editor]');
  fields[0].value=edited;fields[0].dispatchEvent(new InputEvent('input',{bubbles:true}));
  panel.querySelectorAll('[data-rows] .sentence-lock')[1].click();
  const oldThird=$('paper').querySelectorAll('[data-sentence-slot]')[2].textContent;
  panel.querySelectorAll('[data-rows] .sentence-regenerate')[2].click();
  $('saveDraft').click();$('restoreDraft').click();
  window.ExaminaFlushSentenceGlossary();
  const sentences=[...$('paper').querySelectorAll('[data-sentence-slot]')].map(slot=>slot.textContent);
  return {sentences,oldThird,
   locked:$('paper').querySelectorAll('[data-sentence-slot]')[1].hasAttribute('data-sentence-locked'),
   mayExport:window.ExaminaPdfExport.preflight(),
   score:JSON.stringify(window.ExaminaScoring.rows())};
 },edited);
 assert.equal(prepared.sentences[0],edited,label+': se pierde la edición manual');
 assert.equal(prepared.sentences[1],initial.sentences[1],label+': se modifica la oración bloqueada');
 assert.notEqual(prepared.sentences[2],prepared.oldThird,label+': «Otra» no sustituye la tercera oración');
 assert(prepared.locked&&prepared.mayExport,label+': borrador o exportación no disponibles');

 const prefix=scope==='review'?'ficha repaso':'ex';
 const wordWait=page.waitForEvent('download',{timeout:30000});
 await clickExamDownload(page,'docx');
 const wordDownload=await wordWait;
 assert.equal(wordDownload.suggestedFilename(),prefix+' ud6 '+({latin1:'lat1',latin4:'lat4',greek1:'gr1'}[courseId])+'.docx');
 const wordBytes=fs.readFileSync(await wordDownload.path());
 const wordXml=storedEntry(wordBytes,'word/document.xml');
 const wordText=await page.evaluate(xml=>{
  const parsed=new DOMParser().parseFromString(xml,'application/xml');
  if(parsed.querySelector('parsererror'))throw Error('XML Word no válido');
  return [...parsed.getElementsByTagNameNS('*','p')].map(paragraph=>
   [...paragraph.getElementsByTagNameNS('*','t')].map(node=>node.textContent).join('')).join('\n');
 },wordXml);
 for(const sentence of prepared.sentences)
  assert(wordText.includes(sentence),label+': el Word omite o cambia '+sentence);
 for(const removed of [initial.sentences[0],prepared.oldThird])
  if(!prepared.sentences.includes(removed))assert(!wordText.includes(removed),label+': el Word conserva texto sustituido');
 for(const controlLabel of ['Selección automática','Regenerar las no bloqueadas','Bloquear a','Bloquear b','Otra oración'])
  assert(!wordText.includes(controlLabel),label+': el Word incluye el control docente '+controlLabel);
 fs.writeFileSync(path.join(artifacts,engineName+'-'+scope+'-'+courseId+'-'+file+'.docx'),wordBytes);

 // Se observa la entrada del motor real sin sustituir el renderizador:
 // html2pdf rasteriza el documento, por lo que su PDF no ofrece una capa de
 // texto que pueda contrastarse mediante extracción de cadenas.
 if(file==='index.html')await page.addScriptTag({url:'http://127.0.0.1:'+server.address().port+'/vendor/html2pdf.bundle.min.js'});
 await page.evaluate(()=>{
  const prototype=window.html2pdf.Worker.prototype,original=prototype.from;
  window.approvedPdfInputs=[];
  prototype.from=function(source,...other){
   window.approvedPdfInputs.push({
    sentences:[...source.querySelectorAll('[data-sentence-slot]')].map(slot=>slot.textContent),
    hasControls:!!source.querySelector('#approvedSentenceControls,.no-print,button,input,select,[contenteditable]')
   });
   return original.call(this,source,...other);
  };
 });
 const [pdfDownload]=await Promise.all([
  page.waitForEvent('download',{timeout:120000}),clickExamDownload(page,'pdfDownload')
 ]);
 assert.equal(pdfDownload.suggestedFilename(),prefix+' ud6 '+({latin1:'lat1',latin4:'lat4',greek1:'gr1'}[courseId])+'.pdf');
 const pdfBytes=fs.readFileSync(await pdfDownload.path());
 assert.equal(pdfBytes.subarray(0,5).toString('ascii'),'%PDF-',label+': descarga PDF inválida');
 assert(pdfBytes.length>10000,label+': PDF vacío o truncado');
 const pdfSource=pdfBytes.toString('latin1');
 const pageCount=(pdfSource.match(/\/Type\s*\/Page\b/g)||[]).length;
 const imageCount=(pdfSource.match(/\/Subtype\s*\/Image\b/g)||[]).length;
 assert(pageCount>=1&&imageCount>=pageCount,label+': faltan páginas o imágenes del examen');
 const after=await page.evaluate(()=>({
  inputs:window.approvedPdfInputs,
  sentences:[...$('paper').querySelectorAll('[data-sentence-slot]')].map(slot=>slot.textContent),
  locked:$('paper').querySelectorAll('[data-sentence-slot]')[1].hasAttribute('data-sentence-locked'),
  score:JSON.stringify(window.ExaminaScoring.rows()),
  status:$('examinaPdfStatus').dataset.error
 }));
 assert.equal(after.status,'false',label+': el exportador PDF notificó un error');
 assert(after.inputs.length>=1,label+': no se inspeccionó la entrada del PDF real');
 for(const input of after.inputs){
  assert.deepEqual(input.sentences,prepared.sentences,label+': el PDF no recibe las oraciones vigentes');
  assert.equal(input.hasControls,false,label+': el PDF recibe controles docentes');
 }
 assert.deepEqual(after.sentences,prepared.sentences,label+': exportar modifica el texto editable');
 assert.equal(after.score,prepared.score,label+': exportar modifica la puntuación');
 assert(after.locked,label+': exportar elimina el bloqueo');
 assert.deepEqual(errors,[],label+': errores JavaScript');
 fs.writeFileSync(path.join(artifacts,engineName+'-'+scope+'-'+courseId+'-'+file+'.pdf'),pdfBytes);
 console.log(label+': cinco oraciones automáticas, edición, bloqueo, «Otra», borrador y DOCX/PDF reales OK');
 await context.close();
}

(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 fs.mkdirSync(artifacts,{recursive:true});
 let browser;
 try{
  browser=await (engineName==='webkit'?webkit:chromium).launch({headless:true});
  for(const file of ['index.html','offline.html'])for(const course of ['latin4','latin1','greek1'])
   for(const scope of ['exam','review'])await run(browser,file,course,scope);
 }finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
})().catch(error=>{console.error(error);process.exitCode=1});
