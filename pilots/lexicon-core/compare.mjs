// Read-only shadow adapter. No exam or teacher bank writes.
const engines={la:'Collatinus',grc:'Eulexis'};
export function spellingKey(value,language){
 if(typeof value!=='string')return '';
 let s=value.trim().normalize('NFD').toLowerCase().replace(/[\u0304\u0306]/gu,'');
 if(language==='la')s=s.replaceAll('æ','ae').replaceAll('œ','oe').replaceAll('v','u').replaceAll('j','i');
 else if(language==='grc')s=s.replace(/\u0300/gu,'\u0301').replaceAll('ϐ','β').replaceAll('ϲ','σ').replaceAll('ς','σ');
 else throw Error('Unsupported language');
 return s.normalize('NFC');
}
export function compareResults(language,legacy,modern){
 const left=Array.isArray(legacy)?legacy:[],right=Array.isArray(modern?.candidates)?modern.candidates:[];
 const pairs=[];
 for(const a of left)for(const b of right){
  if(!a.lemme||!b.lemma||b.lemmaStatus==='decomposed'||a.preverbes?.length)continue;
  if(spellingKey(a.lemme,language)===spellingKey(b.lemma,language))
   pairs.push({legacyId:a.lid??null,coreId:b.id,legacyLemma:a.lemme,coreLemma:b.lemma,kind:'spelling-only'});
 }
 const status=!modern||!Array.isArray(modern.candidates)||modern.status==='unavailable'||!Array.isArray(legacy)?'unavailable':
  !left.length&&!right.length?'neither':
  !left.length?'core-only':!right.length?'legacy-only':pairs.length?'shared-spelling':'different';
 return {status,pairs,counts:{legacyCandidates:left.length,coreCandidates:right.length,legacyReadings:left.reduce((n,r)=>n+(r.formes?.length??0),0),coreReadings:right.reduce((n,r)=>n+(r.readings?.length??0),0)},legacy:left,core:modern??null,selected:null,certified:false};
}
export function createShadow({legacy,core}){
 if(typeof legacy!=='function'||typeof core?.analyze!=='function')throw TypeError('Both readers required');
 return async(word,language)=>{
  if(!Object.hasOwn(engines,language))throw TypeError('Invalid language');
  const results=await Promise.allSettled([Promise.resolve().then(()=>legacy(engines[language],word)),Promise.resolve().then(()=>core.analyze(word,{language,resolveDictionary:false}))]);
  const [a,b]=results;
  return {...compareResults(language,a.status==='fulfilled'?a.value:null,b.status==='fulfilled'?b.value:null),
    errors:results.map(x=>x.status==='rejected'?String(x.reason?.message??x.reason):null)};
 };
}
