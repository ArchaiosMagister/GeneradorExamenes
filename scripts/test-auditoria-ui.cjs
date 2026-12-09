'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(__dirname,'..');
const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
const vocab=fs.readFileSync(path.join(root,'vocabulary-generator.js'),'utf8');
const before=(a,b)=>index.indexOf(a)>=0&&index.indexOf(a)<index.indexOf(b);
assert(before('<header class="top">','<nav class="vocab-tabbar'), 'Primero el título');
assert(before('<nav class="vocab-tabbar','<div class="exam-coursebar'), 'Después los tres apartados');
assert.match(index,/id="vgUnitButtons"/,'No desaparecerán los botones por unidad');
assert.match(vocab,/function renderUnitButtons\(\)/,'Los botones deben conservar su renderizado');
assert(index.includes("Object.values(examGlossFields).map(field=>'gloss'+field)"),
 'Los filtros de cada categoría deben actualizar el glosario');
assert.match(index,/if\(\/artículo\|articulo\/\.test\(a\)\)return null/,
 'El artículo no debe identificarse como sustantivo');

(async()=>{
 const html=fs.readFileSync(path.join(root,'offline.html'),'utf8');
 const server=http.createServer((req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end(html);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1150,height:850}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/offline.html',{waitUntil:'load'});
  await page.locator('#examPanelShortcuts>button[data-target="examQuestionSettings"]').click();
  await page.locator('#examQuestionMenus .exam-question-panel').first().waitFor();
  assert.equal(await page.locator('.vocab-tabbar>button').count(),2,
   'Dos espacios de trabajo');
  assert.equal(await page.locator('#examQuestionMenus details[data-question]').count(),5,
   'Cada pregunta debe tener su propio desplegable');
  assert.equal(await page.locator('#examQuestionSettings').evaluate(el=>el.tagName),'SECTION',
   'No se debe anidar un gran desplegable que contenga todas las preguntas');
  assert.equal(await page.locator('#regenerateAllQuestions').count(),0);
  assert.equal(await page.locator('#examQuestionMenus [data-question=sent] #newSentences').count(),1);
  assert(await page.locator('#generate').isVisible());
  await page.evaluate(()=>{
   const paper=document.getElementById('paper');
   window.__glossUpdates=0;
   new MutationObserver(()=>window.__glossUpdates++).observe(paper,{childList:true,subtree:true});
  });
  await page.locator('#group-sentences').evaluate(el=>el.open=true);
  await page.locator('#group-vocab').evaluate(el=>el.open=true);
  await page.evaluate(()=>{
   const editor=document.getElementById('newSentences');
   editor.value='Puella amat.';
   editor.dispatchEvent(new Event('input',{bubbles:true}));
   window.__glossUpdates=0;
  });
  await page.selectOption('#glossScope','required');
  await page.waitForFunction(()=>window.__glossUpdates>0);
  await page.evaluate(()=>{
   const model=document.getElementById('model');model.value='morf';
   model.dispatchEvent(new Event('change',{bubbles:true}));
  });
  await page.locator('#examQuestionMenus [data-question="lex"]').waitFor({state:'detached'});
  const morphology=await page.locator('#examQuestionMenus .exam-question-panel').evaluateAll(nodes=>
   Object.fromEntries(nodes.map(node=>[node.dataset.question,{
    checked:document.querySelector('[data-question-choice="'+node.dataset.question+'"] input').checked,
    disabled:document.querySelector('[data-question-choice="'+node.dataset.question+'"] input').disabled
   }])));
  assert.equal(morphology.decl.checked,true);
  assert.equal(morphology.verb.checked,true);
  assert.equal(morphology.forms.checked,true);
  assert.equal(morphology.lex,undefined);
  assert.equal(morphology.sent,undefined);
  const snapshot=()=>page.locator('#paper').innerHTML();
  const prior=await snapshot();
  page.once('dialog',dialog=>dialog.dismiss());
  await page.locator('#generate').evaluate(el=>el.click());
  assert.equal(await snapshot(),prior,'Cancelar el sorteo debe conservar la vista previa');
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#generate').evaluate(el=>el.click());
  assert.notEqual(await snapshot(),prior,'El sorteo debe reconstruir las preguntas');
  await page.locator('#examPanelShortcuts>button[data-target="group-drafts"]').click();
  await page.locator('#undoGeneration').click();
  assert.match(await page.locator('#draftStatus').textContent(),/Borrador recuperado/);
  await page.locator('#suiteSettings').evaluate(node=>node.open=true);await page.locator('#vgShow').click();
  await page.locator('#vocabularyGenerator.active').waitFor();
  assert.equal(await page.locator('#vgUnitButtons button').count(),Number(await page.locator('#vgCount').inputValue()));
  await page.locator('#vgText').fill('λόγου καὶ λόγου.');
  assert.equal(await page.locator('#vgUnitButtons button[data-filled="true"]').count(),1,
   'La unidad con texto conserva el punto verde');
  await page.evaluate(()=>{
   window.ExaminaEulexisLocal.load=async()=>({rows:[
    {form:'λόγου',lemma:'θεός',analysis:'genitivo singular masculino'}]});
  });
  await page.selectOption('#vgCourse','gr1');
  await page.waitForFunction(()=>document.getElementById('vgEulexisStatus')?.textContent?.includes('Eulexis disponible'));
  await page.locator('#vgAnalyzeAll').click();
  await page.locator('#vgResults summary').filter({hasText:'Formas resueltas'}).click();
  await page.locator('#vgResults summary').filter({hasText:/^λόγου ·/}).first().click();
  const card=page.locator('#vgResults .vg-eulexis-card').filter({hasText:'Eulexis propone'});
  assert.match(await card.locator('.vg-eulexis-context').textContent(),/λόγου/);
  const external=card.locator('select option').filter({hasText:'Eulexis:'});
  await card.locator('select').selectOption(await external.first().getAttribute('value'));
  await card.getByRole('button',{name:'Aceptar',exact:true}).click();
  assert.match(await page.locator('#vgStatus').textContent(),/Aceptada para Word/);
  const decision=await page.evaluate(()=>JSON.parse(localStorage.examina_vocabulary_project_v1).units[0].decisions.gr1[0]);
  assert.equal(decision.eulexisUnverified,true);
  await page.locator('#vmShowExam').click();
  await page.locator('#examPanelShortcuts>button[data-target="examQuestionSettings"]').click();
  await page.locator('#examQuestionMenus .exam-question-panel').first().waitFor();
  // El modo de la aplicación se respeta aun con el sistema en modo oscuro.
  await page.emulateMedia({colorScheme:'dark'});
  for(const width of [1150,390]){
   await page.setViewportSize({width,height:850});
   for(const mode of ['light','dark','oled']){
    await page.locator('#suiteSettings').evaluate(node=>node.open=true);await page.selectOption('#appearanceMode',mode);await page.locator('#suiteSettings').evaluate(node=>node.open=false);
    const contrast=await page.evaluate(()=>{
     const luminance=color=>color.match(/[\d.]+/g).slice(0,3).map(Number)
      .map(channel=>channel/255)
      .map(channel=>channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4)
      .reduce((sum,channel,i)=>sum+channel*[0.2126,0.7152,0.0722][i],0);
     const ratio=(text,background)=>{
      const l=[luminance(text),luminance(background)].sort((a,b)=>b-a);
      return (l[0]+0.05)/(l[1]+0.05);
     };
     const fields=[...document.querySelectorAll('select, textarea, input:not([type=checkbox],[type=radio],[type=hidden])')];
     const failures=[];
     for(const field of fields){
      if(field.getBoundingClientRect().width===0)continue;
      const style=getComputedStyle(field);
      const name=field.id||field.getAttribute('aria-label')||field.outerHTML.slice(0,80);
      if(style.backgroundColor==='rgba(0, 0, 0, 0)'||
       ratio(style.webkitTextFillColor,style.backgroundColor)<4.5)failures.push(name+' · valor');
      if(field.placeholder){
       const placeholder=getComputedStyle(field,'::placeholder');
       if(placeholder.opacity!=='1'||ratio(placeholder.webkitTextFillColor,style.backgroundColor)<4.5)
        failures.push(name+' · ejemplo');
      }
     }
     return {failures,scheme:getComputedStyle(document.documentElement).colorScheme};
    });
    assert.equal(contrast.scheme,mode==='light'?'light':'dark');
    assert.deepEqual(contrast.failures,[],`Contraste de campos en ${mode}, ancho ${width}`);
   }
  }
  assert.deepEqual(errors,[],'No debe haber excepciones JavaScript en la interfaz');
  console.log('Navegación, jerarquía, filtros, preguntas, botones UD y Eulexis contextual: OK.');
 }finally{
  await browser.close();await new Promise(resolve=>server.close(resolve));
 }
})().catch(error=>{console.error(error);process.exitCode=1});