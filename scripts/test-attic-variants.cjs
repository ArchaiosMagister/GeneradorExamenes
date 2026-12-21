'use strict';
// Comprobar la lista de variantes sin abrir el motor durante la generación
// de cada glosario. Las dos grafías deben pertenecer al mismo lema y la
// lectura en -ττ- debe constar como ática en el índice local de Eulexis.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {gunzipSync}=require('node:zlib');
const {betaToUni}=require('../lexicon-core/vendor/eulexis/greek.js');
const packed=JSON.parse(gunzipSync(fs.readFileSync('lexicon-c27.bin')));
const {files}=JSON.parse(packed['lexicon-f04/engine/private/eulexis-local.json']);
const morph=JSON.parse(files.find(file=>file.path==='data/morph.json').text);
const lemmas=new Map(),forms=new Map();
for(const {path,text} of files){
 if(!/^data\/[fl]\//.test(path))continue;
 for(const line of text.split('\n')){
  if(!line.includes('ss')&&!line.includes('tt'))continue;
  const [key,value]=line.split('\t');
  if(path.startsWith('data/l/'))lemmas.set(key,value);
  else if(/ss|tt/.test(key))forms.set(key,value.split(';').map(pair=>pair.split('.')));
 }
}
const variants=new Set();
for(const [form,readings] of forms){
 if(!form.includes('ss'))continue;
 for(const [id,tag] of forms.get(form.replace('ss','tt'))||[]){
  const lemma=lemmas.get(id);
  if(!lemma?.includes('ss')||!readings.some(([original])=>original===id))continue;
  if(/\battic\b/.test(morph[parseInt(tag,36)]))variants.add(betaToUni(lemma));
 }
}
const list=[...variants].sort();
if(process.argv.includes('--list'))console.log(list.join(' '));
else{
 const source=fs.readFileSync('vocabulary-generator.js','utf8');
 const block=source.match(/const greekAtticVariants=new Set\(`([^`]+)`/u);
 assert.deepEqual(block[1].trim().split(/\s+/u),list);
 console.log(list.length+' lemas con alternancia ática comprobada.');
}
