'use strict';
// Fuente de las auditorías históricas de filología: el banco general, NO el exigible.
// La adscripción histórica solo conserva las ubicaciones de las fichas cotejadas.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
function generalCourses(){
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const parse=(marker,end)=>{
  const a=html.indexOf(marker),b=html.indexOf(end,a+marker.length);
  assert(a>=0&&b>a,'No se localiza el banco general '+marker);
  return JSON.parse(html.slice(a+marker.length,b));
 };
 const banks={latin1:parse('let vocab=',';\n'),latin4:parse('vocab.push(...',');\n')};
 assert.equal(banks.latin1.length,1106);
 assert.equal(banks.latin4.length,541);
 return Object.fromEntries(Object.entries(banks).map(([course,rows])=>{
  const units={};
  for(const row of rows)(units[row.unit]??=[]).push(row.entry);
  return [course,units];
 }));
}
function examCourses(){
 const context={window:{}};
 vm.runInNewContext(fs.readFileSync(path.join(root,'required-latin-units.js'),'utf8'),context);
 return JSON.parse(JSON.stringify(context.window.ExaminaRequiredLatinUnits.courses));
}
const canonical=s=>String(s).normalize('NFC').replace(/[–−—-]/g,'–');
function assertExamCorrection(course,before,after){
 const active=Object.values(examCourses()[course]||{}).flat().map(canonical);
 assert(!active.includes(canonical(before))||canonical(before)===canonical(after),
  'Grafía antigua en exigible rectificado: '+course+' '+before);
}
module.exports={generalCourses,examCourses,assertExamCorrection};
