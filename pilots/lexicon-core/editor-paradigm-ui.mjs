// Optional stage-only read-only paradigm explorer for the current editor observation.
import {createLexiconParadigms} from './lexicon-core/lexicon-paradigms.mjs';
const reader=createLexiconParadigms(),observer=globalThis.ExaminaLexiconShadow;
if(!observer?.subscribe)throw Error('Pilot observer missing');
const panel=document.createElement('details');panel.id='lexiconParadigmPilot';panel.className='field no-print';
panel.innerHTML='<summary>Paradigmas · consulta local</summary><p class="hint">Sólo consulta. No modifica ni guarda el examen.</p><label>Última consulta <select id="lexiconParadigmWord" disabled></select></label><label>Identidad del motor <select id="lexiconParadigmIdentity" disabled></select></label><button type="button" id="lexiconParadigmRead" disabled>Consultar paradigma</button><div id="lexiconParadigmResult" aria-live="polite"></div>';
const $=id=>panel.querySelector('#'+id),w=$('lexiconParadigmWord'),identity=$('lexiconParadigmIdentity'),read=$('lexiconParadigmRead'),output=$('lexiconParadigmResult');
let current=null,serial=0;
function option(value,text){const o=document.createElement('option');o.value=value;o.textContent=text;return o;}
function candidate(c){return c.lemma??[...(c.prefixes??[]),c.baseLemma].filter(Boolean).join(' + ');}
function reset(value){
 current=value;serial++;w.replaceChildren(option('','Elegir palabra'));identity.replaceChildren(option('','Elegir identidad'));output.replaceChildren();read.disabled=true;identity.disabled=true;
 for(let i=0;i<(current?.queries.length??0);i++)w.append(option(String(i),current.queries[i].word));
 w.disabled=!current?.queries.length;
 if(current?.queries.length===1){w.value='0';selectWord();}
}
function choices(){const i=w.value===''?-1:Number(w.value);return current?.queries[i]?.result?.candidates??[];}
function selectWord(){serial++;output.replaceChildren();identity.replaceChildren(option('','Elegir identidad'));const cs=choices();for(let i=0;i<cs.length;i++){const c=cs[i];if(c.sourceId!=null)identity.append(option(String(i),candidate(c)+' · '+c.source+' · '+(c.homograph?'homógrafo '+c.homograph+' · ':'')+'ID '+c.sourceId));}identity.disabled=identity.options.length===1;read.disabled=true;}
w.onchange=selectWord;identity.onchange=()=>{serial++;output.replaceChildren();read.disabled=identity.value==='';};
const labels={present:'Presente',future:'Futuro',aorist:'Aoristo',perfectActive:'Perfecto activo',perfectMiddlePassive:'Perfecto medio-pasivo',aoristPassive:'Aoristo pasivo'};
function row(label,value,language){const p=document.createElement('p'),strong=document.createElement('strong'),span=document.createElement(language==='la'?'i':'span');strong.textContent=label+': ';span.lang=language;span.textContent=value;p.append(strong,span);return p;}
read.onclick=async()=>{
 const token=++serial,c=identity.value===''?null:choices()[Number(identity.value)],language=current?.language;if(!c||!language)return;read.disabled=true;output.textContent='Consultando…';
 try{
  const p=await reader.forCandidate(c,{limit:60});if(token!==serial)return;
  if(!['ok','no-readings'].includes(p.status)){output.textContent=p.error??'Sin paradigma disponible.';return;}
  output.replaceChildren(row('Fuente',p.source,language),row('Registros',String(p.total),language));output.dataset.status=p.status;
  if(p.principalParts)for(const [k,v] of Object.entries(labels)){const values=[...new Set((p.principalParts[k]??[]).map(r=>r.surface))];if(values.length)output.append(row(v,values.join(' · '),language));}
  if(p.genitives?.length)output.append(row('Genitivos',[...new Set(p.genitives.map(r=>r.surface))].join(' · '),language));
  const table=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Formas y lecturas';table.append(summary);
  const list=document.createElement('div');table.append(list);output.append(table);
  function add(readings){for(const r of readings)list.append(row(r.raw||r.sourceTag||'ID '+r.sourceTagId,r.surface??'',language));}
  add(p.readings.slice(0,60));let offset=language==='grc'?p.nextOffset:p.total>60?60:null;
  const more=document.createElement('button');more.type='button';more.textContent='Más formas';more.hidden=offset===null;table.append(more);
  more.onclick=async()=>{if(token!==serial||offset===null)return;more.disabled=true;try{if(language==='grc'){const next=await reader.forCandidate(c,{offset,limit:60});if(token!==serial)return;if(next.status!=='ok')throw Error(next.error??'No disponible');add(next.readings);offset=next.nextOffset;}else{add(p.readings.slice(offset,offset+60));offset=offset+60<p.total?offset+60:null;}more.hidden=offset===null;}catch(e){if(token===serial)output.append(row('Error',String(e.message??e),language));}finally{more.disabled=false;}};
 }catch(e){if(token===serial)output.textContent=String(e.message??e);}
 finally{if(token===serial)read.disabled=identity.value==='';}
};
const parent=document.getElementById('lexiconShadowPilot');if(!parent)throw Error('Pilot panel missing');parent.append(panel);
const unsubscribe=observer.subscribe(reset);
addEventListener('pagehide',e=>{if(!e.persisted){unsubscribe();reader.close();}});
