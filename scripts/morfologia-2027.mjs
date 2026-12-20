// Adaptación del paquete anual. El perfil 2026/27 conserva las funciones originales.
export function applyMorphology(change){
 const before=(marker,body)=>change(marker,body+'\n'+marker);
 const enter=(header,body)=>change(header,header+'\n if(window.schoolProfile){'+body+'}\n');
 before('function latinExplicitVerbRows(chosen,includeSum=false){', String.raw`
function appendixLatinSeries(chosen){
 const limit=examFocusUnit(chosen),fourth=currentCourse()==='latin4';
 return schoolProfile.morph.la.flatMap(([i,f,entry,tense,voice,forms])=>{
  const unit=fourth?f:i;
  return unit&&unit<=limit?[{unit,entry,tense,voice,forms}]:[];
 });
}
function appendixLatinVerbs(chosen){
 return appendixLatinSeries(chosen).flatMap(({unit,entry,tense,voice,forms})=>
  forms.map((form,i)=>({form,entry,sourceEntry:entry,person:(i%3+1)+'.ª persona '+(i<3?'singular':'plural'),
   tense:tense+' de indicativo',voice,unit,category:'verbs',evidence:'Apéndice 2027/28'})));
}
function appendixLatinAnalysis(groups,chosen,permitted,allForms){
 const limit=examFocusUnit(chosen),fourth=currentCourse()==='latin4';
 const extra=[[],[],[],[]];
 if(permitted('nouns')&&limit>=(fourth?8:7)){
  for(const p of schoolProfile.morph.nom)p.forms.forEach((forms,n)=>forms.forEach((form,i)=>
   extra[0].push({entry:p.entry,form,category:'nouns',declension:p.kind,introduced:fourth?8:7,
    answer:M_CASES[i]+', '+(n?'plural':'singular')+'; '+p.entry})));
 }
 for(const [i,f,entry,kind,form,reading] of schoolProfile.morph.latin){
  const u=fourth?f:i,category=['participio','imperativo','infinitivo'].includes(kind.split(' ')[0])?'verbs':'adjectives';
  if(!u||limit<u||!permitted(category))continue;
  extra[category==='verbs'?2:1].push({category,entry,form,introduced:u,declension:kind==='adjetivo'?'3':undefined,answer:kind+', '+reading+'; '+entry});
 }
 for(const row of appendixLatinVerbs(chosen)){
  if(latinAmbiguousDeponentForm(row))continue;
  extra[2].push({...row,introduced:row.unit,answer:latinMorphologyVerbSolution(row)});
 }
 for(const [index,rows] of extra.entries()){
  const byLemma=new Map();
  for(const row of rows){
   const key=examKey(row.entry),id=normLex(row.form);
   if(!byLemma.has(key))byLemma.set(key,new Map());
   const set=byLemma.get(key);
   if(set.has(id))set.get(id).answer+=' / '+row.answer;
   else set.set(id,row);
  }
  for(const set of byLemma.values()){
   const options=[...set.values()],focus=options.filter(x=>x.introduced===limit);
   for(const row of allForms?options:sample(focus.length?focus:options,1)){
    if(!groups[index].some(x=>normLex(x.form)===normLex(row.form)&&examKey(x.entry)===examKey(row.entry)))groups[index].push(row);
   }
  }
 }
}
`);
 enter('function latinSpecialVerbFirstUnit(entry,course){',`
  const key=examKey(entry);
  if(key==='sum')return course==='latin4'?2:1;
  if(course==='latin4'){
   if(['fero','eo','volo'].includes(key))return 2;
   if(/irr\\./i.test(entry)||Object.hasOwn(LATIN1_IRREGULAR_FIRST_UNIT,key)||
    latinExplicitVerbEvidence[key]?.some(x=>x.voice.includes('deponente')))return Infinity;
   return 2;
  }
  if(['fero','eo','possum'].includes(key))return 4;
  if(['volo','nolo','malo','fio'].includes(key))return Infinity;
 `);
 // Latín 4.º tiene sus propios límites, incluso en la regeneración individual.
 enter('function latinMorphologyVerbPool(chosen){',`
  if(currentCourse()==='latin4')return appendixLatinVerbs(chosen);
 `);
 change('for(const item of latinExplicitVerbRows(chosen,true)){',
  'for(const item of latinExplicitVerbRows(chosen,true).concat(window.schoolProfile?appendixLatinVerbs(chosen):[])){');
 enter('function latinExamPronouns(chosen){',`
  const fourth=currentCourse()==='latin4',max=examFocusUnit(chosen);
  return schoolProfile.morph.pron.filter(x=>fourth?max>=8&&x.unit===3:x.unit<=max)
   .map(x=>fourth?{...x,unit:8}:x);
 `);
 change("if(currentCourse()==='latin1'&&permitted('pronouns'))","if((currentCourse()==='latin1'||window.schoolProfile)&&permitted('pronouns'))");
 change("if(currentCourse()==='latin1'&&documented&&x.latinMorphCategory==='adjectives'){\n   if(limit>=5",`if((currentCourse()==='latin1'||window.schoolProfile)&&documented&&x.latinMorphCategory==='adjectives'){
   if(limit>=(course==='latin4'?7:5)`);
 before(' return groups.map(group=>group.filter(item=>!latinAmbiguousDeponentForm(item))',` if(window.schoolProfile)appendixLatinAnalysis(groups,chosen,permitted,allForms);`);
 enter('function latinFormPriorities(chosen){',`
  const max=examFocusUnit(chosen);
  if(currentCourse()==='latin4')return [x=>x.introduced===max,
    x=>x.category==='nouns'&&latinSyntagmNounUnit(x.declension)===max];
  if([8,10].includes(max))return [x=>x.introduced===max];
 `);
 enter('function latinSyntagmNounUnit(kind){',`
  if(kind==='4'||kind==='5')return currentCourse()==='latin4'?8:7;
 `);
 before(' return [...chosenByLemma.values()];',`
 if(window.schoolProfile&&limit>=latinSyntagmNounUnit('4')){
  for(const p of schoolProfile.morph.nom)chosenByLemma.set(p.lemma,{x:{entry:p.entry,unit:'UD'+latinSyntagmNounUnit(p.kind)},p});
 }`);
 change('const allowed=latinSyntagmSemanticPairs[head];',`const allowed=(window.schoolProfile&&
  ({exercitus:'magnus romanus parvus',cornu:'magnus parvus longus',dies:'longus bonus',res:'magnus bonus novus'})[head])||latinSyntagmSemanticPairs[head];`);
 enter('function examQuestionAvailable(kind){',`
  if(currentCourse()==='latin4'&&kind==='verb'&&examFocusUnit(selectedUnits())<2)return false;
 `);
 enter('function latin4ConjugationPool(chosen){',`
  const fourth=currentCourse()==='latin4',max=examFocusUnit(chosen);
  if(fourth&&max<2)return [];
  const original=latinSharedBank.paradigms(currentCourse(),chosen,'verb').filter(item=>{
   if(!latinSpecialVerbEligible(item.x.entry,currentCourse(),max)||item.p.forms?.length!==6)return false;
   if(item.p.evidenceVoice&&item.p.evidenceVoice!=='activa')return false;
   return !fourth||latin4ConjugationAllowed(item)&&latin4ConjugationForms(item,latin4ConjugationTense(chosen))?.length===6;
  });
  const result=new Map(original.map(x=>[examKey(x.x.entry),x]));
  for(const row of appendixLatinSeries(chosen)){
   if(row.voice!=='activa'||row.tense!==(fourth?latin4ConjugationTense(chosen)[0].toLowerCase():'presente'))continue;
   const key=examKey(row.entry);
   if(!result.has(key))result.set(key,{x:{entry:row.entry,unit:'UD'+row.unit},p:{forms:row.forms,sourceEntry:row.entry,appendixTense:row.tense}});
  }
  if(!fourth){
   // Mantener una sola ficha por lema para recuperar los borradores por enunciado.
   const byHead=new Map();
   for(const row of appendixLatinSeries(chosen)){
    const key=examKey(row.entry);
    if(!byHead.has(key))byHead.set(key,[]);
    byHead.get(key).push(row);
   }
   for(const [key,rows] of byHead){
    const focus=rows.filter(x=>x.unit===max);
    const options=focus.length?focus:rows;
    const index=['amo','habeo','duco','audio','capio','sum'].indexOf(key);
    const row=options[(Math.max(0,index)+(focus.length?0:max))%options.length];
    result.set(key,{x:{entry:row.entry,unit:'UD'+row.unit},p:{forms:row.forms,sourceEntry:row.entry,
     appendixTense:row.tense,appendixVoice:row.voice}});
   }
  }
  return [...result.values()];
 `);
 enter('function latin4ConjugationForms(item,[tense]){',`
  if(item.p.appendixTense===tense.toLowerCase())return item.p.forms;
 `);
 change("add('verb',course==='latin4'?t('Conjuga",`add('verb',window.schoolProfile&&course==='latin1'?
   t('Conjuga en indicativo según se indica en cada columna.','Conjuga en indicatiu segons s’indica en cada columna.'):
   course==='latin4'?t('Conjuga`);
 enter('function latinConjugationCaption(item,chosen,tense){',`
  if(currentCourse()==='latin1'){
   const va=$('lang').value==='va',t=item.p.appendixTense||'presente',v=item.p.appendixVoice||'activa';
   const label=va?({presente:'present',imperfecto:'imperfet',perfecto:'perfet',pluscuamperfecto:'plusquamperfet',futuro:'futur'})[t]:t;
   const voice=va&&v==='deponente'?'deponent':v;
   const gender=v==='pasiva'&&['perfecto','pluscuamperfecto'].includes(t)?', m.':'';
   const entry=latinVerbExamEnunciation(item.x.entry,chosen,item.p);
   return entry+' ('+label+', '+voice+gender+')';
  }
 `);
 change("if(kind==='verb'&&currentCourse()==='latin4')citations.push", "if(kind==='verb'&&(window.schoolProfile||currentCourse()==='latin4'))citations.push");
 // El ID de cada paradigma se mantiene al cambiar de modalidad y al regenerar.
 before('function greekCorpus(){',`if(window.schoolProfile){
  greekNounUnits.πολις=9;
  for(const row of greekExamReviewedNominalRows)if(row[0]==='φυσισ')row[2]=9;
  for(const [index,[unit,lemma,tense,voice,forms]] of schoolProfile.morph.gr.entries()){
   greekExplicitVerbEvidence['app27-'+index]={unit,lemma,tense,voice,forms,appendix:true};
  }
 }`);
 change('const entry=greekSharedBank.lookup(record.lemma)?.entry;',`const entry=record.appendix?record.lemma:greekSharedBank.lookup(record.lemma)?.entry;`);
 before(' greekEtymology.forEach(([word,min,us,answer],i)=>',`
 if(window.schoolProfile){
  const bySurface=new Map();
  for(const [index,[unit,lemma,kind,prompt,reading]] of schoolProfile.morph.greek.entries()){
   const key=lemma+'|'+prompt.normalize('NFC');
   if(bySurface.has(key)){bySurface.get(key).answer+=' / '+reading;continue}
   add('forms','app27-form-'+index,unit,[unit],prompt,kind+' '+reading,[lemma]);
   const item=items[items.length-1];
   item.category=kind==='adjetivo'?'adjectives':kind==='sustantivo'?'nouns':'verbs';
   bySurface.set(key,item);
  }
  const rows=[['nominativo','γένος','γένη'],['vocativo','γένος','γένη'],
   ['acusativo','γένος','γένη'],['genitivo','γένους','γενῶν'],['dativo','γένει','γένεσι(ν)']];
  greekCorpusNounGenders.γενος='n';
  add('declension','n-γενος',9,[9],'Declina γένος, –ους (τό)',rows.map(x=>x.join(' ')).join('; '),
   ['γένος, –ους (τό)'],{headers:['Caso','Singular','Plural'],rows});
 }
`);
 change('const greekSemanticSyntagms={',`const greekSemanticSyntagms={
 ...(window.schoolProfile?{γενοσ:['αγαθοσ','μεγασ','κακοσ','ενδοξοσ']}:{}),`);
 before(' const types=count===1?[first]',` if(window.schoolProfile&&greekLimit()>=9&&count>0){
  const advanced=pool.filter(x=>greekExamAdjectiveEndingType(x)==='third-or-degree');
  if(advanced.length&&(count>=3||greekLimit()===9&&!prior))pick(advanced);
 }`);
 enter('function greekExamAdjectiveEndingType(item){',`
  if(item?.id?.startsWith('app27-form-')&&item.category==='adjectives')return 'third-or-degree';
 `);
}
