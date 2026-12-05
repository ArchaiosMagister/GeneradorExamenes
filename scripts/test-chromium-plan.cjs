'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {browserTests,browserTimings,groups,quotaTest,greekQuotaConfigurations,buildChromiumPlan}=require('./chromium-plan.cjs');

const plan=buildChromiumPlan();
assert.equal(groups,4);
assert.equal(plan.length,groups);
assert.deepEqual(plan,buildChromiumPlan(),'La distribución debe ser determinista');
assert.equal(new Set(browserTests).size,browserTests.length,'Registro duplicado');
for(const name of browserTests)assert(fs.existsSync(path.join(__dirname,name)),'Prueba inexistente: '+name);
const checks=plan.flatMap(group=>group.checks);
const unsplit=checks.filter(([name])=>name!==quotaTest);
assert.deepEqual(unsplit.map(([name])=>name).sort(),browserTests.filter(name=>name!==quotaTest).sort(),
 'Cada prueba no fragmentada debe ejecutarse exactamente una vez');
assert(unsplit.every(args=>args.length===1),'No introducir argumentos en otras pruebas');
for(const [i,group] of plan.entries()){
 assert.deepEqual(group.checks.filter(([name])=>name===quotaTest),[[quotaTest,'--matrix-part='+(i+1)]],
  'Cada grupo debe ejecutar una parte distinta de la matriz griega');
}
const expected=[];
for(const file of ['index.html','offline.html'])
 for(const lang of ['es','va'])
  for(const model of ['morphology','complete'])expected.push({file,lang,model});
const keys=rows=>rows.map(row=>JSON.stringify(row)).sort();
assert.deepEqual(keys(greekQuotaConfigurations()),keys(expected),'Ejecución directa completa');
const pieces=plan.map((_,i)=>greekQuotaConfigurations(i+1));
assert(pieces.every(rows=>rows.length===2),'Dos configuraciones por parte');
for(const rows of pieces)for(const property of ['file','lang','model'])
 assert.equal(new Set(rows.map(row=>row[property])).size,2,'Reparto de '+property+' desequilibrado');
assert.deepEqual(keys(pieces.flat()),keys(expected),'Sin omisiones ni duplicidades en la matriz griega');
for(const part of [0,5,1.5,NaN,'1',null])assert.throws(()=>greekQuotaConfigurations(part));
const weights=new Map(browserTimings);
for(const group of plan){
 const seconds=group.checks.reduce((sum,[name])=>sum+weights.get(name)/(name===quotaTest?groups:1),0);
 assert.equal(group.estimatedSeconds,seconds,'Estimación incoherente');
}
const old=Array.from({length:groups},(_,i)=>browserTimings.reduce((sum,[,seconds],j)=>sum+(j%groups===i?seconds:0),0));
const oldMax=Math.max(...old),newMax=Math.max(...plan.map(group=>group.estimatedSeconds));
assert(newMax<=oldMax,'La planificación no debe empeorar la carga histórica máxima');
console.log('Chromium: '+browserTests.length+' pruebas, '+checks.length+' ejecuciones; matriz de ocho configuraciones íntegra. Carga histórica máxima: '+oldMax+' s → '+newMax+' s.');
