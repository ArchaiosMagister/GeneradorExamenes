'use strict';
// Duraciones de referencia (segundos, redondeadas) de la CI 47538665383,
// commit 716e2af11a711ae1a642f943bd783fb57f3293da. Actualizar con los
// durationMs del summary.json cuando cambien materialmente las pruebas.
// Una sola lista de pruebas para Chromium y para las exclusiones de sources.
const browserTimings=[
 ['test-academic-evidence-browser.cjs',5],
 ['test-auditoria-ui.cjs',4],
 ['test-autonomous-morphology-browser.cjs',40],
 ['test-approved-sentence-exports.cjs',72],
 ['test-approved-sentence-glossary.cjs',8],
 ['test-approved-sentence-isolation.cjs',13],
 ['test-bidirectional-editors.cjs',83],
 ['test-cierre-ud1.cjs',6],
 ['test-compact-exam-sidebar.cjs',5],
 ['test-correcciones-latin.cjs',2],
 ['test-eulexis-browser.cjs',2],
 ['test-exam-external-gloss.cjs',20],
 ['test-exam-collatinus-gloss.cjs',22],
 ['test-exam-glossary.cjs',11],
 ['test-exam-indent-consistency.cjs',8],
 ['test-exam-ui-redesign.cjs',5],
 ['test-export-workspace.cjs',22],
 ['test-final-export-preflight.cjs',3],
 ['test-greek-academic-expansion.cjs',35],
 ['test-greek1-sentence-integration.cjs',32],
 ['test-greek-all-unit-form-quotas.cjs',624],
 ['test-greek-choice-audit.cjs',55],
 ['test-greek-choice-bullets-spacing.cjs',12],
 ['test-greek-choice-groups.cjs',16],
 ['test-greek-choice-number-glossary.cjs',12],
 ['test-greek-choice-semantics-and-isolation.cjs',29],
 ['test-greek-complete-ud5-regressions.cjs',6],
 ['test-greek-etymology-distinct-roots.cjs',28],
 ['test-greek-morph-regeneration.cjs',6],
 ['test-greek-movable-nu-browser.cjs',6],
 ['test-greek-question-regeneration.cjs',10],
 ['test-greek-review-browser.cjs',1],
 ['test-greek-two-ending-adjectives.cjs',74],
 ['test-greek-two-modes-legacy-drafts.cjs',23],
 ['test-greek-ud5-quota-indent.cjs',3],
 ['test-greek-ui.cjs',9],
 ['test-latin-deponents-ud7-ud9-20261122.cjs',4],
 ['test-latin-deponents-ud9-ud10-present-20261122.cjs',3],
 ['test-latin-hostis-ignis-20261122.cjs',3],
 ['test-latin-mf-i-stems-20261122.cjs',3],
 ['test-latin-neuter-i-stems-20261122.cjs',3],
 ['test-latin-nominal-integrity.cjs',7],
 ['test-latin-passive-phrases.cjs',4],
 ['test-latin-semantic-syntagms.cjs',18],
 ['test-latin-third-declension-forms.cjs',4],
 ['test-latin-third-declension-table.cjs',7],
 ['test-latin-verbal-curriculum-20261122.cjs',7],
 ['test-latin-verb-row-regeneration.cjs',8],
 ['test-latin-vir-paradigm-20261122.cjs',3],
 ['test-latin1-sentence-units.cjs',16],
 ['test-latin4-conjugation-isolated-forms.cjs',8],
 ['test-latin4-nominal-options.cjs',7],
 ['test-lemma-browser.cjs',2],
 ['test-lemma-review-theme.cjs',4],
 ['test-lex-menu-sync.cjs',3],
 ['test-lex-part-regeneration.cjs',3],
 ['test-morph-question-isolation.cjs',6],
 ['test-morph-quotas-curriculum-regeneration.cjs',51],
 ['test-nominal-agreement.cjs',2],
 ['test-per-question-visual-format.cjs',94],
 ['test-phase-five.cjs',7],
 ['test-phase-five-editing.cjs',40],
 ['test-phase-four-review-browser.cjs',3],
 ['test-phase-four-locks.cjs',35],
 ['test-phase-one.cjs',1],
 ['test-phase-six.cjs',7],
 ['test-phase-three-integration.cjs',11],
 ['test-phase-three-menu.cjs',25],
 ['test-phase-two-fields.cjs',25],
 ['test-phonetic-filter-isolation.cjs',4],
 ['test-preview.cjs',34],
 ['test-question-part-regeneration.cjs',5],
 ['test-question-visual-layout.cjs',7],
 ['test-regeneration-audit.cjs',16],
 ['test-real-exam-audit.cjs',128],
 ['test-review-sentence-scopes.cjs',16],
 ['test-sentence-points-and-drafts.cjs',15],
 ['test-single-word-regeneration.cjs',38],
 ['test-sintagmas-aprobados-169.cjs',7],
 ['test-subquestion-scoring.cjs',5],
 ['test-suite-teacher-bank-browser.cjs',14],
 ['test-syntagm-variation.cjs',2],
 ['test-toolbar-button-sizes.cjs',2],
 ['test-ui-refinement.cjs',6],
 ['test-valencian-imperative.cjs',2],
 ['test-valenciano-browser.cjs',2],
 ['test-verb-curriculum-browser.cjs',3],
 ['test-vg-unit-controls.cjs',3],
 ['test-vocabulary.cjs',23],
 ['test-word-gloss-columns.cjs',11],
 ['test-word-palatino.cjs',3],
];
const browserTests=browserTimings.map(([name])=>name);
const groups=4;
const quotaTest='test-greek-all-unit-form-quotas.cjs';
// Ocho configuraciones independientes (cada una abre su propio contexto).
// Emparejar configuraciones complementarias reparte archivos, idiomas y modelos.
const quotaMatrix=['index.html','offline.html'].flatMap(file=>
 ['es','va'].flatMap(lang=>['morphology','complete'].map(model=>({file,lang,model}))));
function greekQuotaConfigurations(part){
 if(part===undefined)return quotaMatrix.map(config=>({...config}));
 if(!Number.isInteger(part)||part<1||part>groups)throw Error('Parte de matriz griega inválida: '+part);
 return quotaMatrix.filter((_,index)=>Math.min(index,quotaMatrix.length-1-index)===part-1)
  .map(config=>({...config}));
}
function buildChromiumPlan(){
 if(new Set(browserTests).size!==browserTests.length||!browserTests.includes(quotaTest)||
    browserTimings.some(([,seconds])=>!Number.isFinite(seconds)||seconds<=0))
  throw Error('Registro de pruebas Chromium inválido');
 const bins=Array.from({length:groups},()=>({estimatedSeconds:0,checks:[]}));
 // Una porción de la auditoría griega por runner: conserva las ocho
 // configuraciones sin concentrar la prueba más costosa en un solo proceso.
 const quotaSeconds=browserTimings.find(([name])=>name===quotaTest)[1]/groups;
 for(let i=0;i<groups;i++){
  bins[i].checks.push([quotaTest,'--matrix-part='+(i+1)]);
  bins[i].estimatedSeconds=quotaSeconds;
 }
 // Longest processing time first: enviar cada prueba restante al grupo
 // de menor carga estimada. Desempates deterministas por orden del registro.
 const remaining=browserTimings.filter(([name])=>name!==quotaTest)
  .sort((a,b)=>b[1]-a[1]);
 for(const [name,seconds] of remaining){
  const bin=bins.reduce((a,b)=>a.estimatedSeconds<=b.estimatedSeconds?a:b);
  bin.checks.push([name]);bin.estimatedSeconds+=seconds;
 }
 return bins;
}
module.exports={browserTests,browserTimings,groups,quotaTest,greekQuotaConfigurations,buildChromiumPlan};
