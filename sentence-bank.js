/* Personalizaciones docentes por identificador estable, sobre los corpus distribuidos. */
(function(root){
 'use strict';
 const courses={latin4:8,latin1:10,greek1:14};
 const scopes=['exam','review'];
 const storageKey='examina_teacher_sentence_bank_v1';
 const schema='examina-teacher-sentence-bank';
 const normalize=text=>text.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'')
  .replace(/æ/g,'ae').replace(/œ/g,'oe').replace(/ς/g,'σ')
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const empty=()=>({schema,version:1,entries:[],removed:[],recent:{}});
 const context=(course,scope)=>course+'/'+scope;
 function validId(id){return typeof id==='string'&&/^[a-z0-9][a-z0-9._-]{0,119}$/i.test(id)}
 function entry(raw){
  if(!raw||!validId(raw.id)||!Object.hasOwn(courses,raw.course)||!scopes.includes(raw.scope)||
   !Number.isInteger(raw.unit)||raw.unit<1||raw.unit>courses[raw.course]||
   !['B','M','A'].includes(raw.difficulty)||typeof raw.text!=='string'||
   raw.text.length>4000||!normalize(raw.text)||!Array.isArray(raw.tags)||
   raw.tags.length>100||raw.tags.some(tag=>typeof tag!=='string'||tag.length>200)||
   typeof raw.archived!=='boolean')throw Error('entry');
  return {...raw,text:raw.text.trim().normalize('NFC'),tags:[...new Set(raw.tags.map(tag=>tag.trim()).filter(Boolean))],approved:!raw.archived};
 }
 function decode(value){
  if(value?.schema!==schema||value.version!==1||!Array.isArray(value.entries)||
   !Array.isArray(value.removed)||value.removed.some(id=>!validId(id))||
   !value.recent||typeof value.recent!=='object')throw Error('format');
  const entries=value.entries.map(raw=>{
   const {id,text,course,scope,unit,difficulty,tags,archived}=entry(raw);
   return {id,text,course,scope,unit,difficulty,tags,archived};
  });
  const removed=[...new Set(value.removed)];
  if(new Set(entries.map(row=>row.id)).size!==entries.length||
   entries.some(row=>removed.includes(row.id)))throw Error('format');
  const recent={};
  for(const course of Object.keys(courses))for(const scope of scopes){
   const key=context(course,scope),ids=value.recent[key];
   if(ids!==undefined){
    if(!Array.isArray(ids)||ids.some(id=>!validId(id)))throw Error('format');
    recent[key]=[...new Set(ids)].slice(0,40);
   }
  }
  return {schema,version:1,entries,removed,recent};
 }
 function create(storage,originals){
  const read=()=>{
   const stored=storage.getItem(storageKey);
   return stored===null?empty():decode(JSON.parse(stored));
  };
  const write=state=>storage.setItem(storageKey,JSON.stringify(state));
  const stock=()=>originals().map(row=>({...row,scope:row.scope||'exam',archived:false}));
  function rows(state=read()){
   const base=new Map(stock().map(row=>[row.id,row]));
   for(const row of state.entries)base.set(row.id,entry({...base.get(row.id),...row}));
   for(const id of state.removed)base.delete(id);
   return [...base.values()];
  }
  function duplicate(row,all){
   const key=normalize(row.text);
   return all.filter(other=>other.id!==row.id&&other.course===row.course&&normalize(other.text)===key);
  }
  function put(state,row,all){
   const duplicates=duplicate(row,all);
   if(duplicates.some(other=>other.scope===row.scope))throw Error('duplicate');
   const {id,text,course,scope,unit,difficulty,tags,archived}=row;
   state.entries=state.entries.filter(other=>other.id!==row.id);
   state.entries.push({id,text,course,scope,unit,difficulty,tags,archived});
   state.removed=state.removed.filter(value=>value!==row.id);
   return duplicates.length>0;
  }
  function addOrEdit(values){
   const state=read(),all=rows(state);
   const previous=values.id&&all.find(row=>row.id===values.id);
   if(values.id&&!previous)throw Error('missing');
   const row=entry({...previous,...values,id:previous?.id||'teacher-'+root.crypto.randomUUID(),archived:values.archived??previous?.archived??false});
   const cross=put(state,row,all);
   write(state);
   return {row,cross};
  }
  function archive(id,archived){
   const state=read(),all=rows(state),row=all.find(item=>item.id===id);
   if(!row)throw Error('missing');
   // Cambiar el estado de una ficha original también funciona si ya había duplicados en el corpus.
   const {text,course,scope,unit,difficulty,tags}=row;
   state.entries=state.entries.filter(item=>item.id!==id);
   state.entries.push({id,text,course,scope,unit,difficulty,tags,archived});
   write(state);
  }
  function restoreOriginal(id){
   const state=read(),original=stock().find(row=>row.id===id);
   if(!original)throw Error('missing');
   state.entries=state.entries.filter(row=>row.id!==id);
   state.removed=state.removed.filter(value=>value!==id);
   write(state);
  }
  function remove(id){
   const state=read(),row=rows(state).find(item=>item.id===id);
   if(!row?.archived)throw Error('missing');
   state.entries=state.entries.filter(item=>item.id!==id);
   // Los originales eliminados siguen retirados aunque se actualice la PWA.
   if(stock().some(item=>item.id===id))state.removed.push(id);
   write(state);
  }
  function addText(text,defaults){
   const state=read(),all=rows(state);
   let added=0,duplicates=0,cross=0;
   for(const line of text.split(/\r?\n/u).map(line=>line.trim()).filter(Boolean)){
    const row=entry({...defaults,id:'teacher-'+root.crypto.randomUUID(),text:line,archived:false});
    try{
     if(put(state,row,all))cross++;
     all.push(row);
     added++;
    }catch(error){if(error.message!=='duplicate')throw error;duplicates++}
   }
   if(added)write(state);
   return {added,duplicates,cross};
  }
  function install(value){
   const incoming=decode(value);
   const currentOriginals=new Set(stock().map(row=>row.id));
   const incomingChanges=new Set([...incoming.entries.map(row=>row.id),...incoming.removed]);
   if(value.originals!==undefined){
    if(!Array.isArray(value.originals))throw Error('format');
    for(const raw of value.originals){
     const original=entry(raw);
     // Un registro retirado del paquete puede seguir recuperándose desde una copia.
     if(!currentOriginals.has(original.id)&&!incomingChanges.has(original.id)){
      incoming.entries.push(original);
      incomingChanges.add(original.id);
     }
    }
   }
   const state=read(),merged=new Map(state.entries.map(row=>[row.id,row]));
   const removed=new Set([...state.removed,...incoming.removed]);
   const proposed={...state,removed:[...removed]};
   for(const row of incoming.entries){
    merged.set(row.id,row);
    removed.delete(row.id);
   }
   proposed.entries=[...merged.values()].filter(row=>!removed.has(row.id));
   proposed.removed=[...removed];
   const existing=new Map(rows(state).map(row=>[row.id,row]));
   const effective=rows(proposed);
   for(const row of incoming.entries){
    const previous=existing.get(row.id);
    // Una copia propia conserva las colisiones históricas; rechaza las nuevas.
    if(previous&&normalize(previous.text)===normalize(row.text)&&previous.scope===row.scope&&previous.course===row.course)continue;
    if(duplicate(row,effective).some(other=>other.scope===row.scope))throw Error('duplicate');
   }
   for(const [key,ids] of Object.entries(incoming.recent))
    proposed.recent[key]=[...new Set([...ids,...(state.recent[key]||[])])].slice(0,40);
   write(proposed);
   return incoming.entries.filter(row=>duplicate(row,effective).some(other=>other.scope!==row.scope)).length;
  }
  function remember(course,scope,ids){
   if(!ids.length)return;
   const state=read(),key=context(course,scope);
   state.recent[key]=[...new Set([...ids.slice().reverse(),...(state.recent[key]||[])])].slice(0,40);
   write(state);
  }
  return {rows,addOrEdit,archive,restoreOriginal,remove,addText,install,remember,
   backup:()=>({...read(),originals:stock()}),recent:(course,scope)=>read().recent[context(course,scope)]||[],
   isOriginal:id=>stock().some(row=>row.id===id)};
 }
 // Los bloques generales siguen siendo léxicos. UD9–10 cubre dos unidades
 // gramaticales; UD11–12 de Latín I no tiene correlato en el cuaderno.
 function grammarUnits(course,blocks){
  return [...new Set(blocks.flatMap(block=>{
   const parts=/^UD(\d+)(?:\s*[-–—]\s*(?:UD)?(\d+))?$/iu.exec(block);
   if(!parts)return [];
   const start=Math.max(1,Number(parts[1]));
   const end=Math.min(courses[course],Number(parts[2]||parts[1]));
   return Array.from({length:Math.max(0,end-start+1)},(_,i)=>start+i);
  }))].sort((a,b)=>a-b);
 }
 const api={create,decode,normalize,grammarUnits,courses,storageKey};
 if(typeof module==='object')module.exports=api;
 else root.ExaminaSentenceBank=api;
})(globalThis);
