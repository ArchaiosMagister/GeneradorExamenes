import {createLexiconCore} from './lexicon-core/lexicon-core.mjs';
import {createShadow} from './compare.mjs';
const $=id=>document.getElementById(id);
const core=createLexiconCore(),compare=createShadow({legacy:(...args)=>globalThis.ExaminaMorphologyReaders.query(...args),core});
let busy=false;
async function task(fn){
 if(busy)return;
 busy=true;for(const b of document.querySelectorAll('button'))b.disabled=true;
 $('status').textContent='Consultando…';
 try{const r=await fn();$('result').textContent=JSON.stringify(r,null,2);$('status').textContent='Operación terminada. Ningún resultado se certifica.';}
 catch(e){$('status').textContent=String(e?.message??e);}
 finally{busy=false;for(const b of document.querySelectorAll('button'))b.disabled=false;}
}
$('offline').onclick=()=>task(async()=>{
 if(!navigator.serviceWorker)throw Error('El piloto exige HTTPS o localhost');
 const reg=await navigator.serviceWorker.register('./sw.js');
 await navigator.serviceWorker.ready;
 return {scope:reg.scope,active:!!reg.active,controlled:!!navigator.serviceWorker.controller,notice:'Recarga si todavía no está controlado'};
});
$('latin').onclick=()=>task(()=>core.installMorphology('la'));
$('installGreek').onclick=()=>task(()=>core.installMorphology('grc',{file:$('greek').files[0]}));
$('query').onsubmit=e=>{e.preventDefault();const w=$('word').value.trim(),language=$('language').value;task(()=>compare(w,language));};
addEventListener('pagehide',e=>{if(!e.persisted)core.close();});
