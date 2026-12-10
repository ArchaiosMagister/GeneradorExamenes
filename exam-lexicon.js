/* Lexicon Classicum en el glosario. Los lectores conservan el análisis contextual. */
(function(root){
'use strict';
const correctionsKey='examina_lexical_corrections_v1';
const cataloguePath='lexicon-core/collatinus-school-glosses.json';
let catalogue,portable,serializedCorrections,parsedCorrections=new Map();
function loadCatalogue(){
 if(!catalogue)catalogue=root.ExaminaMorphologyReaders.readAsset(cataloguePath).then(text=>{
  const data=JSON.parse(text);
  if(data.schema!=='collatinus-school-glosses/1'||data.language!=='es')throw Error('Catálogo de Collatinus incompatible');
  return new Map(data.rows.map(([key,id,short,note,full])=>[key,{id,short,note,full}]));
 }).catch(error=>{catalogue=null;throw error});
 return catalogue;
}
async function loadEmbeddedLexicon(template){
 const bytes=Uint8Array.from(atob(template.content.textContent),character=>character.charCodeAt(0));
 const sources=JSON.parse(new TextDecoder().decode(bytes)),urls=new Map();
 function moduleUrl(path){
  if(urls.has(path))return urls.get(path);
  const source=sources[path];
  if(typeof source!=='string')throw Error('Módulo Lexicon ausente');
  const code=source.replace(/\b(from|import) (['"])(\.[^'"\n]+)\2/gu,(_,keyword,quote,relative)=>{
   const dependency=new URL(relative,'https://lexicon.invalid/'+path).pathname.slice(1);
   return keyword+' '+JSON.stringify(moduleUrl(dependency));
  });
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
  urls.set(path,url);
  return url;
 }
 try{return (await import(moduleUrl('offline-lexicon.mjs'))).createOfflineLexicon();}
 finally{for(const url of urls.values())URL.revokeObjectURL(url);}
}
function loadPortable(){
 if(!portable){
  const embedded=document.getElementById('examina-lexicon-modules');
  portable=(embedded?loadEmbeddedLexicon(embedded):
   import('./lexicon-core/lexicon-classicum.mjs').then(module=>module.createLexiconClassicum()))
   .catch(error=>{portable=null;throw error});
 }
 return portable;
}
async function enrich(readings){
 let rows;
 try{rows=await loadCatalogue();}catch{return readings;}
 function attach(reading){
  if(!reading)return reading;
  const gloss=rows.get(reading.sourceFingerprint);
  return gloss?{...reading,lang:'es',trad:gloss.short,gloss}:reading;
 }
 return readings.map(row=>Array.isArray(row.readings)?{...row,readings:row.readings.map(attach),
  winner:attach(row.winner)}:attach(row));
}
function identity(reader,reading){
 if(!reading?.lid)return null;
 if(reader==='Eulexis')return JSON.stringify([reader,String(reading.lid),reading.lemme,reading.base,reading.preverbes]);
 return JSON.stringify([reader,String(reading.lid),reading.sourceFingerprint]);
}
function documentIdentity(row,course){
 return JSON.stringify(['teacher',course,row.entry,row.meaning||'',row.meaning_va||'']);
}
function readCorrections(){
 try{
  const raw=localStorage.getItem(correctionsKey)||'{}';
  if(raw!==serializedCorrections){
   parsedCorrections=new Map(Object.entries(JSON.parse(raw)));
   serializedCorrections=raw;
  }
  return parsedCorrections;
 }catch{return new Map();}
}
function apply(row){
 if(!row?.lexicalIdentity)return row;
 const correction=readCorrections().get(row.lexicalIdentity);
 if(!correction||typeof correction.entry!=='string'||correction.entry.length>240)return row;
 const fields={entry:correction.entry,teacherEdited:true};
 for(const key of ['meaning','meaning_va','dictionarySense']){
  if(typeof correction[key]==='string'&&correction[key].length<=(key==='dictionarySense'?8000:500))fields[key]=correction[key];
 }
 return {...row,...fields};
}
function save(id,entry,key,value,dictionarySense){
 const corrections=new Map(readCorrections());
 const merged={...corrections.get(id),entry,[key]:value};
 if(dictionarySense)merged.dictionarySense=dictionarySense;
 else delete merged.dictionarySense;
 corrections.set(id,merged);
 localStorage.setItem(correctionsKey,JSON.stringify(Object.fromEntries(corrections)));
}
function reset(id){
 const corrections=new Map(readCorrections());
 corrections.delete(id);localStorage.setItem(correctionsKey,JSON.stringify(Object.fromEntries(corrections)));
}
function has(id){return !!id&&readCorrections().has(id);}
function button(label,action){
 const element=document.createElement('button');
 element.type='button';element.className='secondary';element.textContent=label;element.onclick=action;
 return element;
}
function mountSources(form,{language,word,spanish,full,note,t,field}){
 const greek=language==='grc',name=greek?'Bailly':'Gaffiot';
 const details=document.createElement('details'),summary=document.createElement('summary');
 details.className='exam-gloss-sources';
 summary.textContent=t('Consultar '+name,'Consulta '+name);
 const status=document.createElement('p');status.setAttribute('role','status');
 const results=document.createElement('div');
 details.append(summary,status,results);
 form.querySelector('.buttons').before(details);
 let generation=0,chosen=null,requested='';
 const currentWord=()=>String(word()||'').trim();
 const invalidate=()=>{generation++;chosen=null;results.replaceChildren();requested='';};
 async function lookup(){
  invalidate();
  const ticket=generation,query=currentWord();
  if(!query){status.textContent=t('Elige primero el lema.','Tria primer el lema.');return;}
  requested=query;
  const live=()=>details.isConnected&&generation===ticket&&query===currentWord();
  status.textContent=t('Consultando '+name+'…','Consultant '+name+'…');
  try{
   const lexicon=await loadPortable(),state=await lexicon.core.dictionaryStatus(language);
   if(!live())return;
   if(!state.installed){
    status.textContent=t('Selecciona tu JSON verificado de '+name+'.','Selecciona el teu JSON verificat de '+name+'.');
    const label=document.createElement('label'),file=document.createElement('input');
    label.textContent=t('Instalar archivo local ','Instal·la el fitxer local ');
    file.type='file';file.accept='.json,application/json';label.append(file);results.append(label);
    file.onchange=async()=>{
     if(!file.files[0]||!live())return;
     file.disabled=true;
     try{await lexicon.core.installDictionary(language,{file:file.files[0]});if(live())void lookup();}
     catch(error){if(live()){status.textContent=error.message;file.disabled=false;}}
    };
    return;
   }
   const {hits}=await lexicon.core.lookup(query,{language});
   if(!live())return;
   if(!hits.length){status.textContent=t('Sin entradas para este lema.','Sense entrades per a este lema.');return;}
   const articles=document.createElement('select'),senses=document.createElement('select');
   articles.setAttribute('aria-label',name);
   senses.setAttribute('aria-label',t('Acepción en francés','Accepció en francés'));senses.lang='fr';
   const translationNote=document.createElement('p');translationNote.lang='fr';
   articles.append(...hits.map(hit=>new Option(hit.head,hit.ordinal)));
   let records=[],selection=0;
   async function loadSenses(){
    const revision=++selection;
    chosen=null;senses.replaceChildren();translationNote.textContent='';
    const ordinal=Number(articles.value);
    try{
     records=await lexicon.glosses(ordinal,{language});
     if(!live()||revision!==selection)return;
     senses.append(new Option(t('Selecciona una acepción','Tria una accepció'),''),
      ...records.map((record,i)=>new Option([record.label,record.qualifier,record.source].filter(Boolean).join(' · '),i)));
     status.textContent=records.length?t('Elige la acepción y guarda la traducción en el formulario.',
      'Tria l’accepció i guarda la traducció en el formulari.'):t('La entrada carece de glosas traducibles.','L’entrada no té glosses traduïbles.');
    }catch(error){if(live()&&revision===selection)status.textContent=error.message;}
   }
   articles.onchange=loadSenses;
   senses.onchange=()=>{
    selection++;
    const record=senses.value===''?null:records[Number(senses.value)];
    chosen=record?lexicon.identity.glossKey(record):null;
    translationNote.textContent=record?.source||'';
   };
   const translate=async online=>{
    const record=senses.value===''?null:records[Number(senses.value)];
    if(!record)return;
    const revision=selection,original=field.value;
    status.textContent=t('Traduciendo…','Traduint…');
    try{
     const targetLanguage=field.lang==='ca-ES-valencia'?'ca-ES-valencia':'es';
     const localApi=online?null:lexicon.localTranslation?.createApi();
     const result=await lexicon.translateGlosses([record],{targetLanguage,
      mode:online?'online':'local',onlineConsent:online,valencianPivot:online&&targetLanguage==='ca-ES-valencia',
      localApi,nativeApi:online?null:root.Translator});
     if(!live()||revision!==selection)return;
     const item=result.items[0];
     if(item.status==='candidate'&&field.value===original)field.value=item.translated;
     status.textContent=item.status==='candidate'?t('Revisa la propuesta antes de guardar.','Revisa la proposta abans de guardar.'):
      t('Sin propuesta utilizable. Puedes traducir esta acepción manualmente.','Sense proposta utilitzable. Pots traduir esta accepció manualment.');
    }catch(error){if(live()&&revision===selection)status.textContent=error.message;}
   };
   const online=button(t('Apertium en línea','Apertium en línia'),()=>void translate(true));
   online.title=t('Envía la acepción francesa seleccionada a Apertium.','Envia l’accepció francesa triada a Apertium.');
   results.append(articles,senses,translationNote,button(t('Traducir sin conexión','Traduïx sense connexió'),()=>void translate(false)),online);
   await loadSenses();
  }catch(error){if(live())status.textContent=error.message;}
 }
 details.ontoggle=()=>{if(details.open&&requested!==currentWord())void lookup();};
 function showOriginal(){
  form.querySelector('.exam-native-gloss')?.remove();
  const original=full?.();
  if(greek||!original)return;
  const disclosure=document.createElement('details'),header=document.createElement('summary'),text=document.createElement('p');
  disclosure.className='exam-native-gloss';header.textContent='Collatinus';
  text.lang='es';text.textContent=original;disclosure.append(header,text);
  if(note?.()){const clarification=document.createElement('small');clarification.textContent=note();disclosure.append(clarification);}
  if(field.lang==='ca-ES-valencia'&&spanish?.()){
   const state=document.createElement('p');state.setAttribute('role','status');
   const direct=button(t('Valenciano · Apertium','Valencià · Apertium'),async()=>{
    const source=spanish(),original=field.value;direct.disabled=true;
    try{
     const lexicon=await loadPortable();
     const {output:[value]}=await lexicon.translateSpanishValencianOnline([source],{onlineConsent:true});
     if(!direct.isConnected)return;
     if(value&&field.value===original)field.value=value;
     state.textContent=value?t('Revisa la propuesta antes de guardar.','Revisa la proposta abans de guardar.'):
      t('No se obtuvo una propuesta en valenciano.','No s’ha obtingut una proposta en valencià.');
    }catch(error){state.textContent=error.message;}
    finally{direct.disabled=false;}
   });
   direct.title=t('Envía esta glosa castellana a Apertium.','Envia esta glossa castellana a Apertium.');
   disclosure.append(direct,state);
  }
  details.before(disclosure);
 }
 showOriginal();
 return {sense:()=>chosen,change(){showOriginal();if(details.open)void lookup();else invalidate();}};
}
root.ExaminaLexicon={enrich,identity,documentIdentity,apply,save,reset,has,loadPortable,mountSources};
})(globalThis);
