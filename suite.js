/* Espacios de trabajo, vista previa y recuperación local del Generador. */
(function(){
 'use strict';
 const el=id=>document.getElementById(id);
 const tr=(es,va)=>el('lang').value==='va'?va:es;
 const snapshot=()=>window.ExaminaUnifiedCurrentExam?.();
 const autoKey='examina_autosaved_draft_v1',libraryKey='examina_document_library_v1';
 const layout=el('examLayout'),paper=el('paper'),nav=document.querySelector('.vocab-tabbar');
 const title=document.querySelector('.top h1'),settings=document.createElement('details');
 const settingsTitle=document.createElement('summary'),settingsContent=document.createElement('div');
 const bankButton=button('Banco de oraciones',()=>navigate('bank'),'vmShowSentences');
 const editorTab=el('examQuestionsTab'),generator=el('vmShowExam');
 const history=[],future=[];
 let current=null,currentJson='',timer=null,restoring=false,workspace='generator',pendingOrder=[],orderContext='',editorInput=null;
 const scrollPositions=new Map();
 function button(label,action,id){
  const result=document.createElement('button');
  result.type='button';result.textContent=label;result.className='secondary';
  if(id)result.id=id;
  result.addEventListener('click',action);
  return result;
 }
 function navigate(next){
  if(workspace!==next){
   scrollPositions.set(workspace,window.scrollY);
   requestAnimationFrame(()=>window.scrollTo(0,scrollPositions.get(next)||0));
  }
  workspace=next;
  window.ExaminaSentenceBankUI.show(next==='bank');
  layout.hidden=next!=='generator';
  layout.style.display=next==='generator'?'':'none';
  if(next!=='vocabulary')el('vocabularyGenerator').classList.remove('active');
  if(next!=='required')el('vocabManager').classList.remove('active');
  generator.classList.toggle('active',next==='generator');
  bankButton.classList.toggle('active',next==='bank');
  generator.setAttribute('aria-pressed',String(next==='generator'));
  bankButton.setAttribute('aria-pressed',String(next==='bank'));
  if(next!=='generator')layout.classList.remove('suite-expanded');
  settings.open=false;
 }
 function openEvidence(){
  const section=el('academicEvidenceReview');
  if(!section||section.closest('dialog[open]'))return;
  const dialog=document.createElement('dialog');dialog.className='suite-dialog no-print';
  const heading=document.createElement('h2');heading.id='suiteEvidenceTitle';
  heading.textContent=tr('Evidencia de la forma','Evidència de la forma');
  const close=button(tr('Cerrar','Tanca'),()=>dialog.close());
  const parent=section.parentNode,next=section.nextSibling;
  dialog.setAttribute('aria-labelledby',heading.id);
  dialog.append(heading,section,close);document.body.append(dialog);
  section.open=true;
  const course=section.querySelector('#academicEvidenceCourse');
  course.value=({latin4:'lat4',latin1:'lat1',greek1:'gr1'})[currentCourse()];
  course.dispatchEvent(new Event('change'));
  dialog.addEventListener('close',()=>{parent.insertBefore(section,next);dialog.remove()},{once:true});
  dialog.showModal();
 }
 function openQuestion(heading){
  const aliases={declension:'decl',conjugation:'verb',sentences:'sent',verbforms:'verb',
   'greek-competence':'decl','greek-plurilingual':'etymology'};
  const raw=heading.dataset.greekKind||heading.dataset.morphKind||heading.dataset.examKind;
  const key=aliases[raw]||raw;
  const detail=[...el('examQuestionMenus').querySelectorAll('[data-question]')].find(item=>
   !item.hidden&&item.dataset.question===key);
  if(!detail)return;
  layout.classList.remove('suite-expanded');
  editorTab.click();
  el('examPanelShortcuts')?.querySelector('[data-target="examQuestionSettings"]')?.click();
  detail.open=true;
  requestAnimationFrame(()=>{
   const summary=detail.querySelector('summary');
   summary.focus({preventScroll:true});summary.scrollIntoView({block:'nearest'});
  });
 }
 function orderedParts(){
  if(el('sheetType').value!=='review'||(currentCourse()==='greek1'&&el('model').value==='complete'))return [];
  const sheet=paper.querySelector('.exam-sheet');
  return [...examActivationParts(sheet)].filter(([key])=>!key.startsWith('lex:'));
 }
 function orderKey(){return [currentCourse(),el('model').value,el('sheetType').value].join('/')}
 function restoreOrder(order){
  orderContext=orderKey();
  pendingOrder=Array.isArray(order)?order.filter(key=>typeof key==='string').slice(0,30):[];
 }
 function applyQuestionOrder(){
  const parts=orderedParts();
  if(!parts.length||!pendingOrder.length||orderContext!==orderKey())return;
  const desired=parts.slice().sort(([left],[right])=>{
   const a=pendingOrder.indexOf(left),b=pendingOrder.indexOf(right);
   return (a<0?Infinity:a)-(b<0?Infinity:b);
  });
  if(desired.every(([key],index)=>key===parts[index][0]))return;
  const sheet=paper.querySelector('.exam-sheet');
  const anchor=document.createComment('');
  parts[0][1].nodes[0].before(anchor);
  anchor.after(...desired.flatMap(([,part])=>part.nodes));
  anchor.remove();
  renumberLatinMorphQuestions(sheet);
 }
 function moveQuestion(key,offset){
  const order=orderedParts().map(([name])=>name),index=order.indexOf(key),target=index+offset;
  if(index<0||target<0||target>=order.length)return;
  [order[index],order[target]]=[order[target],order[index]];
  restoreOrder(order);applyQuestionOrder();window.ExaminaScoring?.sync?.();schedule();
  renderMoveButtons();
 }
 function renderMoveButtons(){
  const parts=orderedParts(),panels=el('examQuestionMenus');
  for(const control of panels.querySelectorAll('.suite-reorder'))control.remove();
  for(const [index,[key]] of parts.entries()){
   const raw=key.split(':')[1],kind=({sentences:'sent',conjugation:'verb',declension:'decl'})[raw]||raw;
   const body=panels.querySelector('[data-question="'+kind+'"]:not([hidden]) .exam-question-config');
   if(!body)continue;
   const actions=document.createElement('div');actions.className='suite-reorder';
   for(const [offset,icon,es,va] of [[-1,'↑','Subir pregunta','Puja la pregunta'],[1,'↓','Bajar pregunta','Baixa la pregunta']]){
    const control=button(icon,()=>moveQuestion(key,offset));
    control.classList.add('suite-icon');control.title=tr(es,va);control.setAttribute('aria-label',control.title);
    control.disabled=index+offset<0||index+offset>=parts.length;
    actions.append(control);
   }
   body.prepend(actions);
  }
 }
 function savedJson(value){return JSON.stringify({...value,created:''})}
 function read(key,fallback){
  try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
 }
 function write(key,value){
  try{localStorage.setItem(key,JSON.stringify(value));return true}
  catch{return false}
 }
 function updateHistoryControls(){
  el('undoGeneration').disabled=!history.length&&!read('examina_previous_v14',null);
  el('redoGeneration').disabled=!future.length;
 }
 function rememberSnapshot(next,record){
  if(!next||restoring)return false;
  const json=savedJson(next);
  if(json===currentJson)return false;
  if(record&&current){
   history.push(current);
   if(history.length>25)history.shift();
   future.length=0;
  }
  current=next;currentJson=json;
  return true;
 }
 function checkpoint(draft){
  if(el('redoGeneration'))rememberSnapshot(draft,true);
 }
 function commit({record=true}={}){
  clearTimeout(timer);timer=null;
  if(restoring)return;
  const next=snapshot();
  if(!rememberSnapshot(next,record))return;
  const ok=write(autoKey,next);
  el('suiteAutosaveStatus').dataset.saved=String(ok);
  localizeAutosave();
  updateHistoryControls();
 }
 function schedule(){
  if(restoring)return;
  clearTimeout(timer);timer=setTimeout(commit,450);
 }
 function restore(value,apply=window.ExaminaApplyExamHistory){
  restoring=true;
  try{apply(value)}finally{restoring=false}
  currentJson='';commit({record:false});renderMoveButtons();localize();
 }
 function changeHistory(undo){
  commit();
  const from=undo?history:future,to=undo?future:history;
  const next=from.pop()||(undo?read('examina_previous_v14',null):null);
  if(!next)return;
  editorInput=null;
  if(current)to.push(current);
  restore(next);
  updateHistoryControls();
 }
 function promoteTemplate(value){
  const {html,answerData,externalGloss,glossReadings,passiveReadings,created,...draft}=value;
  if(draft.greekChoices){
   const {flags,number,retro}=draft.greekChoices;
   draft.greekChoices={flags,number:{quantity:number.quantity},retro:{quantity:retro.quantity}};
  }
  return {...draft,created,html:'',seed:'',
   sentenceState:{...draft.sentenceState,lines:[],locked:[]},
   questionActivation:{...draft.questionActivation,omitted:[]}};
 }
 function setupLibrary(){
  const group=document.createElement('div');group.className='suite-document-library';
  const select=document.createElement('select');select.id='suiteDocumentList';
  const label=document.createElement('label');label.htmlFor=select.id;
  const use=button('',()=>{
   const saved=read(libraryKey,{items:[]}).items.find(item=>item.id===select.value);
   if(!saved)return;
   commit();
   if(current){history.push(current);future.length=0}
   restore(saved.draft,saved.template?window.ExaminaRestoreTemplate:window.ExaminaApplyExamHistory);
  });
  const remove=button('',()=>{
   const library=read(libraryKey,{version:1,items:[]});
   if(!select.value||!confirm(tr('¿Eliminar este documento guardado?','Vols eliminar este document guardat?')))return;
   library.items=library.items.filter(item=>item.id!==select.value);
   if(write(libraryKey,library))paint();
  });
  function add(template){
   const draft=snapshot();
   if(!draft)return;
   const fallback=template?tr('Plantilla','Plantilla'):tr('Copia','Còpia');
   const name=prompt(template?tr('Nombre de la plantilla','Nom de la plantilla'):tr('Nombre de la copia','Nom de la còpia'),draft.title+' · '+fallback)?.trim();
   if(!name)return;
   const library=read(libraryKey,{version:1,items:[]}),id=crypto.randomUUID();
   library.items.push({id,name,template,draft:template?promoteTemplate(draft):draft});
   if(write(libraryKey,library)){paint();select.value=id;selection()}
   else el('suiteAutosaveStatus').textContent=tr('No hay espacio para guardar la copia.','No hi ha espai per a guardar la còpia.');
  }
  const duplicate=button('',()=>add(false),'suiteDuplicate');
  const template=button('',()=>add(true),'suiteSaveTemplate');
  function selection(){use.disabled=remove.disabled=!select.value}
  function paint(){
   const selected=select.value;
   label.textContent=tr('Documentos y plantillas','Documents i plantilles');
   duplicate.textContent=tr('Duplicar documento','Duplica el document');
   template.textContent=tr('Guardar plantilla','Guarda la plantilla');
   use.textContent=tr('Abrir','Obri');
   remove.textContent=tr('Eliminar','Elimina');
   const items=read(libraryKey,{items:[]}).items;
   select.replaceChildren(new Option(tr('Seleccionar','Selecciona'),''),...items.map(item=>
    new Option((item.template?tr('Plantilla','Plantilla'):tr('Copia','Còpia'))+' · '+item.name,item.id)));
   select.value=selected;
   selection();
  }
  select.onchange=selection;
  group.append(duplicate,template,label,select,use,remove);
  el('group-drafts').append(group);
  el('lang').addEventListener('change',paint);
  paint();
 }
 function localize(){
  title.textContent=tr('Generador de exámenes','Generador d’exàmens');
  generator.textContent=tr('Generador','Generador');
  bankButton.textContent=tr('Banco de oraciones','Banc d’oracions');
  settingsTitle.textContent=tr('Ajustes','Ajustos');
  el('vgShow').textContent=tr('Generar vocabulario','Genera vocabulari');
  el('vmShowList').textContent=tr('Vocabulario exigible','Vocabulari exigible');
  window.ExaminaValencianGloss?.translateDom?.(settingsContent,el('lang').value);
  el('appearanceMode').setAttribute('aria-label',tr('Modo de apariencia','Mode d’aparença'));
  el('examSettingsTab').textContent=tr('Documento','Document');
  el('suiteOpenDrafts').textContent=tr('Borradores','Esborranys');
  el('generate').textContent=tr('Sortear','Sorteja');
  el('suiteScoringTitle').textContent=tr('Baremo','Barem');
  el('suiteScoringDetails').hidden=el('sheetType').value==='review';
  const restore=el('restoreDraft'),save=el('saveDraft');
  save.textContent=tr('Guardar','Guarda');restore.textContent=tr('Recuperar','Recupera');
  const undo=el('undoGeneration'),redo=el('redoGeneration');
  undo.title=tr('Deshacer','Desfés');redo.title=tr('Rehacer','Refés');
  for(const control of [undo,redo])control.setAttribute('aria-label',control.title);
  const expand=el('suiteExpand');
  expand.title=layout.classList.contains('suite-expanded')?tr('Restaurar editor','Recupera l’editor'):tr('Ampliar vista previa','Amplia la vista prèvia');
  expand.setAttribute('aria-label',expand.title);
  expand.setAttribute('aria-pressed',String(layout.classList.contains('suite-expanded')));
  localizeAutosave();
 }
 function localizeAutosave(){
  const status=el('suiteAutosaveStatus');
  if(status?.dataset.saved)status.textContent=status.dataset.saved==='true'?
   tr('Guardado automático','Guardat automàtic'):
   tr('No se pudo guardar automáticamente.','No s’ha pogut guardar automàticament.');
 }
 function setupWorkspace(){
  const toolbar=el('examPreviewActions');
  const expanded=button('⛶',()=>{
   layout.classList.toggle('suite-expanded');localize();
   if(layout.classList.contains('suite-expanded'))el('examPreviewTab').click();
  },'suiteExpand');
  const undo=el('undoGeneration'),redo=button('↪',()=>changeHistory(false),'redoGeneration');
  undo.onclick=()=>changeHistory(true);undo.textContent='↩';
  [undo,redo,expanded].forEach(control=>control.classList.add('suite-icon'));
  el('restoreDraft').addEventListener('click',()=>queueMicrotask(localize));
  const generateButton=el('generate');
  generateButton.removeAttribute('aria-describedby');
  toolbar.prepend(generateButton);
  toolbar.append(undo,redo,expanded,el('examRefinementReview'));
  const autosave=document.createElement('span');autosave.id='suiteAutosaveStatus';autosave.setAttribute('role','status');
  toolbar.append(autosave);
  const total=document.createElement('span');total.id='suitePointsTotal';toolbar.append(total);
  const scoreStatus=el('examScoringTotal');
  if(scoreStatus){
   const paintTotal=()=>{
    total.hidden=el('sheetType').value==='review'||!window.ExaminaScoring?.rows().length;
    total.textContent=(window.ExaminaScoring?.format(window.ExaminaScoring.total())||'0')+' p.';
    total.title=tr('Puntuación total','Puntuació total');
   };
   new MutationObserver(paintTotal).observe(scoreStatus,{subtree:true,childList:true});
   paintTotal();
  }
  el('exam-ui-core').append(el('examVisualSettings'));
  const scoring=el('examScoring'),scoringDetails=document.createElement('details');
  const summary=document.createElement('summary');summary.id='suiteScoringTitle';scoringDetails.id='suiteScoringDetails';
  scoringDetails.append(summary,scoring);el('examQuestionSettings').append(scoringDetails);
  const compatibility=el('group-import');
  if(compatibility)el('group-drafts').append(compatibility);
  const historyRestored=read(autoKey,null);
  if(historyRestored){
   try{restore(historyRestored)}catch{commit({record:false})}
  }else commit({record:false});
  setupLibrary();localize();updateHistoryControls();
  document.addEventListener('examina-gloss-decision-change',schedule);
  new MutationObserver(()=>{
   schedule();
   if(el('sheetType').value==='review')renderMoveButtons();
   else el('examQuestionMenus').querySelectorAll('.suite-reorder').forEach(buttons=>buttons.remove());
  }).observe(paper,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['data-sentence-locked']});
  new MutationObserver(renderMoveButtons).observe(el('examQuestionMenus'),{childList:true});
  layout.addEventListener('beforeinput',event=>{
   if(event.target!==editorInput||timer===null){
    checkpoint(snapshot());
    editorInput=event.target;
   }
  },true);
  layout.addEventListener('input',schedule,true);
  layout.addEventListener('change',schedule,true);
  el('sheetType').addEventListener('change',localize);
  window.addEventListener('pagehide',()=>commit());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)commit()});
  document.addEventListener('keydown',event=>{
   if(event.key==='Escape'&&layout.classList.contains('suite-expanded')&&!document.querySelector('dialog[open]')){
    layout.classList.remove('suite-expanded');localize();
   }
  });
  paper.addEventListener('click',event=>{
   if(event.target.closest('button,input,select,.exam-question-points')||getSelection()?.type==='Range')return;
   const heading=event.target.closest('.exam-question,.greek-choice-subquestion');
   if(heading)openQuestion(heading);
  });
 }
 function mount(){
  const header=document.createElement('div');header.className='suite-header no-print';
  nav.before(header);header.append(document.querySelector('header.top'),nav,settings);
  nav.append(bankButton);
  new ResizeObserver(()=>{
   layout.style.setProperty('--suite-header-height',header.offsetHeight+'px');
  }).observe(header);
  settings.id='suiteSettings';settings.className='suite-settings';
  settings.append(settingsTitle,settingsContent);
  const appearance=nav.querySelector('.appearance-picker');
  if(appearance)settingsContent.append(appearance);
  for(const id of ['vgShow','vmShowList'])settingsContent.append(el(id));
  settingsContent.append(button('',()=>{
   navigate('generator');
   el('examSettingsTab').click();
   el('examPanelShortcuts').querySelector('[data-target="group-drafts"]').click();
  },'suiteOpenDrafts'));
  const bibliography=document.querySelector('footer a');
  if(bibliography)settingsContent.append(bibliography);
  const schola=document.createElement('a');schola.textContent='ScholaClassica';
  schola.href='https://archaiosmagister.github.io/ScholaClassica/';schola.target='_blank';schola.rel='noopener';settingsContent.append(schola);
  if(el('pwaPanel'))settingsContent.append(el('pwaPanel'));
  generator.addEventListener('click',()=>navigate('generator'));
  el('vgShow').addEventListener('click',()=>navigate('vocabulary'));
  el('vmShowList').addEventListener('click',()=>navigate('required'));
  el('lang').addEventListener('change',()=>requestAnimationFrame(()=>{
   localize();renderMoveButtons();
  }));
  document.addEventListener('examina-workspace-ready',setupWorkspace,{once:true});
 }
 window.ExaminaSuite={openEvidence,checkpoint,restoreOrder,applyQuestionOrder,questionOrder:()=>orderedParts().map(([key])=>key)};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});
 else mount();
})();
