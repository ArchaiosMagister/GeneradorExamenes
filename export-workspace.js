/* Una zona de entrega y respaldo para el Generador.
 * Reubica los controles originales (con sus handlers y estados): no duplica
 * copias, exportadores, decisiones docentes ni bancos.
 */
(function(root){
 'use strict';
 const doc=root.document;
 const el=id=>doc.getElementById(id);
 const va=()=>el('lang')?.value==='va';
 const tr=(es,val)=>va()?val:es;
 const text=(node,value)=>{if(node)node.textContent=value};
 let installed=false;
 function style(){
  if(el('examinaWorkspaceStyles'))return;
  const css=doc.createElement('style');css.id='examinaWorkspaceStyles';
  css.textContent=[
   '#examPreviewActions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-width:0}',
   '#examPreviewActions button{min-height:44px;margin:0;padding:6px 10px}',
   '#paper #answerkey{display:none!important}',
   '@media screen{#examLayout #paper .exam-sheet{zoom:var(--examina-preview-zoom,1)}#examLayout #paper{overflow-x:auto}}',
   '#examPreviewActions #examPreviewZoom{display:flex;align-items:center;justify-content:flex-end;gap:6px;flex:0 0 auto;grid-column:1/-1;width:100%;margin-left:auto;min-width:0;font:650 13px/1.3 system-ui,sans-serif;color:var(--ink,#253750)}',
   '#examPreviewActions #examPreviewZoom button{flex:0 0 44px;inline-size:44px;min-inline-size:44px;max-inline-size:44px;min-height:44px;padding:5px;text-align:center;font-size:19px;background:var(--secondary-bg);border:1px solid var(--secondary-border);color:var(--secondary-ink)}',
   '#examPreviewActions #examPreviewZoom button:disabled{opacity:.48;cursor:not-allowed}',
   '#examPreviewActions #examZoomValue{min-width:45px;text-align:center;font-variant-numeric:tabular-nums;white-space:nowrap}',
   '#examPreviewActions #examPreviewZoom button:focus-visible{outline:2px solid var(--focus-course,#315c93);outline-offset:2px}',
   '#examLayout #docx{background:#19599e;color:#fff}',
   '#examLayout :is(#pdfDownload,#print){background:#a3222b;color:#fff}',
   '#examPreviewActions [role="status"]{width:100%;margin:0}',
   '#examPreviewActions [role="status"]:empty{position:absolute}',
   '#examinaPdfStatus[data-error="true"]{font-weight:650;color:var(--error-text,#ad342a)}',
   '@media screen and (min-width:901px){body.exam-redesign #examLayout{grid-template-rows:max-content minmax(0,1fr);row-gap:9px}body.exam-redesign #examLayout.layout>#examEditorPanel{grid-row:1 / span 2}body.exam-redesign #examLayout.layout>#paper{grid-row:2}#examPreviewActions{grid-column:2;grid-row:1}}',
   '@media screen and (min-width:1000px){#examPreviewActions{position:sticky;top:18px;z-index:2;background:var(--canvas)}body.exam-redesign #examLayout.layout>#paper{top:calc(27px + var(--preview-actions-height,44px));max-height:calc(100vh - 45px - var(--preview-actions-height,44px))}}',
   '@media screen and (max-width:900px), screen and (max-width:950px) and (max-height:500px) and (pointer:coarse){#examPreviewActions{order:0;width:100%;gap:6px}#examPreviewActions button{flex:1 1 auto}}',
   '/* iPad: cinco botones de entrega en una sola fila sin reducir su área táctil. */',
   '@media screen and (min-width:951px) and (max-width:1279px){#examLayout #examPreviewActions{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px}body.exam-redesign #examLayout #examPreviewActions>button{flex:none;inline-size:100%;max-inline-size:100%;min-inline-size:0;block-size:44px;min-block-size:44px;max-block-size:44px;padding:4px 5px;font-size:12px}#examLayout #examPreviewActions [role="status"]{grid-column:1/-1}}',
   '@media print{#examPreviewActions{display:none!important}}',
   '#examinaUnifiedBackup .buttons button{white-space:normal}',
   "\n/* Pestañas del inspector: únicamente la sección activa, sin ocultar nada al imprimir. */\n@media screen and (min-width:951px){\n body.exam-redesign #examEditorPanel[data-editor-section] #exam-ui-shell > :not(:where(#exam-ui-shell-title,#examPanelShortcuts)){\n  display:none!important\n }\n body.exam-redesign #examEditorPanel[data-editor-section=\"exam-ui-core\"] #exam-ui-shell > :is(#exam-ui-core,#exam-ui-shell-note),\n body.exam-redesign #examEditorPanel[data-editor-section=\"examQuestionSettings\"] #exam-ui-shell > #examQuestionSettings,\n body.exam-redesign #examEditorPanel[data-editor-section=\"examVisualSettings\"] #exam-ui-shell > #examVisualSettings,\n body.exam-redesign #examEditorPanel[data-editor-section=\"examQuestionSettings\"] #exam-ui-shell > #group-culture:not([hidden]),\n body.exam-redesign #examEditorPanel[data-editor-section=\"group-drafts\"] #exam-ui-shell > :is(#group-drafts,#examinaUnifiedBackup){\n  display:block!important\n }\n body.exam-redesign #examEditorPanel[data-editor-section] > #examScoring{\n  display:none!important\n }\n body.exam-redesign #examEditorPanel[data-editor-section=\"examScoring\"] > #examScoring:not([hidden]){\n  display:block!important\n }\n}\n\n@media screen{\n /* Estado activo inequívoco: borde de alto contraste, marca y superficie propia. */\n body.exam-redesign #examEditorPanel #exam-ui-shell #examPanelShortcuts > button[aria-pressed=\"true\"],\n body.exam-redesign #examEditorPanel #exam-ui-shell #examPanelShortcuts > button[aria-pressed=\"true\"]:hover{\n  position:relative;\n  z-index:1;\n  background:#075b76;\n  border:2px solid #68e9bd;\n  color:#fff;\n  font-weight:850;\n  filter:none;\n  box-shadow:inset 0 -4px 0 #68e9bd,0 0 0 2px #2da88b45,0 4px 11px #0004;\n }\n body.exam-redesign #examEditorPanel #exam-ui-shell #examPanelShortcuts > button[aria-pressed=\"true\"]::before{\n  content:\"✓\";\n  display:inline-flex;\n  align-items:center;\n  justify-content:center;\n  vertical-align:middle;\n  width:16px;\n  height:16px;\n  margin-right:5px;\n  box-sizing:border-box;\n  border-radius:50%;\n  background:#fff;\n  color:#075b76;\n  font:900 11px/1 system-ui,sans-serif;\n  pointer-events:none;\n }\n}\n",
   "\n/* Inspector de examen: densidad equilibrada sin modificar controles originales. */\n@media screen {\n body.exam-redesign #examEditorPanel #exam-ui-shell{gap:9px}\n body.exam-redesign #examEditorPanel #exam-ui-shell-title{font-size:18px;line-height:1.2}\n body.exam-redesign #examEditorPanel #exam-ui-shell-note{margin:-3px 0 0;font-size:12px;line-height:1.32}\n body.exam-redesign #examEditorPanel #exam-ui-shell :is(#exam-ui-core,#examScoring,#examVisualSettings,#group-drafts){\n  padding:10px;border-radius:9px\n }\n body.exam-redesign #examEditorPanel #exam-ui-meta{gap:5px 8px;padding-bottom:6px}\n body.exam-redesign #examEditorPanel #exam-ui-meta .field>label{margin-bottom:2px;font-size:12px}\n body.exam-redesign #examEditorPanel #exam-ui-meta .field :is(input,select){min-height:36px;padding:5px 7px}\n body.exam-redesign #examEditorPanel #primaryExamSettings h3{\n  font-size:13.5px;margin-bottom:6px;line-height:1.3\n }\n body.exam-redesign #examEditorPanel #primaryExamHeading{\n  min-height:32px;padding:6px 9px;border-left:3px solid var(--accent);border-radius:5px\n }\n body.exam-redesign #examEditorPanel :is(#examVisualSettings,#group-drafts)>summary{\n  min-height:39px;padding:7px 9px;border-left:3px solid var(--accent);\n  background:var(--soft);color:var(--soft-ink);\n  font-size:13px;line-height:1.3;font-weight:700\n }\n body.exam-redesign #examEditorPanel #examVisualSettings .exam-ui-visual-body{\n  padding:9px;gap:8px\n }\n body.exam-redesign #examEditorPanel #examVisualSettings .exam-ui-question-rows{gap:7px}\n body.exam-redesign #examEditorPanel #examVisualSettings .exam-ui-question-row{\n  padding:8px;gap:7px\n }\n body.exam-redesign #examEditorPanel #group-drafts .buttons{gap:6px}\n body.exam-redesign #examEditorPanel #exam-ui-meta :is(#primaryCoursePicker,#primaryModelPicker){grid-column:span 3}\n /* Atajos de desplazamiento, sin reemplazar los desplegables reales. */\n body.exam-redesign #examEditorPanel #examPanelShortcuts{\n  display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin:0;\n  padding:0 0 2px;scroll-margin-top:16px\n }\n body.exam-redesign #examEditorPanel #examPanelShortcuts>button{\n  flex:0 0 auto;min-height:32px;padding:5px 9px;\n  border:1px solid var(--soft-border);border-radius:7px;\n  background:var(--soft);color:var(--soft-ink);\n  font-size:11.5px;font-weight:700;line-height:1.2;white-space:nowrap;cursor:pointer\n }\n body.exam-redesign #examEditorPanel #examPanelShortcuts>button:hover{\n  background:var(--editor-hover)\n }\n body.exam-redesign #examEditorPanel #examPanelShortcuts>button:focus-visible{\n  outline:2px solid var(--focus-course);outline-offset:2px\n }\n body.exam-redesign #examEditorPanel #exam-ui-shell :is(#exam-ui-core,#examQuestionSettings,#examScoring,#examVisualSettings,#group-drafts){\n  scroll-margin-top:14px\n }\n @media (max-width:950px){\n  body.exam-redesign #examEditorPanel #examPanelShortcuts{display:none}\n }\n @media(max-width:760px), (pointer:coarse){\n  body.exam-redesign #examEditorPanel :is(#examVisualSettings,#group-drafts)>summary{min-height:44px}\n  body.exam-redesign #examEditorPanel #exam-ui-meta .field :is(input,select){min-height:44px}\n }\n}",
   "\n/* Refinamiento de presentación: sin alterar el contenido imprimible. */\n@media screen {\n body.exam-redesign #examEditorPanel #examQuestionMenus {gap:4px}\n body.exam-redesign #examEditorPanel #examQuestionMenus .exam-question-heading {\n  padding:5px 8px;min-height:35px;font-size:13px;font-weight:750;line-height:1.25\n }\n body.exam-redesign #examEditorPanel #examQuestionMenus .exam-question-config {\n  gap:5px;padding:6px 8px 7px\n }\n body.exam-redesign #examEditorPanel #examQuestionMenus :is(.question-editor,.greek-choice-editor-rows,.greek-question-options) {gap:4px}\n body.exam-redesign #examEditorPanel #examQuestionMenus :is(.exam-word-editor,.lex-word-control,.greek-question-actions) {\n  gap:4px 6px;padding:3px 0;align-items:end\n }\n body.exam-redesign #examEditorPanel #examQuestionMenus :is(.exam-regenerate-word,.lex-word-control>button,.greek-question-actions>button,[data-regenerate-question]) {\n  border-radius:7px;font-size:12px;line-height:1.3;min-height:34px;padding:5px 9px\n }\n body.exam-redesign #examEditorPanel #examQuestionMenus .exam-question-name {font-weight:750}\n body.exam-redesign #examEditorPanel #examQuestionMenus .exam-question-status {font-weight:550;letter-spacing:.01em}\n #examPreviewActions #draftStatus {margin:0;font-size:11px;line-height:1.35;min-height:15px}\n #examPreviewActions #saveDraft {box-sizing:border-box;position:relative}\n #examPreviewActions #saveDraft[data-save-state=\"dirty\"] {border:2px solid #b57b22}\n #examPreviewActions #saveDraft[data-save-state=\"saving\"] {border:2px solid #4474b0}\n #examPreviewActions #saveDraft[data-save-state=\"saved\"] {border:2px solid #25765b}\n #examPreviewActions #saveDraft[data-save-state=\"error\"] {border:2px solid #b33838}\n #paper[data-examina-focus=\"decl\"] :is(.exam-question[data-exam-kind=\"decl\"],.exam-question[data-morph-kind=\"decl\"],.exam-question[data-greek-kind=\"decl\"],.greek-choice-subquestion[data-greek-kind=\"decl\"]),\n#paper[data-examina-focus=\"verb\"] :is(.exam-question[data-exam-kind=\"verb\"],.exam-question[data-morph-kind=\"verb\"],.exam-question[data-greek-kind=\"verb\"],.greek-choice-subquestion[data-greek-kind=\"verb\"]),\n#paper[data-examina-focus=\"forms\"] :is(.exam-question[data-exam-kind=\"forms\"],.exam-question[data-morph-kind=\"forms\"],.exam-question[data-greek-kind=\"forms\"],.greek-choice-subquestion[data-greek-kind=\"forms\"]),\n#paper[data-examina-focus=\"pronouns\"] :is(.exam-question[data-exam-kind=\"pronouns\"],.exam-question[data-morph-kind=\"pronouns\"],.exam-question[data-greek-kind=\"pronouns\"],.greek-choice-subquestion[data-greek-kind=\"pronouns\"]),\n#paper[data-examina-focus=\"lex\"] :is(.exam-question[data-exam-kind=\"lex\"],.exam-question[data-morph-kind=\"lex\"],.exam-question[data-greek-kind=\"lex\"],.greek-choice-subquestion[data-greek-kind=\"lex\"]),\n#paper[data-examina-focus=\"culture\"] :is(.exam-question[data-exam-kind=\"culture\"],.exam-question[data-morph-kind=\"culture\"],.exam-question[data-greek-kind=\"culture\"],.greek-choice-subquestion[data-greek-kind=\"culture\"]),\n#paper[data-examina-focus=\"sent\"] :is(.exam-question[data-exam-kind=\"sent\"],.exam-question[data-morph-kind=\"sent\"],.exam-question[data-greek-kind=\"sent\"],.greek-choice-subquestion[data-greek-kind=\"sent\"],.exam-question[data-greek-kind=\"sentences\"]),\n#paper[data-examina-focus=\"etymology\"] :is(.exam-question[data-exam-kind=\"etymology\"],.exam-question[data-morph-kind=\"etymology\"],.exam-question[data-greek-kind=\"etymology\"],.greek-choice-subquestion[data-greek-kind=\"etymology\"],.exam-question[data-exam-kind=\"greek-plurilingual\"]),\n#paper[data-examina-focus-fallback=\"greek-competence\"] .exam-question[data-exam-kind=\"greek-competence\"] {\n  outline:2px solid var(--accent,#386ba2)!important;\n  outline-offset:2px;\n  background-color:color-mix(in srgb,var(--accent,#386ba2) 12%,white)!important;\n  border-radius:3px\n }\n @media(min-width:951px) and (max-width:1279px) {\n  #examLayout #examPreviewActions {grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}\n  body.exam-redesign #examLayout #examPreviewActions>button {font-size:12px;padding:5px 7px;min-height:44px;block-size:44px}\n  #examLayout #examPreviewActions :is(#draftStatus,#examinaPdfStatus,#exportValidationStatus) {grid-column:1/-1}\n }\n @media(max-width:760px), (pointer:coarse) {\n  body.exam-redesign #examEditorPanel #examQuestionMenus .exam-question-heading {min-height:44px}\n  body.exam-redesign #examEditorPanel #exam-ui-shell #examQuestionMenus :is(button:not(.exam-question-toggle),select,input:not([type=checkbox])) {min-height:44px}\n  #examLayout #examPreviewActions>button {min-height:44px}\n }\n}\n",
  ].join('\n');
  doc.head.append(css);
 }
 function labelize(){
  const shortcuts=el('examPanelShortcuts');
  if(shortcuts){
   shortcuts.setAttribute('aria-label',tr('Apartados del editor','Apartats de l’editor'));
   for(const button of shortcuts.querySelectorAll('button[data-target]'))
    button.textContent=tr(button.dataset.labelEs,button.dataset.labelVa);
   const active=shortcuts.querySelector('button[aria-pressed="true"]');
   const heading=el('exam-ui-shell-title');
   if(active&&heading)
    heading.textContent=active.dataset.target==='exam-ui-core'
     ?tr('Preparar el examen','Preparar l’examen')
     :tr(active.dataset.labelEs,active.dataset.labelVa);
  }
  el('examPreviewActions')?.setAttribute('aria-label',tr('Acciones de la vista previa','Accions de la vista prèvia'));
  el('examPreviewZoom')?.setAttribute('aria-label',tr('Zoom de la vista previa','Zoom de la vista prèvia'));
  text(el('examZoomLabel'),tr('Zoom','Zoom'));
  el('examZoomOut')?.setAttribute('aria-label',tr('Reducir zoom','Reduir el zoom'));
  el('examZoomIn')?.setAttribute('aria-label',tr('Ampliar zoom','Augmentar el zoom'));
  text(el('docx'),'Exportar Word');
  text(el('pdfDownload'),'Exportar PDF');
  text(el('print'),'Imprimir');
  text(el('group-drafts')?.querySelector('summary'),tr('Intercambiar borradores (.json)','Intercanviar esborranys (.json)'));
  text(el('group-morph')?.querySelector('summary'),tr('Herramientas morfológicas','Eines morfològiques'));
  text(el('group-import')?.querySelector('summary'),tr('Importación y copias de datos','Importació i còpies de dades'));
  text(el('saveDraft'),tr('Guardar borrador','Guardar esborrany'));
  text(el('restoreDraft'),tr('Recuperar borrador','Recuperar esborrany'));
  text(el('downloadDraft'),tr('Descargar borrador editable (.json)','Descarregar esborrany editable (.json)'));
  text(el('loadDraft'),tr('Importar borrador (.json)','Importar esborrany (.json)'));
  text(el('examinaUnifiedBackup')?.querySelector('summary'),tr('Copia completa','Còpia completa'));
  text(el('examinaBackupExport'),tr('Descargar copia completa (.json)','Descarregar còpia completa (.json)'));
  text(el('examinaBackupChoose'),tr('Importar copia completa (.json)','Importar còpia completa (.json)'));
 }
 function confirmGlossExport(button,warning,download){
  const previous=el('examGlossExportWarning');
  if(previous?.open)return;
  previous?.remove();
  const dialog=doc.createElement('dialog');
  dialog.id='examGlossExportWarning';dialog.className='suite-dialog no-print';
  dialog.setAttribute('aria-labelledby','examGlossExportTitle');
  dialog.setAttribute('aria-describedby','examGlossExportMessage');
  dialog.innerHTML='<h2 id="examGlossExportTitle"></h2><p id="examGlossExportMessage"></p>'+
   '<div class="exam-reading-actions"><button type="button" class="secondary" autofocus></button>'+
   '<button type="button" class="secondary"></button><button type="button" class="suite-primary" data-confirm-export></button></div>';
  dialog.querySelector('h2').textContent=button.textContent;
  dialog.querySelector('p').textContent=warning;
  const [review,cancel,confirm]=dialog.querySelectorAll('button');
  review.textContent=tr('Revisar lecturas','Revisa les lectures');
  cancel.textContent=tr('Cancelar','Cancel·la');
  confirm.textContent=tr('Descargar de todos modos','Descarrega igualment');
  review.onclick=()=>{dialog.close();el('examRefinementReview').click()};
  cancel.onclick=()=>dialog.close();
  confirm.onclick=()=>{dialog.close();download()};
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  doc.body.append(dialog);
  button.focus({preventScroll:true});
  dialog.showModal();
 }
 function configureExport(){
  const exportGroup=el('group-export'),drafts=el('group-drafts');
  if(!exportGroup||!drafts)return;
  const toolbar=doc.createElement('div');toolbar.id='examPreviewActions';
  toolbar.className='no-print';toolbar.setAttribute('role','group');
  const pdf=doc.createElement('button');pdf.id='pdfDownload';pdf.type='button';pdf.className='secondary';
  const status=doc.createElement('p');status.id='examinaPdfStatus';status.setAttribute('role','status');
  const validation=doc.createElement('p');validation.id='exportValidationStatus';validation.setAttribute('role','status');
  const draftStatus=el('draftStatus');draftStatus.textContent='';
  // Zoom de lectura exclusivo de la vista previa: nunca modifica los datos del examen.
  const zoom=doc.createElement('div');zoom.id='examPreviewZoom';zoom.className='exam-preview-zoom';
  zoom.setAttribute('role','group');
  const zoomLabel=doc.createElement('span');zoomLabel.id='examZoomLabel';
  const zoomOut=doc.createElement('button');zoomOut.id='examZoomOut';zoomOut.type='button';
  zoomOut.className='secondary';zoomOut.textContent='−';
  const zoomValue=doc.createElement('output');zoomValue.id='examZoomValue';
  zoomValue.setAttribute('for','examZoomOut examZoomIn');
  zoomValue.setAttribute('aria-live','polite');
  const zoomIn=doc.createElement('button');zoomIn.id='examZoomIn';zoomIn.type='button';
  zoomIn.className='secondary';zoomIn.textContent='+';
  zoom.append(zoomLabel,zoomOut,zoomValue,zoomIn);
  const zoomStorageKey='examina_preview_zoom_v1';
  let zoomPercent=100;
  try{
   const stored=Number(root.localStorage.getItem(zoomStorageKey));
   if(Number.isInteger(stored)&&stored>=50&&stored<=200&&stored%10===0)zoomPercent=stored;
  }catch(_error){/* El zoom funciona incluso sin almacenamiento local. */}
  const applyZoom=()=>{
   el('paper').style.setProperty('--examina-preview-zoom',String(zoomPercent/100));
   zoomValue.textContent=zoomPercent+'%';
   zoomOut.disabled=zoomPercent<=50;
   zoomIn.disabled=zoomPercent>=200;
  };
  const changeZoom=delta=>{
   zoomPercent=Math.max(50,Math.min(200,zoomPercent+delta));
   applyZoom();
   try{root.localStorage.setItem(zoomStorageKey,String(zoomPercent))}catch(_error){}
  };
  zoomOut.addEventListener('click',()=>changeZoom(-10));
  zoomIn.addEventListener('click',()=>changeZoom(10));
  applyZoom();
  toolbar.append(el('saveDraft'),el('restoreDraft'),el('docx'),pdf,el('print'),zoom,draftStatus,status,validation);
  el('paper').before(toolbar);
  new ResizeObserver(()=>{
   if(toolbar.offsetHeight>0)el('examLayout').style.setProperty('--preview-actions-height',toolbar.offsetHeight+'px');
  }).observe(toolbar);

  // Conservar las referencias internas usadas al regenerar y restaurar borradores.
  exportGroup.hidden=true;
  // El panel académico no está siempre visible: mostrar el motivo del bloqueo
  // junto a la acción solicitada, sin modificar la evidencia ni la puntuación.
  let confirmedButton=null;
  for(const id of ['docx','print','pdfDownload']){
   el(id)?.addEventListener('click',event=>{
    const paper=el('paper'),course=el('course')?.value;
    let message='';
    if(!paper?.querySelector('.exam-sheet')){
     message=tr('Genera primero un examen.','Genera primer un examen.');
    }else if(root.ExaminaTeacherReview?.evidenceMayExport?.(paper,
     {latin1:'lat1',latin4:'lat4',greek1:'gr1'}[course])===false){
     message=tr('Revisa la evidencia de la forma pendiente o regenera ese elemento.','Revisa l’evidència de la forma pendent o regenera eixe element.');
     root.ExaminaSuite?.openEvidence?.();
    }else if(root.ExaminaScoring?.canExport?.()===false){
     message=root.ExaminaScoring.preflight().message||tr('Exportación bloqueada por la puntuación. Revisa la distribución de puntos del examen.','Exportació bloquejada per la puntuació. Revisa la distribució de punts de l’examen.');
    }
    validation.textContent=message;
    const button=event.currentTarget;
    const warning=!message&&id!=='print'&&button!==confirmedButton&&root.ExaminaGlossExportWarning?.();
    if(!message&&!warning)return;
    event.preventDefault();event.stopImmediatePropagation();
    if(warning)confirmGlossExport(button,warning,()=>{
     confirmedButton=button;
     try{button.click()}finally{confirmedButton=null}
    });
   },true);
  }
  const backup=el('examinaUnifiedBackup');
  if(backup){
   drafts.after(backup);
   const details=backup.querySelector('details');if(details)details.open=false;
  }
  root.ExaminaPdfExport?.init?.();
 }
 function configurePanelShortcuts(){
  // Solo cambia qué panel se dibuja en escritorio. Conserva nodos, eventos,
  // valores, puntuaciones y el funcionamiento táctil original (<=950 px).
  const shell=el('exam-ui-shell'),panel=el('examEditorPanel');
  if(!shell||!panel||el('examPanelShortcuts'))return;
  const destinations=[
   ['exam-ui-core','Documento','Document'],
   ['examQuestionSettings','Preguntas','Preguntes'],
   ['group-drafts','Borradores','Esborranys']
  ];
  const nav=doc.createElement('nav');
  nav.id='examPanelShortcuts';nav.className='no-print';
  nav.setAttribute('aria-label','Apartados del editor');
  function select(id){
   const target=el(id);
   if(!target)return;
   panel.dataset.editorSection=id;
   for(const button of nav.querySelectorAll('button[data-target]'))
    button.setAttribute('aria-pressed',String(button.dataset.target===id));
   if(target.tagName==='DETAILS')target.open=true;
   const heading=el('exam-ui-shell-title');
   const button=nav.querySelector('button[data-target="'+id+'"]');
   if(heading&&button){
    heading.textContent=id==='exam-ui-core'
     ?tr('Preparar el examen','Preparar l’examen')
     :tr(button.dataset.labelEs,button.dataset.labelVa);
   }
  }
  for(const [id,es,val] of destinations){
   const target=el(id);
   if(!target)continue;
   const button=doc.createElement('button');
   button.type='button';
   button.dataset.target=id;
   button.setAttribute('aria-controls',id);
   button.dataset.labelEs=es;button.dataset.labelVa=val;
   button.textContent=tr(es,val);
   button.setAttribute('aria-pressed','false');
   button.addEventListener('click',()=>select(id));
   nav.append(button);
  }
  if(nav.childElementCount){
   const note=el('exam-ui-shell-note');
   if(note?.parentElement===shell)note.after(nav);
   else shell.prepend(nav);
   select('exam-ui-core');
  }
 }

 /* Interacciones de presentación: no se reescribe el motor ni el HTML del examen. */
 function configureRefinement(){
  const paper=el('paper'),toolbar=el('examPreviewActions'),questions=el('examQuestionMenus');
  const save=el('saveDraft'),feedback=el('draftStatus');
  if(!paper||!toolbar||!questions||!save||!feedback)return;
  let activeKind=null;
  const selectors={
   decl:['.exam-question[data-exam-kind="decl"]','.exam-question[data-morph-kind="decl"]','.exam-question[data-greek-kind="decl"]','.greek-choice-subquestion[data-greek-kind="decl"]'],
   verb:['.exam-question[data-exam-kind="verb"]','.exam-question[data-morph-kind="verb"]','.exam-question[data-greek-kind="verb"]','.greek-choice-subquestion[data-greek-kind="verb"]'],
   forms:['.exam-question[data-exam-kind="forms"]','.exam-question[data-morph-kind="forms"]','.exam-question[data-greek-kind="forms"]','.greek-choice-subquestion[data-greek-kind="forms"]'],
   pronouns:['.exam-question[data-exam-kind="pronouns"]','.exam-question[data-morph-kind="pronouns"]','.exam-question[data-greek-kind="pronouns"]','.greek-choice-subquestion[data-greek-kind="pronouns"]'],
   lex:['.exam-question[data-exam-kind="lex"]','.exam-question[data-morph-kind="lex"]','.exam-question[data-greek-kind="lex"]'],
   culture:['.exam-question[data-exam-kind="culture"]','.exam-question[data-morph-kind="culture"]'],
   sent:['.exam-question[data-exam-kind="sent"]','.exam-question[data-morph-kind="sent"]','.exam-question[data-greek-kind="sent"]','.exam-question[data-greek-kind="sentences"]'],
   etymology:['.exam-question[data-exam-kind="etymology"]','.exam-question[data-greek-kind="etymology"]','.greek-choice-subquestion[data-greek-kind="etymology"]','.exam-question[data-exam-kind="greek-plurilingual"]']
  };
  function previewTarget(kind){
   let target=paper.querySelector((selectors[kind]||[]).join(','));
   paper.removeAttribute('data-examina-focus-fallback');
   if(!target&&['decl','verb','forms','pronouns'].includes(kind)){
    target=paper.querySelector('.exam-question[data-exam-kind="greek-competence"]');
    if(target)paper.dataset.examinaFocusFallback='greek-competence';
   }
   return target;
  }
  function focusQuestion(kind,move){
   if(!selectors[kind])return;
   activeKind=kind;
   paper.dataset.examinaFocus=kind;
   const heading=previewTarget(kind);
   if(!move||!heading||paper.scrollHeight<=paper.clientHeight+16)return;
   const pane=paper.getBoundingClientRect(),item=heading.getBoundingClientRect();
   if(item.top<pane.top+12||item.bottom>pane.bottom-12)
    paper.scrollTop+=item.top-pane.top-25;
  }
  questions.addEventListener('toggle',event=>{
   const panel=event.target;
   if(panel.matches?.('details.exam-question-panel[data-question]')&&panel.open)
    root.requestAnimationFrame(()=>focusQuestion(panel.dataset.question,true));
  },true);
  questions.addEventListener('click',event=>{
   const summary=event.target.closest?.('summary.exam-question-heading');
   const panel=summary?.closest('details[data-question]');
   if(panel)root.requestAnimationFrame(()=>{if(panel.open)focusQuestion(panel.dataset.question,true)});
  });

  // El indicador solo confirma éxito si el guardado original concluyó bien.
  let state='dirty';
  const descriptions={
   dirty:['Cambios sin guardar','Canvis sense guardar'],
   saving:['Guardando…','Guardant…'],
   saved:['Guardado en este navegador','Guardat en este navegador'],
   error:['No se pudo guardar. Exporta el borrador JSON.','No s’ha pogut guardar. Exporta l’esborrany JSON.']
  };
  function setSaveState(next,keepMessage){
   state=next;save.dataset.saveState=next;
   save.setAttribute('aria-label',tr('Guardar borrador','Guardar esborrany')+' · '+tr(...descriptions[next]));
   if(!keepMessage)feedback.textContent=tr(...descriptions[next]);
   feedback.dataset.saveState=next;
  }
  setSaveState('dirty');
  save.addEventListener('click',()=>setSaveState('saving'),true);
  save.addEventListener('click',()=>{
   let exists=false;
   try{exists=!!root.localStorage.getItem('examina_draft_v14')}catch(_){}
   const success=exists&&/^Borrador guardado en este navegador/.test(feedback.textContent);
   setSaveState(success?'saved':'error');
  });
  const restore=el('restoreDraft');
  restore?.addEventListener('click',()=>{
   root.queueMicrotask(()=>{
    if(/^Borrador recuperado/.test(feedback.textContent))setSaveState('saved',true);
   });
  });
  const markDirty=()=>{
   if(state!=='dirty')setSaveState('dirty');
  };
  doc.addEventListener('input',event=>{
   if(event.target?.closest?.('#examLayout'))markDirty();
  },true);
  doc.addEventListener('change',event=>{
   if(event.target?.closest?.('#examLayout'))markDirty();
  },true);
  el('lang')?.addEventListener('change',()=>root.requestAnimationFrame(()=>setSaveState(state)));

  doc.addEventListener('examina-gloss-decision-change',markDirty);
  new root.MutationObserver(records=>{
   const changesPreview=record=>{
    if(record.target?.closest?.('#answerkey'))return false;
    if(record.type!=='childList')return true;
    const nodes=[...record.addedNodes,...record.removedNodes];
    return !nodes.length||nodes.some(node=>node.nodeType!==1||
     (node.id!=='answerkey'&&!node.matches?.('[data-answer-anchor]')));
   };
   if(records.some(changesPreview))markDirty();
  }).observe(paper,{subtree:true,childList:true,characterData:true});
 }

 function init(){
  if(installed||!el('exam-ui-shell')||!el('examinaUnifiedBackup'))return;
  installed=true;style();configureExport();configurePanelShortcuts();labelize();configureRefinement();
  doc.dispatchEvent(new Event('examina-workspace-ready'));
  const pwa1=el('pwaDataBackup'),pwa2=el('pwaExamBackup');
  if(pwa1)pwa1.hidden=true;
  if(pwa2)pwa2.hidden=true;
  el('lang')?.addEventListener('change',()=>root.requestAnimationFrame(labelize));
 }
 function ready(){
  // El rediseño principal monta #exam-ui-shell al finalizar DOMContentLoaded.
  // Esperamos un frame para respetar el orden de las inicializaciones online/offline.
  root.requestAnimationFrame(init);
 }
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',ready,{once:true});
 else ready();
})(window);
