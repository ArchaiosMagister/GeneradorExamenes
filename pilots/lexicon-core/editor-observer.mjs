// Read-only editor observer, off by default. Never returns a replacement result.
import {compareResults} from './compare.mjs';
const names={Collatinus:'la',Eulexis:'grc'};
const valid={la:/^\p{Script=Latin}[\p{Script=Latin}\p{M}]{0,63}$/u,grc:/^\p{Script=Greek}[\p{Script=Greek}\p{M}]{0,63}$/u};
export function extractTargets(name,request){
 const language=names[name];if(!language)return [];
 const word=v=>typeof v==='string'&&valid[language].test(v.normalize('NFC'))?v.normalize('NFC'):null;
 if(typeof request==='string'){const w=word(request);return w?[{language,word:w,position:null}]:[];}
 if(!Array.isArray(request))return [];
 // Do not flatten periphrases or apply a single-token analysis to a whole pair.
 return request.slice(0,80).flatMap((job,position)=>{
  const w=!job?.pair&&Array.isArray(job?.words)&&Number.isInteger(job.index)?word(job.words[job.index]):null;
  return w?[{language,word:w,position}]:[];
 });
}
export function createEditorObserver({core,notify=()=>{},limit=64}){
 let enabled=false,epoch=0,sequence=0,active=false,queue=null,stats={requests:0,skipped:0,comparisons:0,status:{}};
 const snapshot=()=>structuredClone(stats);
 const listeners=new Set();let observation=null;
 function observed(value){observation=value;for(const listener of listeners)try{listener(value)}catch{}}
 function subscribe(listener){if(typeof listener!=='function')throw TypeError('Listener required');listeners.add(listener);try{listener(observation)}catch{}return ()=>listeners.delete(listener);}
 const publish=()=>{try{notify(snapshot())}catch{}};
 function toggle(value){enabled=!!value;epoch++;queue=null;stats={requests:0,skipped:0,comparisons:0,status:{}};observed(null);publish();}
 async function drain(){
  if(active)return;active=true;
  try{
   while(queue){
    const job=queue;queue=null;
    try{
     const legacy=await job.legacy;
     if(!enabled||job.epoch!==epoch||job.sequence!==sequence)continue;
     const language=job.targets[0].language;
     const results=await core.analyzeMany(job.targets.map(x=>x.word),{language,resolveDictionary:false});
     if(!enabled||job.epoch!==epoch||job.sequence!==sequence)continue;
     if(!Array.isArray(results)||results.length!==job.targets.length)throw Error('Incomplete Core response');
     for(let i=0;i<results.length;i++){
      const target=job.targets[i],readings=target.position===null?legacy:legacy?.[target.position]?.readings;
      const r=compareResults(language,readings,results[i]);
      stats.comparisons++;stats.status[r.status]=(stats.status[r.status]??0)+1;
     }
     // Current observation only, never legacy results, never persisted.
     observed({language,queries:job.targets.map((t,i)=>({word:t.word,result:results[i]}))});
    }catch{if(enabled&&job.epoch===epoch&&job.sequence===sequence)stats.skipped++;}
    if(enabled&&job.epoch===epoch&&job.sequence===sequence)publish();
   }
  }finally{active=false;}
 }
 function observe(name,request,legacy){
  if(!enabled)return legacy;
  observed(null);
  const targets=extractTargets(name,request).slice(0,limit);
  if(!targets.length){sequence++;queue=null;stats.skipped++;publish();return legacy;}
  stats.requests++;if(queue)stats.skipped++;
  // Attach rejection handler immediately even if a previous query is in flight.
  const settled=Promise.resolve(legacy);settled.catch(()=>{});
  queue={targets,legacy:settled,epoch,sequence:++sequence};void drain();
  return legacy;
 }
 return Object.freeze({toggle,observe,snapshot,subscribe});
}
