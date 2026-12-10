const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
(async()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','offline.html'),'utf8');
 const server=http.createServer((req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1100,height:900}});
  const errors=[];let downloads=0;
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/u,route=>{
   downloads++;
   return route.abort('blockedbyclient');
  });
  await page.addInitScript(()=>{
   addEventListener('DOMContentLoaded',()=>{
    const source=ExaminaMorphologyReaders.readText;
    window.__morphologyReads=0;
    ExaminaMorphologyReaders.readText=(...args)=>{
     window.__morphologyReads++;
     return source(...args);
    };
   },{once:true});
  });
  const url='http://127.0.0.1:'+server.address().port+'/offline.html';
  await page.goto(url,{waitUntil:'load'});
  await page.evaluate(()=>{
   const fixture=document.createElement('section');document.body.append(fixture);
   for(const id of ['offlineLemmaPanel','morphTeacherReview','greekDiscrepancyReview']){
    const node=document.getElementById(id);
    if(node){node.style.setProperty('display','block','important');fixture.append(node)}
   }
  });
  await page.locator('#offlineLemmaPanel').evaluate(el=>{const d=el.closest('details');if(d)d.open=true;});
  await page.locator('#greekDiscrepancyReview > details').evaluate(el=>el.open=true);
  await page.locator('#grReviewInstallEulexis').evaluate(el=>el.closest('details').open=true);
  await page.locator('#grReviewStatus').filter({hasText:'formas con discrepancias'}).waitFor();
  assert.equal(downloads,0,'No debe descargarse el corpus al abrir la PWA');
  await page.locator('#grReviewInstallEulexis').click();
  await page.locator('#grReviewInstallStatus').filter({hasText:/Eulexis instalado:/}).waitFor({timeout:60000});
  assert.equal(await page.evaluate(()=>window.__morphologyReads),161);
  assert.equal(downloads,0,'La preparación solo puede leer activos incrustados');
  assert.match(await page.locator('#grReviewInstallStatus').textContent(),/análisis del vocabulario/);
  assert.ok(await page.locator('#grReviewCard .greek-review-option').count()>1,
   'La tarjeta debe mostrar las interpretaciones locales');
  const before=downloads;
  await page.reload({waitUntil:'load'});
  await page.evaluate(()=>{
   const fixture=document.createElement('section');document.body.append(fixture);
   for(const id of ['offlineLemmaPanel','morphTeacherReview','greekDiscrepancyReview']){
    const node=document.getElementById(id);
    if(node){node.style.setProperty('display','block','important');fixture.append(node)}
   }
  });
  await page.locator('#offlineLemmaPanel').evaluate(el=>{const d=el.closest('details');if(d)d.open=true;});
  await page.locator('#greekDiscrepancyReview > details').evaluate(el=>el.open=true);
  await page.locator('#grReviewInstallEulexis').evaluate(el=>el.closest('details').open=true);
  await page.locator('#grReviewInstallStatus').filter({hasText:/Eulexis preparado:/}).waitFor();
  assert.equal(downloads,before,'La segunda visita debe cargar Eulexis sin red');
  assert.ok(await page.locator('#grReviewStatus').textContent().then(x=>/Eulexis importados/.test(x)));
  await page.locator('#grReviewRemoveEulexis').click();
  await page.locator('#grReviewInstallStatus').filter({hasText:/Datos personales de Eulexis borrados/}).waitFor();
  const cached=await page.evaluate(async()=>{
   const data=await window.ExaminaOfflineLemmatizer.load();
   return window.ExaminaEulexisLocal.load(data);
  });
  assert.equal(cached,null,'El usuario puede borrar el índice personal');
  assert.deepEqual(errors,[],'No debe haber errores JavaScript');
  console.log('Chromium: 161 fragmentos locales de Eulexis, persistencia offline y eliminación verificadas.');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
})().catch(e=>{console.error(e);process.exitCode=1});
