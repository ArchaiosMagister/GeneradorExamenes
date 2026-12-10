import {createLexiconCore} from './lexicon-core/lexicon-core.mjs';
import {createEditorObserver} from './editor-observer.mjs';
const core=createLexiconCore();
const panel=document.createElement('details');panel.id='lexiconShadowPilot';panel.className='field no-print';
panel.innerHTML='<summary>Lexicon Core · piloto local</summary><p class="hint">Compara consultas sin modificar el examen. No guarda las palabras.</p><label><input id="lexiconShadowOn" type="checkbox"> Activar comparación</label><div class="buttons"><button type="button" id="lexiconShadowLatin">Preparar latín</button></div><label>Paquete Eulexis local <input type="file" id="lexiconShadowGreek" accept=".json"></label><button type="button" id="lexiconShadowGreekInstall">Preparar griego</button><p id="lexiconShadowStatus" role="status">Desactivado.</p><pre id="lexiconShadowCounts" aria-live="polite"></pre>';
const $=id=>panel.querySelector('#'+id),status=$('lexiconShadowStatus');
const observer=createEditorObserver({core,notify:s=>{$('lexiconShadowCounts').textContent=JSON.stringify(s,null,2);}});
globalThis.ExaminaLexiconShadow=observer;
$('lexiconShadowOn').onchange=e=>{observer.toggle(e.target.checked);status.textContent=e.target.checked?'Comparación activada. Los resultados docentes no cambian.':'Desactivado.';};
let busy=false;
// In-memory only; the user must explicitly enable every page load.
async function install(language,file){
 if(busy)return;
 busy=true;for(const b of panel.querySelectorAll('button'))b.disabled=true;
 try{const r=await core.installMorphology(language,{file});status.textContent=r.installed?'Motor preparado.':'Motor no disponible.';}
 catch(e){status.textContent=String(e?.message??e);}
 finally{busy=false;for(const b of panel.querySelectorAll('button'))b.disabled=false;}
}
$('lexiconShadowLatin').onclick=()=>install('la');
$('lexiconShadowGreekInstall').onclick=()=>install('grc',$('lexiconShadowGreek').files[0]);
const parent=document.getElementById('examEditorPanel');if(parent)parent.append(panel);else throw Error('Pilot editor not found');
addEventListener('pagehide',e=>{if(!e.persisted){observer.toggle(false);core.close();}});
