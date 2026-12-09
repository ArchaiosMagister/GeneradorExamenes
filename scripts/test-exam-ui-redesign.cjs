'use strict';
// Prueba del rediseño aislado. No guarda datos docentes ni usa los bancos como fixtures.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(__dirname,'..');
const server=http.createServer((request,response)=>{
 const pathname=decodeURIComponent(new URL(request.url,'http://127.0.0.1').pathname).replace(/^\/+/,'')||'index.html';
 const file=path.resolve(root,pathname);
 if(!file.startsWith(root+path.sep)){response.writeHead(403).end();return}
 fs.readFile(file,(error,data)=>{
  if(error){response.writeHead(404).end();return}
  response.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=utf-8':
   file.endsWith('.js')?'text/javascript; charset=utf-8':
   file.endsWith('.json')?'application/json; charset=utf-8':'application/octet-stream');
  response.end(data);
 });
});
async function pick(page,course,model,unit){
 await page.evaluate(({course,model,unit})=>{
  function set(id,value){
   const el=document.getElementById(id);
   el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));
  }
  set('course',course);set('model',model);
  let selected;
  document.querySelectorAll('#unitChoices input.unit-choice').forEach(el=>{
   el.checked=units[Number(el.value)]===unit;
   if(el.checked)selected=el;
  });
  if(!selected)throw Error('Unidad no disponible '+unit);
  selected.dispatchEvent(new Event('change',{bubbles:true}));
  generate();
 },{course,model,unit});
 await page.waitForFunction(()=>!!document.querySelector('#paper .exam-sheet'));
}
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true});
 const port=server.address().port;
 try{
  for(const file of ['index.html','offline.html']){
   const page=await browser.newPage({viewport:{width:1180,height:830}});
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.goto('http://127.0.0.1:'+port+'/'+file,{waitUntil:'load'});
   await page.waitForFunction(()=>document.body.classList.contains('exam-redesign'));
   const initial=await page.evaluate(()=>{
    const visible=el=>!!el&&getComputedStyle(el).display!=='none';
    const ids=['course','model','lang','term','sheetType','name','seed','unitChoices'];
    return {
     core:visible(document.getElementById('exam-ui-core')),
     hiddenTop:!visible(document.getElementById('exam-header-controls')),
     hiddenPills:[...document.querySelectorAll('#examEditorPanel .sidebar-choices')].every(el=>!visible(el)),
     oneField:ids.every(id=>document.querySelectorAll('#exam-ui-shell #'+id).length===1),
     vocabularyNodes:[document.querySelectorAll('#vocabularyGenerator').length,document.querySelectorAll('#vocabManager').length],
     export:!!document.querySelector('#examPreviewActions #docx'),
     drafts:!!document.querySelector('#examPreviewActions #saveDraft')
    };
   });
   assert(initial.core&&initial.hiddenTop&&initial.hiddenPills&&initial.oneField,file+': selector duplicado o ausente');
   assert.deepEqual(initial.vocabularyNodes,[1,1],file+': vocabularios modificados');
   assert(initial.export&&initial.drafts,file+': herramientas de examen ocultas');
   await pick(page,'greek1','complete','UD10');
   await page.locator('#examPanelShortcuts>[data-target="examQuestionSettings"]').click();
   const greek=await page.evaluate(()=>{
    const words=[...document.querySelectorAll('#paper [data-greek-form-surface]')];
    const inputs=[...document.querySelectorAll('#examQuestionMenus [data-question="forms"] .question-editor input[type="text"]')];
    const enunciations=[...document.querySelectorAll('#paper .exam-form-enunciation')];
    return {wordCount:words.length,inputCount:inputs.length,
     sameWords:inputs.length>0&&inputs.length===words.length&&
      words.every((el,i)=>el.textContent.trim()===inputs[i].value.trim()),
     enunciations:enunciations.length,
     distinctEnunciations:enunciations.every(el=>!inputs.some(input=>input.value.trim()===el.textContent.trim()))};
   });
   assert(greek.wordCount>0&&greek.sameWords,file+': campos editoriales extra o ausentes en Griego');
   assert(greek.enunciations>0&&greek.distinctEnunciations,file+': enunciación convertida en campo editable');
   await page.locator('#examQuestionMenus [data-question="forms"]').evaluate(el=>el.open=true);
   const input=page.locator('#examQuestionMenus [data-question="forms"] .question-editor input[data-exam-editor-link]').first();
   const id=await input.getAttribute('data-exam-editor-link');
   const target=page.locator('#paper [data-greek-form-surface][data-exam-editor-link="'+id+'"]');
   const candidate=await page.evaluate(()=>{
    const pool=greekChoicePool('forms');
    const item=pool.find(x=>x.prompt==='ἀγαθῶν'&&x.lemmas?.length)||
     pool.find(x=>x.lemmas?.length&&x.prompt!==document.querySelector('#paper [data-greek-form-surface]').textContent);
    if(!item)throw Error('Sin forma griega documentada');
    return item.prompt;
   });
   await input.fill(candidate);
   assert.equal(await target.textContent(),candidate,file+': no se sincronizó edición con vista previa');
   assert((await target.locator('xpath=following-sibling::*[1]').textContent()).trim(),file+': falta enunciado documentado');
   await input.fill('μορφή_άγνωστη_123');
   assert.equal(await target.locator('xpath=following-sibling::*[1]').textContent(),'',file+': conserva el lema anterior de una forma desconocida');
   await pick(page,'greek1','morphology','UD10');
   await page.locator('#examQuestionMenus [data-question="forms"]').evaluate(el=>el.open=true);
   assert.equal(await page.locator('#examQuestionMenus [data-question="decl"] .exam-ui-extra select').count(),1);
   assert.equal(await page.locator('#examQuestionMenus [data-question="forms"] .exam-ui-categories input').count(),3);
   assert.equal(await page.locator('#exam-ui-bulk').isVisible(),true);
   await page.locator('#examPanelShortcuts [data-target="examQuestionSettings"]').click();
   await page.locator('#suiteScoringDetails').evaluate(node=>node.open=true);
   const score=page.locator('#examScoring .exam-scoring-row').first();
   const points=score.locator('input');
   const originalPoints=await points.inputValue();
   await points.fill('1,25');
   await score.getByRole('button',{name:/Sumar 1 punto/}).press('Enter');
   assert.equal(await points.inputValue(),'2,25');
   assert.match(await page.locator('#paper .exam-question-points').first().textContent(),/2,25/);
   await score.getByRole('button',{name:/Restar 1 punto/}).click();
   assert.equal(await points.inputValue(),'1,25');
   await points.fill(originalPoints);
   await page.locator('#examPanelShortcuts>[data-target="examQuestionSettings"]').click();
   const morphOfferInfo=await page.locator('#morphOffer').evaluate(el=>({
    visible:!!el.getClientRects().length,display:getComputedStyle(el).display,
    countGrid:el.closest('.count-grid')?.outerHTML.slice(0,150),parent:el.parentElement?.outerHTML.slice(0,130),
    bulk:!!el.closest('#exam-ui-bulk'),body:document.body.className
   }));
   assert.equal(await page.locator('#morphOffer').isVisible(),false,
    'Control morfológico duplicado: '+JSON.stringify(morphOfferInfo));
   const untouched=await page.locator('#paper .reference-verb-table').textContent();
   const button=page.locator('#examQuestionMenus [data-question="forms"] .exam-regenerate-word').first();
   assert(await button.count(),file+': faltan botones de regeneración individual');
   await button.click();
   assert.equal(await page.locator('#paper .reference-verb-table').textContent(),untouched,
    file+': regenerar análisis alteró otra pregunta');
   await page.locator('#examQuestionMenus [data-question="forms"] [data-regenerate-question="forms"]').click();
   assert.equal(await page.locator('#paper .reference-verb-table').textContent(),untouched,
    file+': regenerar pregunta completa alteró la verbal');
   await page.locator('#suiteSettings > summary').click();
   await page.locator('#vgShow').click();
   assert(await page.locator('#vocabularyGenerator.active').count(),file+': cambió la navegación del vocabulario');
   await page.locator('#suiteSettings > summary').click();
   await page.locator('#vmShowList').click();
   assert(await page.locator('#vocabManager.active').count(),file+': cambió el vocabulario exigible');
   await page.locator('#vmShowExam').click();
   await page.locator('#examPanelShortcuts>[data-target="exam-ui-core"]').click();
   assert(await page.locator('#exam-ui-core').isVisible(),file+': examen no recuperado tras módulos de vocabulario');
   await page.setViewportSize({width:820,height:1180});
   await page.locator('#examQuestionsTab').click();
   assert(await page.locator('#examQuestionMenus').isVisible(),file+': menú no visible en iPad');
   await page.locator('#examPreviewTab').click();
   assert(await page.locator('#paper .exam-sheet').isVisible(),file+': vista previa no visible en iPad');
   assert.deepEqual(errors,[],file+': errores de ejecución');
   await page.close();
  }
  console.log('Rediseño: configuración única, enunciados griegos sin editores extra, Word y regeneración aislada, iPad y vocabularios intactos.');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
})().catch(error=>{console.error(error);process.exitCode=1});
