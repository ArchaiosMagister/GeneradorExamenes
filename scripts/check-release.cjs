#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync,execFileSync}=require('node:child_process');

const root=path.resolve(__dirname,'..');
const [suite,shardArg]=process.argv.slice(2);
const {browserTests,groups,buildChromiumPlan}=require('./chromium-plan.cjs');
const offlineFlags=new Set([
 'test-filologia-cantidad-latina-20261121.cjs',
 'test-filologia-latin-griego-20261121.cjs',
 'test-filologia-latin4-final-o-20261122.cjs',
 'test-filologia-regimen-acento-20261121.cjs',
 'test-greek-absolute-genitives-20261121.cjs',
 'test-greek-relative-grave-20261121.cjs',
 'test-greek-sentence-philology-20261121.cjs',
]);
const audits=[
 ['check-web.mjs'],
 ['audit-verbs-evidence.cjs'],
 ['audit-verb-coverage.cjs'],
 ['audit-sentence-lemmas.cjs'],
 ['audit-top-50-lemmas.cjs','--check'],
 ['audit-next-100-lemmas.cjs','--check'],
 ['audit-latin1-generated.cjs','--minimum=429'],
 ['audit-latin1-rest-183.cjs'],
 ['audit-greek-frequent-100.cjs']
];
const shard=Number(shardArg);
let checks;
switch(suite){
 case 'sources': {
  const skip=new Set([...browserTests,'test-device-compat.cjs','test-pwa.cjs']);
  checks=fs.readdirSync(__dirname).filter(name=>/^test-.*\.[cm]js$/.test(name)&&!skip.has(name))
   .sort().map(name=>[name,...(offlineFlags.has(name)?['--offline']:[])]);
  checks.push(...audits);
  break;
 }
 case 'chromium':
  if(!Number.isInteger(shard)||shard<1||shard>groups)throw Error('Shard Chromium inválido');
  {
   const plan=buildChromiumPlan()[shard-1];
   checks=plan.checks;
   console.log('Chromium '+shard+'/'+groups+': '+checks.length+' ejecuciones; carga de referencia '+plan.estimatedSeconds+' s');
  }
  break;
 case 'compatibility':
  checks=[['morfologia-2027-browser.cjs'],['test-pwa.cjs'],['test-autonomous-morphology-browser.cjs'],['test-device-compat.cjs'],['test-export-workspace.cjs'],['test-suite-teacher-bank-browser.cjs'],
   ['test-exam-external-gloss.cjs'],['test-exam-collatinus-gloss.cjs'],['test-phase-two-fields.cjs'],['test-phase-three-menu.cjs'],['test-phase-four-locks.cjs'],['test-phase-five-editing.cjs'],['test-latin-third-declension-table.cjs'],
   ['test-latin-verb-row-regeneration.cjs'],['test-latin4-nominal-options.cjs']];
  break;
 default:
  throw Error('Uso: node scripts/check-release.cjs sources | chromium <1–4> | compatibility');
}

const directory=path.join(root,'test-artifacts','ci',shardArg?suite+'-'+shard:suite);
fs.mkdirSync(directory,{recursive:true});
// GitHub monta el checkout con el propietario del runner dentro del contenedor.
const commit=execFileSync('git',['-c','safe.directory='+root,'rev-parse','HEAD'],{
 cwd:root,encoding:'utf8'
}).trim();
if(process.env.GITHUB_SHA&&process.env.GITHUB_SHA!==commit)
 throw Error('El checkout de CI no coincide con GITHUB_SHA');
const results=[];
for(const [name,...args] of checks){
 const file=fs.openSync(path.join(directory,name+'.log'),'w');
 let run;
 const started=performance.now();
 try{
  const env=suite==='compatibility'?
   {...process.env,PDF_TEST_BROWSER:'webkit',EXAM_TEST_BROWSER:'webkit'}:process.env;
  run=spawnSync(process.execPath,[path.join(__dirname,name),...args],{
   cwd:root,env,stdio:['ignore',file,file],timeout:660_000
  });
 }finally{fs.closeSync(file)}
 const durationMs=Math.round(performance.now()-started);
 const ok=run.status===0;
 results.push({name,args,ok,exit:run.status,signal:run.signal,error:run.error?.message,durationMs});
 console.log((ok?'OK   ':'FALLO')+' '+[name,...args].join(' ')+' ('+(durationMs/1000).toFixed(1)+' s)');
 if(!ok)console.error(fs.readFileSync(path.join(directory,name+'.log'),'utf8').slice(-5000));
}
fs.writeFileSync(path.join(directory,'summary.json'),JSON.stringify({commit,suite,shard:shardArg,results},null,2)+'\n');
process.exitCode=results.some(result=>!result.ok)?1:0;
