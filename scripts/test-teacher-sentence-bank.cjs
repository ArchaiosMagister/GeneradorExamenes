'use strict';
const assert=require('node:assert/strict');
const {create,grammarUnits,normalize}=require('../sentence-bank.js');
const {runInNewContext}=require('node:vm');
const fs=require('node:fs');
const memory=()=>{
 const values=new Map();
 return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
};
const defaults={course:'latin1',scope:'exam',unit:1,difficulty:'B',tags:['Nominativo']};
const original={...defaults,id:'latin1-1.01',text:'Æmilia rosam amat.',approved:true};
const other={...defaults,id:'review-latin1-1.01',scope:'review',text:'Agricola terram arat.',approved:true};
let corpus=[original,other];
const first=memory(),store=create(first,()=>corpus);
assert.deepEqual(grammarUnits('latin1',['UD3','UD9–10','UD11–12']),[3,9,10]);
assert.deepEqual(grammarUnits('latin1',['UD11–12']),[]);
assert.deepEqual(grammarUnits('greek1',['UD0','UD14']),[14]);
assert.equal(normalize('  ἄνθρωπος. '),normalize('Ἄνθρωποσ'));
assert.equal(normalize('Æmilia'),normalize('Aemilia'));
assert.throws(()=>store.addOrEdit({...defaults,text:'Aemilia rosam amat!'}),/duplicate/);
assert(store.addOrEdit({...defaults,scope:'review',text:original.text}).cross);
const created=store.addOrEdit({...defaults,text:'Poeta de prœlio scribit.'}).row;
assert(!created.archived);
const batch=store.addText('Poeta de proelio scribit.\nPuella in prātō ambulat.\n',defaults);
assert.deepEqual(batch,{added:1,duplicates:1,cross:0});
assert.throws(()=>store.addText('Test.\n???',defaults),/entry/);
assert(!store.rows().some(row=>row.text==='Test.'));
store.archive(original.id,true);
store.addOrEdit({...other,text:'Agricola in agro laborat.'});
store.remember('latin1','review',[other.id]);
store.remember('latin1','exam',[created.id]);
assert.deepEqual(store.recent('latin1','review'),[other.id]);
assert.deepEqual(store.recent('latin1','exam'),[created.id]);
const backup=JSON.parse(JSON.stringify(store.backup()));
assert.equal(backup.originals.length,2);
corpus=[{...original,text:'Æmilia rosas amat.'},{...other,text:'Agricola arat.'}];
const updated=create(first,()=>corpus);
assert.equal(updated.rows().find(row=>row.id===original.id).archived,true);
assert.equal(updated.rows().find(row=>row.id===other.id).text,'Agricola in agro laborat.');
assert.equal(updated.rows().find(row=>row.id===created.id).text,created.text);
const imported=create(memory(),()=>corpus);
assert(imported.install(backup)>=0);
assert.deepEqual(imported.rows().map(row=>[row.id,row.text,row.archived]),updated.rows().map(row=>[row.id,row.text,row.archived]));
const recovery=create(memory(),()=>[]);
recovery.install(backup);
assert.equal(recovery.rows().length,5);
updated.restoreOriginal(original.id);
assert.equal(updated.rows().find(row=>row.id===original.id).text,'Æmilia rosas amat.');
assert.throws(()=>updated.remove(original.id),/missing/);
updated.archive(original.id,true);
updated.remove(original.id);
assert(!updated.rows().some(row=>row.id===original.id));
assert(updated.backup().removed.includes(original.id));
updated.addOrEdit({...updated.rows().find(row=>row.id===created.id),scope:'review'});
assert.equal(updated.rows().find(row=>row.id===created.id).scope,'review');
assert.throws(()=>updated.install({...backup,version:99}),/format/);

const classifierSource=fs.readFileSync(require.resolve('../vocabulary-generator.js'),'utf8');
const classify=runInNewContext(classifierSource.slice(classifierSource.indexOf('const vocabularyTypeLabels='),
 classifierSource.indexOf('function formatVocabularyEntry'))+'\nclassifyVocabularyEntry');
for(const [entry,course,category] of [
 ['apud (prep.)','lat1','prepositions'],['cum (prep. + abl.)','lat1','prepositions'],
 ['cum (conj.)','lat1','conjunctions'],['autem (conj.)','lat1','conjunctions'],
 ['semper (adv.)','lat1','adverbs'],['heu (interj.)','lat1','interjections'],
 ['duo (num.)','lat1','numerals'],['ὁ, ἡ, τό','gr1','articles'],
 ['γε (part.)','gr1','particles'],['ποιητής, –οῦ','gr1','nouns'],
 ['bonus, -a, -um','lat1','adjectives'],['ipse (pron.)','lat1','pronouns'],
 ['amo, amavi, amatum (1ª)','lat1','verbs'],['?','lat1','other']
])assert.equal(classify(entry,course),category,entry);
console.log('Banco docente: personalización, baja, restauración, traslado, duplicados, copia y actualizaciones. Categorías gramaticales independientes.');
