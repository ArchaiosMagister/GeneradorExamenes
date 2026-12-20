'use strict';
const {chromium,webkit}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');

(async()=>{
 const url=pathToFileURL(path.resolve(process.env.CI_SITE_DIR||'_site','offline.html')).href;
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch({headless:true});
  try{
   const page=await browser.newPage();
   const errors=[];
   page.on('pageerror',e=>{errors.push(e.message);console.error(String(e.stack).slice(0,500))});
   await page.goto(url+'?curso=2027-2028',{waitUntil:'load'});
   assert.equal(await page.locator('#schoolYear').inputValue(),'2027-2028');
   for(const [course,max,modes] of [['latin4',8,['tablas']],['latin1',10,['tablas','morf']],['greek1',14,['complete','morphology']]]){
    await page.selectOption('#course',course);
    for(const mode of modes){
     await page.selectOption('#model',mode);
     const tested=await page.evaluate(({course,max,mode})=>{
      const check=(ok,detail)=>{if(!ok)throw Error([course,mode,unit,detail].join(' · '))};
      let unit=0;
      const inputs=[...document.querySelectorAll('#unitChoices .unit-choice')];
      check(inputs.length===max,'unidades '+inputs.length);
      for(unit=1;unit<=max;unit++){
       inputs.forEach((el,i)=>el.checked=i+1===unit);
       inputs[unit-1].dispatchEvent(new Event('change',{bubbles:true}));
       check(document.querySelector('#paper').innerText.trim().length>20,'sin examen');
       const chosen=selectedUnits();
       check(examFocusUnit(chosen)===unit,'selección');
       if(course==='greek1'){
        const corpus=greekMorphologyCorpus(unit);
        check(corpus.every(x=>x.minUnit<=unit),'anticipación');
        for(const [id,u] of [['n-πολις',9],['n-γενος',9],['ev-app27-0',4],['ev-app27-3',6],
         ['ev-app27-6',11],['ev-λυω-perfect',14],['ev-λυω-pluperfect',14]]){
         check(corpus.some(x=>x.id===id)===(unit>=u),id);
        }
        check(corpus.some(x=>x.prompt==='λύσας')===(unit>=13),'participio de aoristo');
        check(corpus.some(x=>x.prompt==='λύειν')===(unit>=6),'infinitivo');
        check(!greekChoicePool('conjugation').some(x=>x.minUnit>unit),'sustitución verbal');
        if(mode==='morphology')check(greekMorphologyReplacementPool('forms').every(x=>x.minUnit<=unit),'sustitución');
       }else{
        const fourth=course==='latin4',late=fourth?8:7;
        const groups=latinExamFormCandidates(chosen,true);
        const verbs=latinMorphologyVerbPool(chosen);
        check(verbs.every(x=>!x.unit||x.unit<=unit),'verbo anticipado');
        check(!groups.flat().some(x=>x.introduced>unit),'análisis anticipado');
        check(groups[3].some(x=>x.form==='ego')===(unit>=(fourth?8:3)),'pronombres');
        check(groups[0].some(x=>x.declension==='4')===(unit>=late),'cuarta');
        check(groups[0].some(x=>x.declension==='5')===(unit>=late),'quinta');
        const decl=latinCompleteDeclensionItems(chosen);
        for(const kind of ['4','5'])check(decl.some(x=>x.p.kind===kind)===(unit>=late),'tabla '+kind);
        check(latin4ConjugationPool(chosen).length>0===(!fourth||unit>=2),'conjugación');
        for(const [tense,u] of [['imperfecto',fourth?4:2],['perfecto',fourth?6:4],['pluscuamperfecto',fourth?7:4],['futuro',fourth?99:7]]){
         check(verbs.some(x=>x.tense===tense+' de indicativo')===(unit>=u),tense);
        }
        check(verbs.some(x=>x.voice==='pasiva')===(unit>=(fourth?6:3)),'pasiva');
        check(groups[1].some(x=>x.declension==='3')===(unit>=(fourth?7:5)),'adjetivos de tercera');
        if(!fourth){
         check(groups[2].some(x=>x.form==='amans')===(unit>=10),'participios');
         check(verbs.some(x=>x.voice==='pasiva'&&x.tense==='perfecto de indicativo')===(unit>=9),'perfectum pasivo');
        }
       }
      }
      return max;
     },{course,max,mode});
     console.log(engine.name(),course,mode,tested);
    }
   }
   await page.goto(url,{waitUntil:'load'});
   assert.equal(await page.locator('#schoolYear').inputValue(),'2026-2027');
   assert.equal(await page.evaluate(()=>greekNounUnits.πολις),8);
   assert.deepEqual(errors,[]);
  }finally{await browser.close()}
 }
})().catch(err=>{console.error(err);process.exitCode=1});
