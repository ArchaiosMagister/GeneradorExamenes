'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(__dirname,'..');
const server=http.createServer((request,response)=>{
 const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname).replace(/^\/+/,'')||'index.html';
 const file=path.resolve(root,pathname);
 if(!file.startsWith(root+path.sep)){response.writeHead(403).end();return}
 fs.readFile(file,(error,data)=>{
  if(error){response.writeHead(404).end();return}
  response.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=utf-8':
   file.endsWith('.js')?'text/javascript; charset=utf-8':
   file.endsWith('.json')?'application/json; charset=utf-8':file.endsWith('.css')?'text/css':'application/octet-stream');
  response.end(data);
 });
});
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const browser=await chromium.launch({headless:true});
 try {
  for(const filename of ['index.html','offline.html']){
   const page=await browser.newPage({viewport:{width:1440,height:820}});
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   try{
    await page.goto('http://127.0.0.1:'+server.address().port+'/'+filename,{waitUntil:'load'});
    await page.waitForFunction(()=>!!document.getElementById('examPanelShortcuts')&&
     !!document.getElementById('examQuestionMenus')&&!!document.getElementById('examVisualSettings'));
    const inspector=['exam-ui-core','examQuestionSettings','group-drafts'];
    const state=()=>page.evaluate(()=>{
     const visible=id=>document.getElementById(id).getBoundingClientRect().height>0;
     const nav=[...document.querySelectorAll('#examPanelShortcuts > button')];
     return {
      selected:nav.find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.target,
      ids:nav.map(b=>b.dataset.target),
      visible:['exam-ui-core','examQuestionSettings','group-drafts'].filter(visible),
      backups:visible('examinaUnifiedBackup'),
      document:ExaminaUnifiedCurrentExam().html,
      total:ExaminaScoring.total(),
      control:document.getElementById('name').value
     };
    });
    const first=await state();
    assert.deepEqual(first.ids,inspector);
    assert.deepEqual(first.visible,['exam-ui-core']);
    assert(!first.backups);
    for(const id of ['examQuestionSettings','group-drafts','exam-ui-core']){
     await page.locator('#examPanelShortcuts > [data-target="'+id+'"]').click();
     const current=await state();
     assert.equal(current.selected,id);
     assert.deepEqual(current.visible,[id]);
     assert.equal(current.backups,id==='group-drafts');
     assert.equal(current.document,first.document);
     assert.equal(current.total,first.total);
     assert.equal(current.control,first.control);
    }
    await page.locator('#name').fill('CONTROL_DE_PESTAÑAS');
    for(const id of ['examQuestionSettings','exam-ui-core'])await page.locator('#examPanelShortcuts > [data-target="'+id+'"]').click();
    assert.equal(await page.locator('#name').inputValue(),'CONTROL_DE_PESTAÑAS');
    for(const width of [1440,1024,820,390,320]){
     await page.setViewportSize({width,height:820});
     for(const mode of ['light','dark','oled']){
      const where=filename+'/'+width+'/'+mode;
      const metrics=await page.evaluate(mode=>{
       document.documentElement.dataset.appearance=mode;
       const panel=document.getElementById('examEditorPanel');
       return {sidebar:panel.getBoundingClientRect().width,page:document.documentElement.scrollWidth,
        body:getComputedStyle(document.documentElement).backgroundColor};
      },mode);
      assert(metrics.page<=width+1,where+': desbordamiento de página');
      if(width>950)assert(metrics.sidebar>=300&&metrics.sidebar<=440,where+': inspector fuera del intervalo');
      if(mode==='oled')assert.equal(metrics.body,'rgb(0, 0, 0)');
     }
    }
    assert(!(await page.locator('#examPanelShortcuts').isVisible()));
    await page.locator('#examQuestionsTab').click();
    assert(await page.locator('#examQuestionMenus').isVisible());
    await page.locator('#examPreviewTab').click();
    assert(await page.locator('#paper').isVisible());
    assert(!(await page.locator('#examEditorPanel').isVisible()));
    await page.locator('#examSettingsTab').click();
    assert.equal(await page.locator('#name').inputValue(),'CONTROL_DE_PESTAÑAS');
    assert.deepEqual(errors,[]);
   } finally {await page.close()}
  }
  console.log('Inspector, pestañas táctiles, puntuación intacta, cinco anchuras y tres apariencias (web/autónoma)');
 } finally {await browser.close();await new Promise(ok=>server.close(ok))}
})().catch(err=>{console.error(err);process.exitCode=1});
