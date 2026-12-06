'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const latin4=require('../data/latin4-sentences.json');
const latin1=require('../data/latin1-sentences.json');
const greek1=require('../data/greek1-sentences.json');
const bank=[...latin4,...latin1,...greek1];
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
const code=html.slice(html.indexOf('const sentenceBankPath='),html.indexOf('function sentenceSelection(){'));
const {eligibleSentenceRows,selectApprovedSentences,sentenceCurricularTopics,sentenceFeatures}=vm.runInNewContext(
 code+'\n({eligibleSentenceRows,selectApprovedSentences,sentenceCurricularTopics,sentenceFeatures})');
// La cobertura curricular compara conceptos completos: el imperfecto no
// acredita el perfectum y la yuxtaposición no acredita una aposición.
const topicCases=[
 [4,1,['Perfecto activo','Pluscuamperfecto activo','Perfecto y pluscuamperfecto activos'],
  ['Imperfecto activo','Imperfecto pasivo','Imperfecto de sum']],
 [4,2,['Aposición','Proximus con dativo','Idoneus con dativo'],
  ['Yuxtaposición','Coordinación; Yuxtaposición']],
 [7,2,['Presente deponente','Imperfecto deponente','Futuro deponente'],
  ['Perfecto semideponente','Pluscuamperfecto semideponente']],
 [9,1,['Perfecto pasivo','Pluscuamperfecto pasivo','Acusativo con infinitivo: perfecto pasivo'],
  ['Imperfecto pasivo','Presente pasivo','Perfecto activo']],
 [9,2,['Perfecto deponente','Pluscuamperfecto deponente','Perfecto semideponente','Acusativo con infinitivo: perfecto deponente'],
  ['Imperfecto deponente','Presente deponente','Perfecto pasivo']]
];
for(const [unit,index,positive,negative] of topicCases){
 const topic=sentenceCurricularTopics.latin1[unit][index];
 const matches=tag=>topic.test([...sentenceFeatures({text:'',tags:[tag]}).features].join('; '));
 for(const tag of positive)assert(matches(tag),'UD'+unit+': no se reconoce '+tag);
 for(const tag of negative)assert(!matches(tag),'UD'+unit+': falsa cobertura con '+tag);
}
assert.equal(bank.length,1300);
assert.equal(new Set(bank.map(row=>row.id)).size,1300);
for(const [course,corpus,lastUnit] of [['latin4',latin4,8],['latin1',latin1,10],['greek1',greek1,14]]){
 const perUnit=course==='latin1'?75:25;
 assert.equal(corpus.length,perUnit*lastUnit);
 assert.equal(new Set(corpus.map(row=>row.text)).size,corpus.length);
 for(let unit=1;unit<=lastUnit;unit++){
  const rows=corpus.filter(row=>row.unit===unit);
  assert.equal(rows.length,perUnit,course+'/UD'+unit+': número de oraciones');
  rows.forEach((row,index)=>{
   assert.equal(row.id,course+'-'+unit+'.'+String(index+1).padStart(2,'0'));
   assert.equal(row.course,course);
   assert.equal(row.approved,true);
   assert(row.tags.length&&row.tags.every(tag=>typeof tag==='string'&&tag.trim())&&['B','M','A'].includes(row.difficulty));
  });
  assert.equal(eligibleSentenceRows(bank,course,[unit],'balanced').length,perUnit*unit);
  for(const difficulty of ['B','M','A']){
   const eligible=eligibleSentenceRows(bank,course,[unit],difficulty);
   assert(eligible.every(row=>row.course===course&&row.unit<=unit&&row.difficulty===difficulty));
   if(course!=='latin4')assert.equal(rows.filter(row=>row.difficulty===difficulty).length,(course==='latin1'?{B:20,M:35,A:20}:{B:7,M:12,A:6})[difficulty]);
  }
  const picked=selectApprovedSentences({bank,course,units:[unit],difficulty:'balanced',
   lines:['','','','',''],indices:[0,1,2,3,4],random:()=>0});
  assert.equal(new Set(picked.lines).size,5,course+'/UD'+unit+': oraciones repetidas');
  assert(!picked.shortage.length&&!picked.missing.length,course+'/UD'+unit+': generación incompleta');
  assert(picked.lines.every(text=>corpus.some(row=>row.text===text&&row.unit<=unit)),course+': se anticipó una unidad o se mezclaron cursos');
 }
 assert.equal(eligibleSentenceRows(corpus,course==='latin1'?'latin4':'latin1',[lastUnit],'balanced').length,0);
}
assert.equal(eligibleSentenceRows(bank,'greek1',[10],'balanced').length,250);
assert(!eligibleSentenceRows(bank,'latin1',[0],'balanced').length);
assert(eligibleSentenceRows(bank,'latin4',[2],'balanced').some(row=>row.id==='latin4-2.20'));
// Las grafías docentes se conservan desde el corpus hasta la selección.
const latin=[...latin4,...latin1];
assert(latin.some(row=>row.text.includes('Æmilia')));
assert(latin.some(row=>/\bprœl/i.test(row.text)));
assert(latin.some(row=>row.text.includes('amœnus')));
assert(latin.some(row=>/\bpoet(?:a|æ)\b/i.test(row.text)));
assert(!latin.some(row=>/ae|\b(?:proel|amoen)|pœt/i.test(row.text)));
for(const row of latin.filter(row=>/[æœ]/i.test(row.text))){
 const generated=selectApprovedSentences({bank:[row],course:row.course,units:[row.unit],difficulty:'balanced',
  lines:[''],indices:[0],random:()=>0});
 assert.equal(generated.lines[0],row.text);
 const legacy=row.text.replace(/[æÆ]/g,m=>m==='Æ'?'Ae':'ae').replace(/[œŒ]/g,m=>m==='Œ'?'Oe':'oe');
 const retained=selectApprovedSentences({bank:[row],course:row.course,units:[row.unit],difficulty:'balanced',
  lines:[legacy,''],indices:[1],random:()=>0});
 assert.equal(retained.lines[0],legacy,'No reescribir borradores docentes');
 assert.equal(retained.lines[1],'','No duplicar una frase por diferencia de ligadura');
 assert.equal(retained.missing.length,0,'Reconocer grafías de borradores anteriores');
}
// Una aprobación de otro curso no activa una entrada pendiente de revisión.
assert(!eligibleSentenceRows([{...latin1[0],approved:false}], 'latin1',[1],'balanced').length);
const run=options=>selectApprovedSentences({bank,course:'latin4',units:[4,6],difficulty:'balanced',
 lines:['','','','',''],indices:[0,1,2,3,4],random:()=>0,...options});
const picked=run({});
assert.equal(new Set(picked.lines).size,5);
assert(!picked.missing.length);
assert.equal(new Set(picked.lines.map(text=>bank.find(row=>row.text===text).difficulty)).size,3);
const pinned=[...picked.lines];pinned[1]='Oración editada por el profesor.';
const edited=run({lines:pinned,indices:[0]});
assert.equal(edited.lines.slice(1).join('|'),pinned.slice(1).join('|'));
assert.equal(edited.lines[0]===pinned[0],edited.shortage.includes(0));
const replacement=run({lines:[latin4[0].text,'Edición conservada.'],units:[1],indices:[0]});
assert.notEqual(replacement.lines[0],latin4[0].text);
assert.equal(replacement.lines[1],'Edición conservada.');
const scarce=run({bank:[latin4[0]],lines:[latin4[0].text,''],indices:[1],units:[1]});
assert.equal(scarce.lines[1],'');
assert.equal(scarce.shortage[0],1);
// Una misma frase puede pertenecer a cursos distintos. El registro del otro
// curso no debe falsear la cobertura de la unidad al conservar una fila.
const shared='Puella rosam portat.';
const collisionBank=[
 {id:'latin1-test-1',course:'latin1',unit:1,difficulty:'B',text:shared,tags:['CD'],approved:true},
 {id:'latin1-test-2',course:'latin1',unit:1,difficulty:'M',text:'Nauta aquam portat.',tags:['CD'],approved:true},
 {id:'latin4-test-1',course:'latin4',unit:8,difficulty:'A',text:shared,tags:['CD'],approved:true}
];
const collision=selectApprovedSentences({bank:collisionBank,course:'latin1',units:[1],difficulty:'balanced',
 lines:[shared],indices:[],random:()=>0});
assert.equal(collision.missing.length,0,'El registro de otro curso ocultó la cobertura conservada');
const isolated=selectApprovedSentences({bank:collisionBank,course:'latin1',units:[1],difficulty:'balanced',
 lines:[shared,''],indices:[1],random:()=>0});
assert.equal(isolated.lines[0],shared);
assert.equal(isolated.lines[1],'Nauta aquam portat.');
const offline=fs.readFileSync(require.resolve('../offline.html'),'utf8');
for(const [course,corpus] of [['latin4',latin4],['latin1',latin1],['greek1',greek1]]){
 assert(offline.includes('"data/'+course+'-sentences.json":['));
 assert(offline.includes(corpus.at(-1).text));
 assert(offline.includes(JSON.stringify(corpus)),'Corpus autónomo distinto del publicado: '+course);
}
console.log('Bancos aprobados de Griego I, Latín I y Latín 4.º: integridad, elegibilidad, variedad, sustitución aislada y distribución autónoma.');
