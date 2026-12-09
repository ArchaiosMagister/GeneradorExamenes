'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(__dirname,'..');
const engine=process.env.EXAM_TEST_BROWSER==='webkit'?webkit:chromium;
const captures=process.env.EXAM_GLOSS_SCREENSHOTS;
if(captures)fs.mkdirSync(captures,{recursive:true});
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/,'')||'index.html');
 if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
 fs.readFile(file,(e,data)=>{if(e){res.writeHead(404).end();return;}
 const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.json':'application/json','.css':'text/css','.woff2':'font/woff2'};
 res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(data)});
});
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const browser=await engine.launch({headless:true});
 try{
  for(const file of ['index.html','offline.html']){
   const page=await browser.newPage({viewport:{width:1280,height:900},acceptDownloads:true});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   try{
    await page.goto('http://127.0.0.1:'+server.address().port+'/'+file,{waitUntil:'load'});
    await page.waitForFunction(()=>!!document.getElementById('newSentences'));
    await page.evaluate(()=>{
     for(const [id,value] of [['course','latin1'],['model','mixto']]){
      const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));
     }
     const input=document.getElementById('newSentences');input.value='Galli pugnant.\nBona sunt.';
     input.dispatchEvent(new Event('input',{bubbles:true}));generate();
    });
    const trigger=page.locator('#examRefinementReview');
    const indicator=trigger.locator('.exam-gloss-warning-icon');
    const dialog=page.locator('#examGlossReviewDialog');
    const pending=dialog.locator('#examGlossPending'),selected=dialog.locator('#examGlossSelected');
    const glossary=page.locator('#examSentenceGlossary');
    assert(await indicator.isVisible());
    assert.match(await trigger.getAttribute('title'),/2 lecturas por resolver/);
    for(const [width,height] of [[1280,900],[1180,820],[820,1180],[390,740],[360,720]]){
     await page.setViewportSize({width,height});
     if(width<=900)await page.locator('#examPreviewTab').click();
     await trigger.click();
     assert(await dialog.isVisible());
     assert.equal(await glossary.locator('select,button,.exam-gloss-review-workspace').count(),0);
     for(const appearance of ['light','dark','oled']){
      const display=await page.evaluate(appearance=>{
       document.documentElement.dataset.appearance=appearance;
       const panel=document.querySelector('#examGlossReviewDialog');
       const scroll=panel.querySelector('.exam-reading-scroll');
       const rows=[...panel.querySelectorAll('.exam-gloss-review-choice')],box=panel.getBoundingClientRect();
       return {
        width:box.width,viewport:document.documentElement.clientWidth,
        noOverflow:scroll.scrollWidth<=scroll.clientWidth+1&&rows.every(row=>{
         const r=row.getBoundingClientRect(),sel=row.querySelector('select').getBoundingClientRect();
         return r.width>0&&r.left>=box.left-1&&r.right<=box.right+1&&sel.left>=r.left-1&&sel.right<=r.right+1;
        }),
        heights:rows.map(row=>row.querySelector('select').getBoundingClientRect().height),
        selects:rows.length>=2&&rows.every(row=>row.querySelector('.exam-review-context')&&row.querySelector('select')?.options.length>1),
        ink:getComputedStyle(panel).color,
        bg:getComputedStyle(panel).backgroundColor
       };
      },appearance);
      const where=engine.name()+'/'+file+'/'+width+'/'+appearance;
      assert(display.selects&&display.noOverflow,where+': candidatos invisibles o controles desbordados');
      if(width<=390)assert(Math.abs(display.width-display.viewport)<=1&&display.heights.every(height=>height>=44),
       where+': ancho '+display.width+'/'+display.viewport+' y alturas '+display.heights.join(', '));
      assert.notEqual(display.ink,display.bg,where+': texto invisible');
      if(appearance==='oled')assert.equal(display.bg,'rgb(0, 0, 0)',where+': el diálogo OLED debe usar negro puro');
      if(captures&&file==='offline.html'&&((width===1280&&appearance==='light')||(width===820&&appearance==='dark')||(width===390&&appearance==='oled')))
       await page.screenshot({path:path.join(captures,engine.name()+'-'+width+'-'+appearance+'.png')});
     }
     await page.keyboard.press('Escape');
     assert(!(await dialog.isVisible()));
     await page.waitForFunction(()=>document.activeElement.id==='examRefinementReview');
    }
    await trigger.click();
    const galli=pending.locator('.exam-gloss-review-choice').filter({has:page.locator('.exam-review-form').filter({hasText:/^Galli$/})});
    const adjective=await galli.locator('option').filter({hasText:'Gallus, –a, –um'}).first().getAttribute('value');
    const noun=await galli.locator('option').filter({hasText:/Galli,.*orum/}).first().getAttribute('value');
    const before=await page.locator('[data-sentence-slot]').allTextContents();
    await galli.locator('select').selectOption(adjective);
    await dialog.locator('[data-reading-tab=selected]').click();
    const chosen=selected.getByRole('combobox',{name:'Lectura de Galli'});
    assert.equal(await chosen.inputValue(),adjective);
    await chosen.selectOption(noun);
    assert.equal(await chosen.inputValue(),noun);
    assert.match(await glossary.locator('.final-gloss').textContent(),/Galli/);
    assert.deepEqual(await page.locator('[data-sentence-slot]').allTextContents(),before);
    await page.waitForFunction(()=>Object.values(JSON.parse(localStorage.getItem('examina_autosaved_draft_v1')).glossReadings)
     .some(row=>row.lemma==='galli'));
    await chosen.selectOption('');
    await dialog.locator('[data-reading-tab=pending]').click();
    assert.equal(await galli.locator('select').inputValue(),'');
    await dialog.locator('[data-close-review]').click();
    await page.locator('#examQuestionsTab').click();
    await page.evaluate(()=>{
     $('lang').value='va';$('lang').dispatchEvent(new Event('change',{bubbles:true}));
    });
    await page.locator('#examPreviewTab').click();
    await trigger.click();
    assert.equal(await dialog.locator('h2').textContent(),'Lectures del glossari');
    assert.match(await dialog.locator('[data-reading-tab=selected]').textContent(),/^Triades/);
    await dialog.locator('[data-close-review]').click();

    let downloadCount=0;
    page.on('download',()=>downloadCount++);
    const warning=page.locator('#examGlossExportWarning');
    const confirm=warning.getByRole('button',{name:'Descarrega igualment'});
    await page.locator('#docx').click();
    assert(await warning.isVisible());
    assert.match(await warning.locator('p').textContent(),/Queden 2 lectures per resoldre en el glossari/);
    assert.equal(downloadCount,0);
    await warning.getByRole('button',{name:'Cancel·la',exact:true}).click();
    assert(!(await warning.isVisible()));
    assert.equal(downloadCount,0);
    await page.locator('#pdfDownload').click();
    assert(await warning.isVisible());
    await warning.getByRole('button',{name:'Revisa les lectures'}).click();
    assert(await pending.isVisible());
    assert.equal(downloadCount,0);
    await dialog.locator('[data-close-review]').click();
    for(const [id,extension,signature] of [['docx','docx','PK'],['pdfDownload','pdf','%PDF-']]){
     await page.locator('#'+id).click();
     assert(await warning.isVisible());
     if(captures&&file==='offline.html'&&id==='pdfDownload')
      await page.screenshot({path:path.join(captures,engine.name()+'-aviso-exportacion.png')});
     const [download]=await Promise.all([page.waitForEvent('download'),confirm.click()]);
     assert(download.suggestedFilename().endsWith('.'+extension));
     assert.equal(fs.readFileSync(await download.path()).subarray(0,signature.length).toString('ascii'),signature);
    }
    assert.equal(downloadCount,2);
    await trigger.click();
    await galli.locator('select').selectOption(noun);
    assert.match(await trigger.getAttribute('title'),/Queda una lectura/);
    await pending.locator('.exam-gloss-lemma').selectOption({index:1});
    assert(!(await indicator.isVisible()));
    assert.equal(await trigger.getAttribute('aria-describedby'),null);
    await dialog.locator('[data-close-review]').click();
    await Promise.all([page.waitForEvent('download'),page.locator('#docx').click()]);
    assert(!(await warning.isVisible()));
    assert.deepEqual(errors,[],file+': error de JavaScript');
   }finally{await page.close();}
  }
  console.log('Lecturas en diálogo, 5 anchuras y tres temas, persistencia, aviso y descarga Word/PDF.');
 }finally{await browser.close();await new Promise(ok=>server.close(ok));}
})().catch(e=>{console.error(e);process.exitCode=1;});
