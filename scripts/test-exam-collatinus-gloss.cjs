'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium,webkit,devices}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=path.resolve(process.env.CI_SITE_DIR||path.join(__dirname,'..'));
const base='/examina/';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript',
 '.json':'application/json','.css':'text/css','.webmanifest':'application/manifest+json'};
let offline=false;
const requestsWhileOffline=new Set();
const server=http.createServer(async(req,res)=>{
 if(offline){requestsWhileOffline.add(req.url);return res.writeHead(503).end();}
 const relative=new URL(req.url,'http://127.0.0.1').pathname.slice(base.length);
 const target=path.resolve(root,relative||'index.html');
 if(!target.startsWith(root+path.sep))return res.writeHead(404).end();
 try{
  const bytes=await fs.readFile(target);
  res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'}).end(bytes);
 }catch{res.writeHead(404).end();}
});
async function setSentence(page,text,course='latin1',language='es'){
 await page.evaluate(({text,course,language})=>{
  for(const [id,value] of [['course',course],['model',course==='greek1'?'complete':'mixto'],['lang',language]]){
   const el=$(id);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));
  }
  if(course==='greek1'){
   const controls=[...document.querySelectorAll('#unitChoices .unit-choice')];
   const selected=controls.find(control=>units[Number(control.value)]==='UD8');
   for(const control of controls)control.checked=control===selected;
   selected?.dispatchEvent(new Event('change',{bubbles:true}));
  }
  $('count-sent').value='1';$('newSentences').value=text;
  $('newSentences').dispatchEvent(new Event('input',{bubbles:true}));
  examQuestionChoiceState[course+'/'+$('model').value+'/sent']=true;
  $('autoGloss').checked=true;generate();
 },{text,course,language});
}
const getGloss=(page,name)=>page.locator('#examSentenceGlossary .gloss-item').filter({hasText:name}).first();
async function withDictionary(page,source,file){
 if(!file)return false;
 const dialog=page.locator('#examExternalGlossDialog');
 const lookup=dialog.locator('.exam-gloss-sources');
 await lookup.locator('summary').click();
 const input=lookup.locator('input[type=file]');
 if(await input.isVisible().catch(()=>false))await input.setInputFiles(file);
 else {
  await input.waitFor({state:'visible',timeout:15000});
  await input.setInputFiles(file);
 }
 const senses=lookup.getByRole('combobox',{name:'Acepción en francés'});
 await senses.locator('option').nth(1).waitFor({state:'attached',timeout:45000});
 await senses.selectOption({index:1});
 assert((await lookup.locator('[lang=fr]').last().textContent()).trim(),source);
 return true;
}
async function run(browser,location,{touch=false,gaffiot,bailly}={}){
 const context=await browser.newContext(touch?devices['iPad (gen 7)']:{viewport:{width:1250,height:940}});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(String(error)));
 try{
  const origin=location.startsWith('http')?new URL(location).origin:null;
  await context.route(url=>/^https?:$/u.test(url.protocol)&&url.origin!==origin,
   route=>route.abort('blockedbyclient'));
  await page.goto(location);
  await page.waitForFunction(()=>window.ExaminaOfflineLemmatizer?.currentData());
  if(location.startsWith('http')){
   await page.waitForFunction(()=>navigator.serviceWorker.controller,{},{timeout:30000});
   offline=true;
  }
  if(touch)await page.locator('#examPreviewTab').click();
  const native=await page.evaluate(async()=>{
   const [spanish,homographs,unknown]=await Promise.all(['flagitaverint','accido','Abantiades']
     .map(word=>queryExamReader('Collatinus',word)));
   return {spanish,homographs,unknown};
  });
  const expected=native.spanish.find(x=>x.lemme==='flagito');
  assert.equal(expected.lang,'es');assert(expected.trad&&expected.gloss.full);
  assert(new Set(native.homographs.map(x=>x.sourceFingerprint)).size>1);
  assert(native.unknown.every(x=>x.lang!=='es'));
  await setSentence(page,'Flagitaverint. Puella laeta est.');
  await page.evaluate(()=>{
   const unit=[...document.querySelectorAll('#unitChoices .unit-choice')].find(input=>units[Number(input.value)]==='UD3');
   unit.checked=true;
   unit.dispatchEvent(new Event('change',{bubbles:true}));
   if(!isRequired('puella, –æ',selectedUnits())){
    examRequired.push({course:'latin1',unit:'UD3',entry:'puella, –æ',key:'puella'});
    saveRequired();
   }
   $('glossHideRequired').checked=true;
   refreshSentenceGlossary();
   if(!isRequired('puella, –æ',selectedUnits()))throw Error('Puella debe ser exigible en esta prueba');
  });
  const row=getGloss(page,'flagito');
  await row.waitFor();assert((await row.textContent()).includes(expected.trad.split(',')[0]));
  assert.doesNotMatch(await getGloss(page,'puella').textContent(),/[:‘]/u);
  const stores=await page.evaluate(()=>[localStorage.getItem('examina_required_v9'),localStorage.getItem('examina_lexical_banks_v1')]);
  const dialog=page.locator('#examExternalGlossDialog');
  if(touch){
   await row.dispatchEvent('pointerdown',{pointerType:'touch',pointerId:7,clientX:10,clientY:10});
   await dialog.waitFor();
   await row.dispatchEvent('pointerup',{pointerType:'touch',pointerId:7});
  }else await row.click({button:'right'});
  await dialog.waitFor();
  const gaffiotChecked=await withDictionary(page,'Gaffiot',gaffiot);
  await dialog.locator('#externalGlossMeaning').fill('glosa docente de prueba');
  await dialog.getByRole('button',{name:'Guardar cambios'}).click();
  await page.waitForFunction(()=>document.getElementById('examSentenceGlossary').textContent.includes('glosa docente de prueba'));
  await setSentence(page,'Nunc flagitaverat.');
  await row.waitFor();
  await page.waitForFunction(()=>document.getElementById('examSentenceGlossary').textContent.includes('glosa docente de prueba'));
  await page.reload();
  await page.waitForFunction(()=>window.ExaminaOfflineLemmatizer?.currentData());
  if(touch&&await page.locator('#examPreviewTab').isVisible())await page.locator('#examPreviewTab').click();
  await setSentence(page,'Flagitaverint.');
  await row.waitFor();
  await page.waitForFunction(()=>document.getElementById('examSentenceGlossary').textContent.includes('glosa docente de prueba'));
  await row.press('Shift+F10');await dialog.waitFor();
  await dialog.getByRole('button',{name:'Restablecer'}).click();
  assert((await row.textContent()).includes(expected.trad.split(',')[0]));
  assert.deepEqual(await page.evaluate(()=>[localStorage.getItem('examina_required_v9'),localStorage.getItem('examina_lexical_banks_v1')]),stores);
  let baillyChecked=false;
  if(bailly){
   await setSentence(page,'κροκόδειλον βλέπει.','greek1');
   const greek=getGloss(page,'κροκόδειλος');
   if(await greek.isVisible())await greek.click({button:'right'});
   else{
    await page.locator('#examRefinementReview').click();
    const finder=page.locator('#examGlossReviewDialog').getByRole('button',{name:'Consultar κροκόδειλον en Eulexis',exact:true});
    await finder.click();
   }
   await dialog.locator('#externalGlossMeaning').waitFor();
   baillyChecked=await withDictionary(page,'Bailly',bailly);
   assert.equal(await dialog.locator('#externalGlossMeaning').inputValue(),'');
   await dialog.getByRole('button',{name:/^(Cancelar|Cerrar)$/}).click();
  }
  assert.deepEqual(errors,[]);
  console.log({browser:browser.browserType().name(),distribution:location.startsWith('file')?'HTML':'PWA',
   touch,gaffiot:gaffiotChecked,bailly:baillyChecked,nativeGloss:expected.trad});
 }finally{offline=false;await context.close();}
}
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port+base;
 const local={gaffiot:process.env.EXAM_GAFFIOT_JSON,bailly:process.env.EXAM_BAILLY_JSON};
 try{
  for(const engine of [chromium,webkit]){
   if(process.env.EXAM_TEST_BROWSER&&process.env.EXAM_TEST_BROWSER!==engine.name())continue;
   const browser=await engine.launch({headless:true});
   try{
    await run(browser,url,local);
    await run(browser,pathToFileURL(path.join(root,'offline.html')).href,{...local,touch:engine===webkit});
   }finally{await browser.close();}
  }
  assert(![...requestsWhileOffline].some(url=>url.startsWith(base+'lexicon-core/')),
   'Lexicon debe operar sin peticiones al servidor una vez instalada la PWA');
  console.log({requestsWhileOffline:[...requestsWhileOffline].sort()});
 }finally{server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
