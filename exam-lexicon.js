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
function lemmaSpelling(value,language){
 const head=String(value||'').trim().normalize('NFC');
 if(language==='grc')return head.toLowerCase().replace(/ς/gu,'σ');
 return head.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
  .replace(/æ/gu,'ae').replace(/œ/gu,'oe').replace(/v/gu,'u').replace(/j/gu,'i');
}
function citation(entry,language){
 return String(entry||'').replace(/\([^)]*\)/gu,'').split(',')
  .map(part=>lemmaSpelling(part.replace(/^[\s–—−-]+|[\s–—−-]+$/gu,''),language)
   .replace(/\s+/gu,' ').replace(/\s*\/\s*/gu,'/')).filter(Boolean);
}
function profile(entry,language){
 const parts=citation(entry,language);
 const type=root.ExaminaVocabulary.classifyVocabularyEntry(entry,language==='grc'?'gr1':'lat1');
 return {head:parts[0]||'',type,parts,key:JSON.stringify(['citation',language,type,parts])};
}
function documentIdentity(row,course){
 const language=course==='greek1'?'grc':'la';
 return profile(row.requiredEntry||row.entry,language).key;
}
function describe(id){
 try{
  const [kind,source,entry,extra]=JSON.parse(id);
  if(kind==='teacher'){
   const language=source==='greek1'?'grc':'la';
   return {...profile(entry,language),language,document:true};
  }
  if(kind==='citation'&&['la','grc'].includes(source)&&typeof entry==='string'&&
     Array.isArray(extra)&&extra.every(part=>typeof part==='string'))
   return {language:source,head:extra[0],parts:extra,type:entry,key:id,document:true};
  if(kind==='Collatinus'&&typeof source==='string'&&/^\d+$/u.test(source)){
   const head=JSON.parse(entry)[0].replace(/\d+$/u,'');
   return {head:lemmaSpelling(head,'la'),language:'la',key:id,document:false};
  }
  if(kind==='Eulexis'&&typeof source==='string'&&/^\d+(?:\|.+)?$/u.test(source)&&typeof entry==='string')
   return {head:citation(entry,'grc')[0],language:'grc',key:id,document:false};
 }catch{}
 return null;
}
function isDocumentIdentity(id){return describe(id)?.document===true;}
function validIdentity(id,course){
 if(typeof id!=='string'||id.length>1200)return false;
 const description=describe(id);
 return !!description?.head&&description.language===(course==='greek1'?'grc':'la');
}
const headIndex=new Map();
let correctionHeads=new Map();
const groupKey=description=>description.language+'|'+description.head;
function readCorrections(){
 try{
  const raw=localStorage.getItem(correctionsKey)||'{}';
  if(raw!==serializedCorrections){
   parsedCorrections=new Map(Object.entries(JSON.parse(raw)));
   correctionHeads=new Map();
   for(const [id,value] of parsedCorrections){
    const description=describe(id);
    if(!description?.head||!value||typeof value!=='object')continue;
    const k=groupKey(description);
    if(!correctionHeads.has(k))correctionHeads.set(k,[]);
    correctionHeads.get(k).push({id,description,value});
   }
   serializedCorrections=raw;
  }
  return parsedCorrections;
 }catch{return new Map();}
}
function prepare(id){
 const description=describe(id);
 if(!description?.head)return Promise.resolve();
 const key=groupKey(description),existing=headIndex.get(key);
 if(existing)return existing.promise;
 const reader=description.language==='grc'?'Eulexis':'Collatinus';
 const lookup={candidates:null};
 headIndex.set(key,lookup);
 lookup.promise=root.ExaminaMorphologyReaders.query(reader,description.head).then(readings=>{
  const candidates=new Map();
  for(const reading of readings){
   const code=identity(reader,reading);
   if(!code||describe(code)?.head!==description.head)continue;
   // Una descomposición griega no identifica al lema compuesto.
   if(reader==='Eulexis'&&(!reading.exact||reading.preverbes?.length))continue;
   const candidate=profile(reading.citation||reading.lemme,description.language);
   if(reading.verbal)candidate.type='verbs';
   candidates.set(code,{...candidate,id:code});
  }
  lookup.candidates=[...candidates.values()];
  if(correctionHeads.has(key)&&!root.document?.getElementById('examExternalGlossDialog'))root.ExaminaFlushSentenceGlossary?.();
 }).catch(()=>{headIndex.delete(key);});
 return lookup.promise;
}
function canonical(description){
 if(!description.document)return description.key;
 const candidates=headIndex.get(groupKey(description))?.candidates;
 if(!candidates)return null;
 if(!candidates.length)return description.key;
 if(candidates.length===1&&description.type==='other'&&description.parts.length===1)return candidates[0].id;
 const compatible=candidates.filter(candidate=>candidate.type===description.type);
 // La clase solo basta cuando el lema tiene una lectura de esa clase.
 if(compatible.length===1)return compatible[0].id;
 if(compatible.length<2||description.parts.length<2)return null;
 const matches=compatible.filter(candidate=>JSON.stringify(candidate.parts)===JSON.stringify(description.parts));
 return matches.length===1?matches[0].id:null;
}
function related(id){
 const corrections=readCorrections();
 const description=describe(id);
 if(!description?.head)return {corrections,id,target:null,aliases:[]};
 const group=correctionHeads.get(groupKey(description))||[];
 if(group.length&&(description.document||group.some(record=>record.description.document))&&
    !headIndex.has(groupKey(description)))void prepare(id);
 const target=canonical(description);
 const aliases=target?group.filter(record=>record.id!==id&&canonical(record.description)===target):[];
 return {corrections,id:target||id,target,aliases};
}
const correctionFields=['entry','meaning','meaning_va','sense_es','sense_va'];
function resolvedCorrection(id){
 const {corrections,id:target,aliases}=related(id);
 const correction={};
 for(const field of correctionFields){
  const limit=field==='entry'?240:field.startsWith('sense_')?8000:500;
  const valid=value=>typeof value==='string'&&value.length<=limit;
  const value=corrections.get(target)?.[field]??corrections.get(id)?.[field];
  if(valid(value)){correction[field]=value;continue;}
  const values=new Set(aliases.map(record=>record.value[field]).filter(valid));
  if(values.size===1)correction[field]=[...values][0];
 }
 return correction;
}
function apply(row){
 if(!row?.lexicalIdentity)return row;
 const correction=resolvedCorrection(row.lexicalIdentity);
 const correctedFields=[...new Set([...(row.snapshotFields||[]),...Object.keys(correction)])];
 if(!correctedFields.length)return row;
 const original=row.lexicalOriginal||row;
 return {...row,...correction,uncorrectedMeaning:original.meaning,uncorrectedEntry:original.entry,
  correctedFields,automatic:false,teacherEdited:true};
}
function save(id,entry,key,value,dictionarySense){
 const {corrections,id:target,target:verified}=related(id);
 if(!verified)return false;
 const updated=new Map(corrections);
 const merged={...corrections.get(target),[key]:value};
 if(entry)merged.entry=entry;
 const senseKey=key==='meaning_va'?'sense_va':'sense_es';
 if(dictionarySense)merged[senseKey]=dictionarySense;
 else delete merged[senseKey];
 updated.set(target,merged);
 localStorage.setItem(correctionsKey,JSON.stringify(Object.fromEntries(updated)));
 return true;
}
function reset(id,field){
 const {corrections,id:target,aliases}=related(id);
 const updated=new Map(corrections);
 const senseKey=field==='meaning_va'?'sense_va':'sense_es';
 for(const key of new Set([id,target,...aliases.map(record=>record.id)])){
  if(!updated.has(key))continue;
  const value={...updated.get(key)};
  delete value[field];delete value[senseKey];delete value.entry;
  if(Object.keys(value).some(key=>correctionFields.includes(key)))updated.set(key,value);
  else updated.delete(key);
 }
 localStorage.setItem(correctionsKey,JSON.stringify(Object.fromEntries(updated)));
}
function canonicalIdentity(id){
 const description=describe(id);
 return description&&canonical(description)||id;
}
function has(id,field){
 if(!id)return false;
 const correction=resolvedCorrection(id);
 return field?Object.hasOwn(correction,field)||Object.hasOwn(correction,'entry'):!!Object.keys(correction).length;
}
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
/* Adaptador transitorio del selector de vocabulario: ambas distribuciones
 * comparten esta entrada, incluso cuando el HTML autónomo sólo dispone del
 * adaptador de diccionarios por sesión. Lexicon 1.0.1 debe ofrecerla en core.
 */
async function searchPicker(query,language){
 if(!['la','grc'].includes(language)||typeof query!=='string'||!query.trim()||query.length>120)
  throw TypeError('Consulta léxica no válida');
 const greek=language==='grc',reader=greek?'Eulexis':'Collatinus',dictionary=greek?'Bailly':'Gaffiot';
 const problems=[],result={reader,dictionary,readings:[],hits:[],problems};
 const isWord=greek?/^\p{Script=Greek}[\p{Script=Greek}\p{M}]{0,63}[’']?$/u:/^\p{Script=Latin}[\p{Script=Latin}\p{M}]{0,63}$/u;
 await Promise.all([
  (async()=>{if(!isWord.test(query))return;
   try{result.readings=await root.ExaminaMorphologyReaders.query(reader,query);}
   catch(error){problems.push(reader+': '+error.message);}
  })(),
  (async()=>{try{
   const lexicon=await loadPortable(),state=await lexicon.core.dictionaryStatus(language);
   if(!state.installed){problems.push(dictionary+' no instalado');return;}
   if(state.available===false||state.error){problems.push(dictionary+' no disponible');return;}
   const found=await lexicon.core.lookup(query,{language});
   result.hits=(found.hits||[]).slice(0,25);
   if(!result.hits.length&&typeof lexicon.suggest==='function'){
    const suggested=await lexicon.suggest([query],{language,limit:12});
    result.hits=suggested.hits||[];
   }
  }catch(error){problems.push(dictionary+': '+error.message);}})()
 ]);
 return result;
}
root.ExaminaLexicon={enrich,identity,documentIdentity,canonicalIdentity,isDocumentIdentity,validIdentity,prepare,apply,save,reset,has,loadPortable,mountSources,searchPicker};
})(globalThis);
