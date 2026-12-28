'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const http=require('node:http');
const fs=require('node:fs');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
 fs.readFile(file,(err,bytes)=>{
  if(err)return res.writeHead(404).end();
  res.setHeader('content-type',({'html':'text/html','js':'text/javascript','mjs':'text/javascript','json':'application/json'}[file.split('.').pop()]||'application/octet-stream')+';charset=utf-8');
  res.end(bytes);
 });
});
(async()=>{
 const browser=await chromium.launch();
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  for(const file of ['index.html','offline.html']){
   const page=await browser.newPage({viewport:{width:1360,height:900}});
   await page.goto('http://127.0.0.1:'+server.address().port+'/'+file);
   await page.waitForFunction(()=>window.ExaminaScoring&&sentenceBanksLoaded);
   for(const model of ['complete','morphology'])for(const unit of [1,2,1]){
    const result=await page.evaluate(({model,unit})=>{
     for(const [id,value] of [['course','greek1'],['model',model]]){
      $(id).value=value;$(id).dispatchEvent(new Event('change',{bubbles:true}));
     }
     let chosen;
     for(const el of document.querySelectorAll('#unitChoices .unit-choice')){
      el.checked=units[Number(el.value)]==='UD'+unit;
      if(el.checked)chosen=el;
     }
     chosen.dispatchEvent(new Event('change',{bubbles:true}));generate();
     const input=document.querySelector('[data-question="verb"] input[type="number"]');
     const morph=model==='morphology';
     return {requested:morph?morphConfig().verbs:greekCompleteCounts().conjugation,
      count:document.querySelectorAll(morph?'#paper .reference-verb-table tbody tr':'#paper .exam-verbs thead [data-corpus-id]').length,
      visible:Number(input?.value),max:Number(input?.max)};
    },{model,unit});
    console.log(file,model,unit,result);
    const expected=model==='morphology'?(unit===1?8:10):(unit===1?1:4);
    assert.equal(result.requested,expected);
    assert.equal(result.count,expected);
    assert.equal(result.visible,expected);
    if(unit===1)assert.equal(result.max,expected);
   }
   await page.close();
  }
 }finally{await browser.close();server.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
