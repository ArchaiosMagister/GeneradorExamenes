import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');
const page=read('index.html');
const ctx=vm.createContext({
 raw:JSON.parse(read('data/fonetica/banco_examenes.json')),
 schedule:JSON.parse(read('data/fonetica/lat1-programacion.json')),
 currentCourse:()=> 'latin1', $:()=>null,
 localStorage:{getItem:k=>k.endsWith('rules_v1')?'["N20"]':null}
});
const part=(start,end)=>page.slice(page.indexOf(start), page.indexOf(end,page.indexOf(start)));
vm.runInContext(part('const phoneticRules=', 'const LATIN_LEX_STORAGE=')+
 part('function latin1PhoneticMaxUnit(', 'function syncLatin1PhoneticRuleControls(')+
 part('function examLexFilter(', 'function latin1TaughtPreverbs(')+`
 const latin1PhoneticCurriculum=parseLatin1PhoneticCurriculum(schedule);
 const bank=parseTeacherPhonetics(raw);
 function pool(levels, rules,unit=10){
  levelsByCourse.latin1=new Set(levels);selectedPhoneticRules.clear();
  for(const id of rules) selectedPhoneticRules.add(id);
  return bank.filter(x=>examLexFilter(x,'latin1','phonetics',['UD'+unit]));
 }
`,ctx);
const check=expr=>vm.runInContext(expr,ctx);
assert.equal(check('selectedPhoneticRules.has("N21")'),true);
assert.equal(check('phoneticRules.length'),21);
assert.equal(check('bank.length'),ctx.raw.items.length);
assert.equal(check('pool("FM",phoneticRules.map(r=>r.id)).length'),547);
assert.equal(check('pool("D",phoneticRules.map(r=>r.id)).length'),108);
assert.equal(check('pool("FM",["N01","N21"],1).some(x=>x.castellano==="milagro")'),false);
for(const [rule,word,other] of [['N20','ojo','milagro'],['N21','milagro','ojo']]){
 const results=check('pool("FM",["N01","'+rule+'"],2).map(x=>x.castellano)');
 assert.ok(results.includes(word)&&!results.includes(other));
}
assert.equal(check('pool("FMD",[]).length'),0);
assert.equal(check('pool([],phoneticRules.map(r=>r.id)).length'),0);
