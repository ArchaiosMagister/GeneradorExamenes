'use strict';
// Herramienta editorial para preparar candidatas, no forma parte de la PWA.
function buildLatin1Draft({unit,groups,requiredVocabulary,generalVocabulary,existing,sourceBlobs,glosses={},grammarSupport=[]}){
 const norm=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/æ/g,'ae').replace(/œ/g,'oe');
 const words=s=>norm(s).match(/[a-z]+/g)||[];
 const lemma=s=>norm(s.split(',')[0].replace(/\s+\(.*/,'').trim());
 const grammar=new Set('non neque nec sed atque ac et nam autem enim itaque igitur cur diu nunc olim iam semper ante post ad ab a e ex in sub per cum sine prope inter contra de intra extra trans pro apud super propter circum ob aut tamen ubi inde ibi tum'.split(' '));
 const supported=new Set(['possum',...grammarSupport]);
 const required=new Map(),general=new Map();
 for(const [u,arr] of Object.entries(requiredVocabulary))for(const e of arr)if(!required.has(lemma(e)))required.set(lemma(e),u);
 for(const v of generalVocabulary.filter(x=>!x.course||x.course==='latin1'))if(!general.has(lemma(v.entry)))general.set(lemma(v.entry),v);
 const endUnit=u=>Number(String(u||'').match(/\d+\s*$/)?.[0]||Infinity);
 const edit=(a,b)=>{if(Math.abs(a.length-b.length)>2)return 3;let d=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let p=d[0];d[0]=i;for(let j=1;j<=b.length;j++){let v=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,p+(a[i-1]===b[j-1]?0:1));p=v}}return d[b.length]};
 const clauses=s=>s.split(/[;,.!?]/).map(words).filter(x=>x.length>=3).map(x=>x.join(' '));
 const record=x=>({id:x.id,text:x.text,words:words(x.text),sorted:words(x.text).slice().sort().join(' '),clauses:clauses(x.text)});
 const seen=existing.map(record),rows=[],rejected=[],unresolved=[];
 const quotas={B:13,M:23,A:14};
 for(const [difficulty,quota] of Object.entries(quotas)){
  let count=0;
  for(const item of groups[difficulty]||[]){
   if(count>=quota)break;
   const [text,tags,lemmas]=item.split('|').map(s=>s.trim());
   const tokens=words(text),ls=lemmas.split(/\s+/);
   if(tokens.length!==ls.length){rejected.push({difficulty,text,reason:'token-count',tokens:tokens.length,lemmas:ls.length});continue}
   const candidate=record({id:'',text});
   let collision=null;
   for(const old of seen){
    const dist=edit(candidate.words,old.words);
    if(candidate.sorted===old.sorted||dist<=1||(Math.min(candidate.words.length,old.words.length)>=5&&dist<=2)||candidate.clauses.some(c=>old.clauses.includes(c))){
     collision={id:old.id,text:old.text,dist};break;
    }
   }
   if(collision){rejected.push({difficulty,text,reason:'near-collision',collision});continue}
   const lexicalReview=tokens.map((form,i)=>{
    const l=ls[i],req=required.get(l),g=general.get(l);
    const status=req&&endUnit(req)<=unit?'required':grammar.has(l)?'grammatical':supported.has(l)?'grammar-support':'support-gloss';
    return {form,lemma:l,requiredFrom:req||null,generalFrom:g?.unit||null,status,...(status==='support-gloss'?{glossEs:glosses[l]||g?.meaning||null}:{})};
   });
   const id='latin1-'+unit+'.'+String(26+rows.length).padStart(2,'0');
   const missing=lexicalReview.filter(x=>x.status==='support-gloss'&&!x.glossEs).map(x=>x.lemma);
   if(missing.length){unresolved.push({text,missing});continue}
   rows.push({id,course:'latin1',unit,difficulty,text,tags:tags.split(';').map(s=>s.trim()),approved:false,scope:'exam',lexicalReview});
   seen.push(record({id,text}));count++;
  }
 }
 const counts=Object.fromEntries(Object.keys(quotas).map(k=>[k,rows.filter(x=>x.difficulty===k).length]));
 const lexicalOccurrences={};
 for(const row of rows)for(const r of row.lexicalReview)lexicalOccurrences[r.status]=(lexicalOccurrences[r.status]||0)+1;
 const draft={schema:1,course:'latin1',scope:'exam',unit,status:'draft-not-activated',sources:sourceBlobs,
 checks:{total:rows.length,counts,comparedRows:existing.length,exactOrOneTokenCollisions:[],exactClauseCollisions:[],nearTwoTokenReview:[],missingSupportGlosses:[],lexicalOccurrences,ligatureRows:rows.filter(r=>/[æœ]/i.test(r.text)).length},
 notes:['Candidatas redactadas individualmente. No activar antes de revisar morfosintaxis, regímenes, semántica y glosas contextualizadas ES/VA.','Las listas general y exigible se cotejan por separado. En UD9 se conserva la glosa para el bloque indivisible UD9–10; se considera exigible en UD10.','La comparación normalizada y las asignaciones léxicas no equivalen a certificación por analizador independiente. No son solucionario.'],rows};
 return {draft,rejected,unresolved,complete:Object.keys(quotas).every(k=>counts[k]===quotas[k])};
}
module.exports={buildLatin1Draft};
