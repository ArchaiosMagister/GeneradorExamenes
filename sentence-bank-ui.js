/* Banco docente y diálogos de selección y guardado del Generador. */
(function(){
 'use strict';
 const el=id=>document.getElementById(id);
 const tr=(es,va)=>el('lang').value==='va'?va:es;
 const {courses,normalize,storageKey}=window.ExaminaSentenceBank;
 const names={latin4:'Latín 4.º ESO',latin1:'Latín I',greek1:'Griego I'};
 const namesVa={latin4:'Llatí 4t ESO',latin1:'Llatí I',greek1:'Grec I'};
 const difficulties=()=>({B:tr('Básica','Bàsica'),M:tr('Media','Mitjana'),A:'Alta'});
 const scopes=()=>({exam:tr('Examen','Examen'),review:tr('Repaso','Repàs')});
 const node=(tag,text,className)=>{
  const element=document.createElement(tag);
  if(text)element.textContent=text;
  if(className)element.className=className;
  return element;
 };
 function button(text,action,className='secondary'){
  const control=node('button',text,className);
  control.type='button';control.onclick=action;return control;
 }
 function labeled(text,control){
  const label=node('label',null,'suite-field');
  label.append(node('span',text),control);
  return label;
 }
 function options(select,items,value){
  select.replaceChildren(...Object.entries(items).map(([key,text])=>new Option(text,key)));
  select.value=value;
  if(select.selectedIndex<0)select.selectedIndex=0;
 }
 function unitOptions(course,any=false){
  return Object.fromEntries([...Array.from({length:courses[course]},(_,index)=>[index+1,'UD'+(index+1)]),
   ...(any?[['',tr('Todas','Totes')]]:[])]);
 }
 function errorText(error){
  if(error.message==='duplicate')return tr('La oración ya existe en este banco.','L’oració ja existix en este banc.');
  if(error.message==='entry'||error.message==='format')return tr('Revisa el texto, la unidad y el formato de los datos.','Revisa el text, la unitat i el format de les dades.');
  return tr('No se pudo completar la operación en este navegador.','No s’ha pogut completar l’operació en este navegador.');
 }
 const crossNotice=()=>tr('Hay coincidencias en el otro banco.','Hi ha coincidències en l’altre banc.');
 const refresh=()=>{
  if(!el('sentenceBankWorkspace').hidden)render();
  updateApprovedSentenceControls();
 };
 function dialog(title,content){
  const modal=node('dialog',null,'suite-dialog');
  const header=node('header');
  const heading=node('h2',title);heading.id='sentenceBankDialogHeading';
  const close=button('×',()=>modal.close(),'secondary suite-icon');
  close.setAttribute('aria-label',tr('Cerrar','Tanca'));
  header.append(heading,close);
  modal.setAttribute('aria-labelledby',heading.id);
  modal.append(header,content);
  modal.addEventListener('close',()=>modal.remove(),{once:true});
  document.body.append(modal);
  modal.showModal();
  return modal;
 }
 function defaults(course,scope){
  return {course,scope,unit:1,difficulty:'M',tags:[],text:''};
 }
 function edit(values,{batch=false,move=false,onSave=null}={}){
  const form=node('form'),text=node('textarea'),unit=node('select'),difficulty=node('select');
  const scope=node('select'),tags=node('input'),status=node('p',null,'suite-status');
  status.setAttribute('role','status');
  text.rows=batch?8:3;
  text.value=values.text;
  text.maxLength=batch?160000:4000;
  text.required=true;text.autofocus=true;
  text.lang=values.course==='greek1'?'grc':'la';text.spellcheck=false;text.setAttribute('autocapitalize','none');
  tags.value=values.tags.join(', ');
  options(unit,unitOptions(values.course),String(values.unit));
  options(difficulty,difficulties(),values.difficulty);
  if(move)options(scope,Object.fromEntries(Object.entries(scopes()).filter(([key])=>key!==values.scope)));
  const submit=node('button',move?tr('Trasladar','Trasllada'):batch?tr('Importar','Importa'):tr('Guardar','Guarda'));
  submit.type='submit';submit.className='suite-primary';
  const fields=node('div',null,'suite-fields');
  if(move)fields.append(labeled(tr('Banco de destino','Banc de destinació'),scope));
  else fields.append(labeled(tr('Unidad','Unitat'),unit),labeled(tr('Dificultad','Dificultat'),difficulty));
  form.append(labeled(batch?tr('Oraciones, una por línea','Oracions, una per línia'):tr('Oración','Oració'),text),fields);
  if(move){text.readOnly=true}
  else form.append(labeled(tr('Etiquetas, separadas por comas','Etiquetes, separades per comes'),tags));
  form.append(submit,status);
  const title=move?tr('Trasladar oración','Trasllada l’oració'):
   batch?tr('Importar texto','Importa text'):
   values.id?tr('Editar oración','Edita l’oració'):tr('Guardar oración','Guarda l’oració');
  const modal=dialog(title,form);
  form.onsubmit=event=>{
   event.preventDefault();
   const data={...values,text:text.value,unit:Number(unit.value),difficulty:difficulty.value,
    tags:tags.value.split(',').map(tag=>tag.trim()).filter(Boolean),scope:move?scope.value:values.scope};
   try{
    let message;
    if(batch){
     const result=sentenceBank.addText(data.text,data);
     message=tr('Importadas ','Importades ')+result.added+' · '+tr('Duplicadas ','Duplicades ')+result.duplicates;
     if(result.cross)message+=' · '+crossNotice();
    }else{
     const result=sentenceBank.addOrEdit(data);
     message=move?tr('Oración trasladada.','Oració traslladada.'):tr('Oración guardada.','Oració guardada.');
     if(result.cross)message+=' '+crossNotice();
    }
    modal.close();refresh();
    if(onSave)onSave(message);
    else el('sentenceBankStatus').textContent=message;
   }catch(error){status.textContent=errorText(error)}
  };
 }
 function pick(index){
  const context=sentenceContext();
  const content=node('div'),search=node('input'),list=node('ul',null,'sentence-bank-list'),status=node('p',null,'suite-status');
  search.type='search';search.autofocus=true;status.setAttribute('role','status');
  content.append(labeled(tr('Buscar','Busca'),search),status,list);
  const modal=dialog(tr('Elegir oración','Tria una oració'),content);
  const renderChoices=()=>{
   const q=normalize(search.value);
   const candidates=currentSentenceCandidates().filter(row=>normalize(row.text).includes(q));
   status.textContent=String(candidates.length)+' '+sentenceControlText().eligible;
   list.replaceChildren(...candidates.map(row=>{
    const item=node('li');
    const select=button(row.text,()=>{
     if(context===sentenceContext()&&applyBankSentence(index,row))modal.close();
     else status.textContent=tr('La oración ya está en el documento o ha dejado de estar disponible.',
      'L’oració ja està en el document o ha deixat d’estar disponible.');
    },'secondary sentence-bank-choice');
    select.lang=row.course==='greek1'?'grc':'la';
    item.append(select,node('span','UD'+row.unit+' · '+difficulties()[row.difficulty],'sentence-bank-meta'));
    return item;
   }));
  };
  search.oninput=renderChoices;
  renderChoices();
 }
 const current={course:'latin1',scope:'exam',unit:'',difficulty:'',query:'',archived:false,page:0};
 let workspace,course,scope,unit,difficulty,archived,search,list,status,summary,pageControls;
 const pageSize=50;
 function change(filter,value){
  current[filter]=value;
  current.page=0;
  if(filter==='course'){current.unit='';document.documentElement.dataset.bankCourse=value}
  render();
 }
 function render(){
  if(!workspace)return;
  const issue=sentenceBankIssue(current.course,current.scope);
  if(!sentenceBanksLoaded){summary.textContent=issue;return}
  options(course,el('lang').value==='va'?namesVa:names,current.course);
  options(scope,scopes(),current.scope);
  options(unit,unitOptions(current.course,true),current.unit);
  options(difficulty,{'':tr('Todas','Totes'),...difficulties()},current.difficulty);
  let rows;
  try{
   const query=normalize(current.query);
   rows=sentenceBank.rows().filter(row=>row.course===current.course&&row.scope===current.scope&&
    row.archived===current.archived&&(!current.unit||row.unit===Number(current.unit))&&
    (!current.difficulty||row.difficulty===current.difficulty)&&
    normalize(row.text+' '+row.tags.join(' ')).includes(query)).sort((a,b)=>a.unit-b.unit);
  }catch(error){status.textContent=errorText(error);return}
  const pages=Math.max(1,Math.ceil(rows.length/pageSize));
  current.page=Math.min(current.page,pages-1);
  const count=rows.length+' '+tr(rows.length===1?'oración':'oraciones',rows.length===1?'oració':'oracions');
  summary.textContent=issue?(rows.length?count+' · '+issue:issue):count;
  const start=current.page*pageSize;
  list.replaceChildren(...rows.slice(start,start+pageSize).map(renderRow));
  const previous=button(tr('Anterior','Anterior'),()=>{current.page--;render()});
  const next=button(tr('Siguiente','Següent'),()=>{current.page++;render()});
  previous.disabled=current.page===0;next.disabled=current.page>=pages-1;
  pageControls.replaceChildren(previous,node('span',(current.page+1)+' / '+pages),next);
  pageControls.hidden=pages<=1;
 }
 function renderRow(row){
  const item=node('li',null,'sentence-bank-row'),content=node('div');
  const text=node('p',row.text,'sentence-bank-text');text.lang=row.course==='greek1'?'grc':'la';
  const meta=node('p',['UD'+row.unit,difficulties()[row.difficulty],...row.tags].join(' · '),'sentence-bank-meta');
  content.append(text,meta);
  const actions=node('div',null,'sentence-bank-actions');
  const action=(operation,message)=>{
   try{operation();refresh();status.textContent=message}
   catch(error){status.textContent=errorText(error)}
  };
  const editor=button(tr('Editar','Edita'),()=>edit(row));editor.setAttribute('aria-label',editor.textContent+' '+row.text);
  const archive=button(row.archived?tr('Restaurar','Restaura'):tr('Archivar','Arxiva'),()=>action(
   ()=>sentenceBank.archive(row.id,!row.archived),row.archived?tr('Oración restaurada.','Oració restaurada.'):tr('Oración archivada.','Oració arxivada.')));
  const more=node('details',null,'sentence-bank-more');
  const toggle=node('summary','⋯');toggle.setAttribute('aria-label',tr('Más acciones','Més accions'));
  more.append(toggle);
  more.append(button(tr('Trasladar','Trasllada'),()=>edit(row,{move:true})));
  if(sentenceBank.isOriginal(row.id))more.append(button(tr('Recuperar original','Recupera l’original'),()=>{
   if(confirm(tr('¿Recuperar la oración original? Se descartan los cambios de esta ficha.','Vols recuperar l’oració original? Es descarten els canvis d’esta fitxa.')))
    action(()=>sentenceBank.restoreOriginal(row.id),tr('Original recuperado.','Original recuperat.'));
  }));
  if(row.archived)more.append(button(tr('Eliminar definitivamente','Elimina definitivament'),()=>{
   if(confirm(tr('¿Eliminar esta oración definitivamente?','Vols eliminar definitivament esta oració?')))
    action(()=>sentenceBank.remove(row.id),tr('Oración eliminada.','Oració eliminada.'));
  }));
  actions.append(editor,archive,more);
  item.append(content,actions);
  return item;
 }
 function mount(){
  workspace=node('section',null,'no-print suite-bank');workspace.id='sentenceBankWorkspace';workspace.hidden=true;
  workspace.setAttribute('aria-labelledby','sentenceBankTitle');
  el('examLayout').after(workspace);
  course=node('select');scope=node('select');unit=node('select');difficulty=node('select');search=node('input');archived=node('input');
  search.type='search';archived.type='checkbox';archived.setAttribute('role','switch');
  list=node('ul',null,'sentence-bank-list');
  summary=node('p',null,'suite-status');summary.setAttribute('role','status');
  status=node('p',null,'suite-status');status.id='sentenceBankStatus';status.setAttribute('role','status');
  pageControls=node('div',null,'sentence-bank-pages');pageControls.hidden=true;
  const importFile=node('input');importFile.type='file';importFile.accept='.json,application/json';importFile.hidden=true;
  importFile.onchange=async()=>{
   try{
    const file=importFile.files[0];if(!file)return;
    const cross=sentenceBank.install(JSON.parse(await file.text()));
    refresh();status.textContent=tr('Copia importada.','Còpia importada.')+(cross?' '+crossNotice():'');
   }catch(error){status.textContent=errorText(error)}
   finally{importFile.value=''}
  };
  function localize(){
   const heading=node('h2',tr('Banco de oraciones','Banc d’oracions'));heading.id='sentenceBankTitle';
   const header=node('header',null,'sentence-bank-header'),actions=node('div',null,'sentence-bank-actions');
   const add=button(tr('Nueva oración','Oració nova'),()=>edit(defaults(current.course,current.scope)),'suite-primary');
   const importText=button(tr('Importar texto','Importa text'),()=>edit(defaults(current.course,current.scope),{batch:true}));
   const importJson=button(tr('Importar JSON','Importa JSON'),()=>importFile.click());
   const exportJson=button(tr('Exportar JSON','Exporta JSON'),()=>{
    try{downloadBlob('banco-docente-oraciones.json',new Blob([JSON.stringify(sentenceBank.backup(),null,2)],{type:'application/json'}))}
    catch(error){status.textContent=errorText(error)}
   });
   actions.append(add,importText,importJson,exportJson);header.append(heading,actions);
   const filters=node('div',null,'sentence-bank-filters');
   const archiveLabel=node('label',null,'check suite-switch');
   archiveLabel.append(archived,node('span',tr('Archivadas','Arxivades')));
   filters.append(labeled(tr('Asignatura','Assignatura'),course),labeled(tr('Banco','Banc'),scope),
    labeled(tr('Buscar','Busca'),search),labeled(tr('Unidad','Unitat'),unit),
    labeled(tr('Dificultad','Dificultat'),difficulty),archiveLabel);
   workspace.replaceChildren(header,filters,status,summary,list,pageControls,importFile);
   if(!workspace.hidden)render();
  }
  course.onchange=()=>change('course',course.value);scope.onchange=()=>change('scope',scope.value);
  unit.onchange=()=>change('unit',unit.value);difficulty.onchange=()=>change('difficulty',difficulty.value);
  archived.onchange=()=>change('archived',archived.checked);search.oninput=()=>change('query',search.value);
  document.addEventListener('examina-sentence-bank-ready',()=>{if(!workspace.hidden)render()});
  window.addEventListener('storage',event=>{if(event.key===storageKey)refresh()});
  el('lang').addEventListener('change',localize);
  localize();
 }
 window.ExaminaSentenceBankUI={
  choose:pick,
  save(text){
   if(!text.trim())return;
   const course=currentCourse(),scope=sentenceDocumentType();
   edit({...defaults(course,scope),text,unit:Math.max(1,...sentenceExamUnits())},{
    onSave:message=>el('approvedSentenceStatus').textContent=message
   });
  },
  show(show){
   workspace.hidden=!show;
   if(show){
    document.documentElement.dataset.bankCourse=current.course;
    render();
   }else delete document.documentElement.dataset.bankCourse;
  }
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});
 else mount();
})();
