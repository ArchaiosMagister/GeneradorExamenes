'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'suite.css'),'utf8');
const offline=fs.readFileSync(path.join(root,'offline.html'),'utf8');
assert(offline.includes('<style>'+source+'</style>'),'La hoja responsive del HTML autónomo debe ser la misma');
assert(!source.includes('@media print'),'La interfaz no debe modificar el papel al imprimir');
const server=http.createServer((request,response)=>{
 const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname).replace(/^\/+/,'')||'index.html';
 const file=path.resolve(root,pathname);
 if(!file.startsWith(root+path.sep)){response.writeHead(403).end();return;}
 fs.readFile(file,(error,data)=>{
  if(error){response.writeHead(404).end();return;}
  response.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=utf-8':
   file.endsWith('.js')?'text/javascript; charset=utf-8':
   file.endsWith('.json')?'application/json; charset=utf-8':file.endsWith('.css')?'text/css':'application/octet-stream');
  response.end(data);
 });
});
function same(numbers,why){
 assert(numbers.length>=2,why+': falta grupo de botones');
 assert(Math.max(...numbers)-Math.min(...numbers)<1.01,why+': tamaños distintos '+numbers.join(', '));
}
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const browser=await chromium.launch({headless:true});
 try {
  for(const file of ['index.html','offline.html']){
   const page=await browser.newPage({viewport:{width:1440,height:850}});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   try {
    await page.goto('http://127.0.0.1:'+server.address().port+'/'+file,{waitUntil:'load'});
    await page.waitForFunction(()=>!!document.getElementById('suiteExpand')&&!!document.getElementById('examPreviewActions'));
    for(const width of [1440,1024,820,390,320]){
     await page.setViewportSize({width,height:850});
     for(const appearance of ['light','dark','oled']){
      const result=await page.evaluate(appearance=>{
       document.documentElement.dataset.appearance=appearance;
       const info=selector=>{
        const parent=document.querySelector(selector);
        const all=Array.from(parent.querySelectorAll(':scope > button'));
        const children=all.filter(button=>!button.hidden);
        const bounds=parent.getBoundingClientRect();
        return {
         total:all.length,
         ids:all.map(button=>button.id),
         widths:children.map(el=>el.getBoundingClientRect().width),
         heights:children.map(el=>el.getBoundingClientRect().height),
         within:children.every(el=>{
          const r=el.getBoundingClientRect();
          return r.left>=bounds.left-1&&r.right<=bounds.right+1&&r.width>0&&r.height>0
           &&el.scrollHeight<=el.clientHeight+2;
         })
        };
       };
       const docx=getComputedStyle(document.getElementById('docx')).backgroundColor;
       const pdf=getComputedStyle(document.getElementById('pdfDownload')).backgroundColor;
       const buttons=Array.from(document.querySelectorAll('.vocab-tabbar > button'));
       const navOneLine=buttons.every(button=>{
        const css=getComputedStyle(button);
        return css.whiteSpace==='nowrap'&&button.getBoundingClientRect().height<=45
         &&button.scrollWidth<=button.clientWidth+2&&button.scrollHeight<=button.clientHeight+2;
       });
       const navSameRow=buttons.every(button=>
        Math.abs(button.getBoundingClientRect().top-buttons[0].getBoundingClientRect().top)<1);
       const selected=buttons.find(button=>button.classList.contains('active'));
       const navDistinct=!!selected&&buttons.some(button=>!button.classList.contains('active')&&
         getComputedStyle(button).backgroundColor!==getComputedStyle(selected).backgroundColor);
       return {nav:info('.vocab-tabbar'),toolbar:info('#examPreviewActions'),docx,pdf,navOneLine,navSameRow,navDistinct};
      },appearance);
      const where=file+'/'+width+'/'+appearance;
      assert.equal(result.nav.total,2,where+': deben existir dos espacios principales');
      assert.deepEqual(result.toolbar.ids.sort(),
       ['docx','examRefinementReview','generate','pdfDownload','print','redoGeneration','restoreDraft','saveDraft','suiteExpand','undoGeneration'],
       where+': faltan acciones de edición y entrega');
      same(result.nav.heights,where+' cabecera altura');
      same(result.toolbar.heights,where+' acciones altura');
      assert(result.nav.within&&result.navSameRow&&result.navOneLine,where+': pestañas recortadas o en filas distintas');
      assert(result.navDistinct,where+': la pestaña activa no destaca');
      assert(result.toolbar.within,where+': una acción desborda o recorta su texto');
      assert.notEqual(result.docx,result.pdf,where+': falta jerarquía entre acciones');
     }
    }
    assert.deepEqual(errors,[],file+': errores de JavaScript');
   } finally {await page.close();}
  }
  console.log('Botones uniformes y sin desbordamientos: 5 anchuras, 3 apariencias, web y autónoma');
 } finally {await browser.close();await new Promise(ok=>server.close(ok));}
})().catch(error=>{console.error(error);process.exitCode=1});
