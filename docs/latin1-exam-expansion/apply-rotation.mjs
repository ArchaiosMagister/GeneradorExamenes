// Candidato de parche, no activo. Ejecutar solo en una rama de trabajo.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
export const changes=[
  [
    "const sentenceSelectionSettings=new Map();",
    "const sentenceSelectionSettings=new Map();\n// Rotación de Latín I: independiente del modelo, del repaso y del borrador.\nconst latin1ExamRotationKey='examina_latin1_exam_sentence_rotation_v1';\nlet latin1ExamRotation=[];\ntry{\n const stored=JSON.parse(localStorage.getItem(latin1ExamRotationKey)||'[]');\n if(Array.isArray(stored))latin1ExamRotation=[...new Set(stored.filter(id=>typeof id==='string'&&/^latin1-\\d+\\.\\d+$/.test(id)))];\n}catch{}"
  ],
  [
    "function selectApprovedSentences({bank,course,units,difficulty,lines,indices,random=Math.random,scope='exam'}){",
    "function selectApprovedSentences({bank,course,units,difficulty,lines,indices,random=Math.random,scope='exam',history=null}){"
  ],
  [
    " const eligible=eligibleSentenceRows(bank,course,units,difficulty);\n const original=indices.map(index=>result[index]);",
    " const eligible=eligibleSentenceRows(bank,course,units,difficulty);\n // Sin reemplazo en el conjunto compatible; tras agotarlo, la más antigua.\n const rotating=course==='latin1'&&scope==='exam'&&Array.isArray(history);\n const validIds=new Set([...recall.values()].map(row=>row.id));\n const rotationAge=new Map(rotating?[...new Set(history.filter(id=>validIds.has(id)))].map((id,i)=>[id,i]):[]);\n let nextAge=rotationAge.size;\n if(rotating)for(const text of lines){\n  const row=recall.get(sentenceKey(text||''));\n  if(row&&!rotationAge.has(row.id))rotationAge.set(row.id,nextAge++);\n }\n const rotationHistory=()=>[...rotationAge.entries()].sort((a,b)=>a[1]-b[1]).map(([id])=>id);\n const original=indices.map(index=>result[index]);"
  ],
  [
    "  let chosen,best=-Infinity,bestPriority=-1;",
    "  let chosen,best=-Infinity,bestPriority=-1,bestAge=Infinity;\n  const remaining=indices.length-indices.indexOf(index);\n  const outstandingTopics=topics.length-coveredTopics.size;\n  const outstandingDifficulties=Object.values(difficulties).filter(count=>count===0).length;"
  ],
  [
    "   const priority=scope==='review'&&focus.has(row.unit)?(unitsCovered.has(row.unit)?1:2):0;\n   if(priority>bestPriority||(priority===bestPriority&&score>best)){\n    bestPriority=priority;best=score;chosen=candidate;\n   }",
    "   // Al acercarse el último hueco se protege la cobertura imprescindible.\n   // La rotación no debe sacrificar gramática ni la mezcla de dificultades.\n   const priority=rotating?(\n    (focus.has(row.unit)&&!unitsCovered.has(row.unit)?8:0)+\n    (outstandingTopics>=remaining&&novel(candidate.topics,coveredTopics)>0?4:0)+\n    (difficulty==='balanced'&&outstandingDifficulties>=remaining&&!difficulties[row.difficulty]?2:0)\n   ):\n    scope==='review'&&focus.has(row.unit)?(unitsCovered.has(row.unit)?1:2):0;\n   // -1: inédita. Entre las ya utilizadas, prima la más antigua.\n   const age=rotating?(rotationAge.get(row.id)??-1):0;\n   if(priority>bestPriority||(priority===bestPriority&&(age<bestAge||(age===bestAge&&score>best)))){\n    bestPriority=priority;bestAge=age;best=score;chosen=candidate;\n   }"
  ],
  [
    "   result[index]=chosen.row.text;\n  }else shortage.push(index);",
    "   result[index]=chosen.row.text;\n   if(rotating)rotationAge.set(chosen.row.id,nextAge++);\n  }else shortage.push(index);"
  ],
  [
    "  unbalanced:difficulty==='balanced'&&result.filter(Boolean).length>=3&&Object.values(difficulties).some(count=>count===0)};",
    "  unbalanced:difficulty==='balanced'&&result.filter(Boolean).length>=3&&Object.values(difficulties).some(count=>count===0),\n  ...(rotating?{history:rotationHistory()}:{})};"
  ],
  [
    "  units:sentenceExamUnits(),difficulty:state.difficulty,lines,indices:targets});\n if(targets.some(index=>lines[index]!==result.lines[index]))window.ExaminaSavePreviousExam?.();",
    "  units:sentenceExamUnits(),difficulty:state.difficulty,lines,indices:targets,\n  history:currentCourse()==='latin1'&&sentenceDocumentType()==='exam'?latin1ExamRotation:null});\n if(Array.isArray(result.history)){\n  latin1ExamRotation=result.history;\n  try{localStorage.setItem(latin1ExamRotationKey,JSON.stringify(latin1ExamRotation))}catch{}\n }\n if(targets.some(index=>lines[index]!==result.lines[index]))window.ExaminaSavePreviousExam?.();"
  ]
];
export const regression="\n// Rotación de Latín I: sin repetición entre alternativas igualmente compatibles.\nconst synthetic=Array.from({length:6},(_,i)=>({id:'latin1-test-'+i,course:'latin1',\n unit:1,difficulty:'B',text:'Oración '+i,tags:['Presente activo','Infinitivo','Genitivo'],approved:true}));\nlet syntheticHistory=[],syntheticLines=['',''];\nconst syntheticSeen=new Set();\nfor(let pass=0;pass<3;pass++){\n const next=selectApprovedSentences({bank:synthetic,course:'latin1',units:[1],difficulty:'B',\n  lines:syntheticLines,indices:[0,1],random:()=>0,history:syntheticHistory});\n assert(!next.shortage.length&&!next.missing.length&&!next.missingTopics.length);\n for(const line of next.lines){assert(!syntheticSeen.has(line),'Repetición antes de agotar alternativas compatibles');syntheticSeen.add(line)}\n syntheticHistory=next.history;syntheticLines=next.lines;\n}\nassert.equal(syntheticSeen.size,6);\nassert.equal(syntheticHistory.length,6);\n// Corpus real: la prioridad de cobertura puede exigir reutilizar una oración\n// antes de agotar todo el corpus. No se sacrifica gramática por aleatoriedad.\nlet rotation=[],rotatingLines=Array(5).fill('');\nconst firstCycle=new Set(),ud1Count=latin1.filter(row=>row.unit===1).length;\nfor(let pass=0;pass<Math.ceil(ud1Count/5)*2;pass++){\n const next=selectApprovedSentences({bank,course:'latin1',units:[1],difficulty:'balanced',\n  lines:rotatingLines,indices:[0,1,2,3,4],random:()=>0,history:rotation});\n assert(!next.shortage.length&&!next.missing.length&&!next.missingTopics.length&&!next.unbalanced);\n assert.equal(new Set(next.lines).size,5);\n next.lines.forEach(line=>firstCycle.add(line));rotation=next.history;rotatingLines=next.lines;\n}\nassert(firstCycle.size>=Math.floor(ud1Count*.8),'Rotación insuficiente de UD1');\nassert.equal(rotation.length,firstCycle.size);\n// Cambiar de unidad no borra el historial ni anticipa contenidos.\nconst nextUnit=selectApprovedSentences({bank,course:'latin1',units:[2],difficulty:'balanced',\n lines:rotatingLines,indices:[0,1,2,3,4],random:()=>0,history:rotation});\nassert(nextUnit.lines.some(line=>latin1.some(row=>row.unit===2&&row.text===line)));\nassert(nextUnit.lines.every(line=>latin1.some(row=>row.unit<=2&&row.text===line)));\nassert(rotation.every(id=>nextUnit.history.includes(id)));\nassert.equal(selectApprovedSentences({bank,course:'latin4',units:[1],difficulty:'balanced',\n lines:[''],indices:[0],random:()=>0,history:rotation}).history,undefined);\nassert.equal(selectApprovedSentences({bank,course:'latin1',scope:'review',units:[1],difficulty:'balanced',\n lines:[''],indices:[0],random:()=>0,history:rotation}).history,undefined);\n// Reproduce las cinco mismas oraciones en UD8, sin ligaduras.\nlet ud8History=[],ud8Lines=Array(5).fill(''),ud8Distinct=new Set(),ud8Ligature=false;\nfor(let pass=0;pass<30;pass++){\n const next=selectApprovedSentences({bank,course:'latin1',units:[8],difficulty:'balanced',\n  lines:ud8Lines,indices:[0,1,2,3,4],random:()=>0,history:ud8History});\n assert(!next.shortage.length&&!next.missing.length&&!next.missingTopics.length&&!next.unbalanced);\n next.lines.forEach(line=>{ud8Distinct.add(line);if(/[æœ]/i.test(line))ud8Ligature=true});\n ud8History=next.history;ud8Lines=next.lines;\n}\nassert(ud8Distinct.size>=65,'La UD8 sigue repitiendo el mismo examen');\nassert(ud8Ligature,'La rotación de UD8 debe llegar a oraciones con ligaduras');\nconst kept=ud8Lines.slice();kept[2]='Edición docente conservada.';\nconst isolatedRotation=selectApprovedSentences({bank,course:'latin1',units:[8],difficulty:'balanced',\n lines:kept,indices:[0],random:()=>0,history:ud8History});\nassert.equal(isolatedRotation.lines.slice(1).join('|'),kept.slice(1).join('|'),'Cambió una fila no solicitada');\n";
export function patch(s){for(const [a,b] of changes){if(s.split(a).length!==2)throw Error('Marcador ausente o repetido: '+a.slice(0,120));s=s.replace(a,()=>b)}return s}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const target='index.html',test='scripts/test-approved-sentences.cjs';
 const html=patch(fs.readFileSync(target,'utf8'));
 const tests=fs.readFileSync(test,'utf8')+'\n'+regression;
 fs.writeFileSync(target,html);fs.writeFileSync(test,tests);
}
// Reconstruir con node scripts/build-offline.mjs y pasar CI antes de publicar.
