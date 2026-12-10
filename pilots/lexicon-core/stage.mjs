// Local qualification only; accepts the extracted verified 0.1.0 package.
import {readFile,writeFile,mkdir,mkdtemp,rename,rm,access,copyFile} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const [sourceArg,outputArg]=process.argv.slice(2);
if(!sourceArg||!outputArg)throw Error('Usage: node pilots/lexicon-core/stage.mjs /extracted/core /outside/repo/pilot-site');
const source=resolve(sourceArg),out=resolve(outputArg),here=fileURLToPath(new URL('.',import.meta.url)),host=resolve(here,'../..');
if(out===host||out.startsWith(host+'/'))throw Error('Stage outside the repository');
if(await access(out).then(()=>true,()=>false))throw Error('Destination already exists');
const digest=b=>createHash('sha256').update(b).digest('hex');
const manifestBytes=await readFile(join(source,'core-assets.json'));
if(digest(manifestBytes)!=='3a53ec7a6a8627098927223a88947657898712dcaaef96adec3b5682a496d542')throw Error('Unexpected Lexicon Core manifest');
const m=JSON.parse(manifestBytes);
if(m.schema!=='lexicon-core/1'||m.version!=='0.1.0'||m.files.length!==37)throw Error('Unexpected contract');
const local=['morphology-engine.js','morphology-readers.js','vendor/morphology/latin/latin.js','vendor/morphology/greek/greek.js',
 ...['modeles.txt','lexique.txt','extra.json','tags.txt'].map(x=>'vendor/morphology/latin/data/'+x+'.gz'),
 'vendor/morphology/greek/data/morph.json.gz',
 ...[['f',128],['l',32]].flatMap(([k,n])=>Array.from({length:n},(_,i)=>'vendor/morphology/greek/data/'+k+'/'+i+'.txt.gz'))];
await mkdir(dirname(out),{recursive:true});const tmp=await mkdtemp(join(dirname(out),'.lexicon-pilot-'));
async function put(path,bytes){const dst=join(tmp,path);await mkdir(dirname(dst),{recursive:true});await writeFile(dst,bytes,{flag:'wx'});}
try{
 for(const f of m.files){
  if(!/^[A-Za-z0-9._/-]+$/.test(f.path)||f.path.split('/').some(x=>!x||x==='.'||x==='..'))throw Error('Unsafe path');
  const b=await readFile(join(source,f.path));if(b.length!==f.bytes||digest(b)!==f.sha256)throw Error('Invalid package file '+f.path);
  await put('lexicon-core/'+f.path,b);
 }
 await put('lexicon-core/core-assets.json',manifestBytes);
 const hostManifest=await readFile(join(host,'vendor/morphology/manifest.json'));
 const hostPins=JSON.parse(hostManifest);
 for(const p of local){
  const b=await readFile(join(host,p)),match=p.match(/^vendor\/morphology\/(latin|greek)\/(.+)$/u);
  if(match){
   const f=hostPins[match[1]]?.files?.[match[2]];
   if(!f||b.length!==f.bytes||digest(b)!==f.sha256)throw Error('Host morphology digest mismatch '+p);
  }
  await put(p,b);
 }
 await put('vendor/morphology/manifest.json',hostManifest);
 for(const p of ['vendor/morphology/NOTICE.md','THIRD_PARTY_LICENSES/GPL-3.0.txt','THIRD_PARTY_LICENSES/CC-BY-SA-3.0.txt','THIRD_PARTY_LICENSES/CC-BY-SA-4.0.txt'])await put(p,await readFile(join(host,p)));
 // The shadow site is a local test fixture, never a distribution or Pages build.
 for(const p of ['index.html','pilot.mjs','compare.mjs'])await put(p,await readFile(join(here,p)));
 const shell=['index.html','pilot.mjs','compare.mjs',...local,...m.shell.map(x=>'lexicon-core/'+x)];
 const sw='const SHELL='+JSON.stringify(shell)+';const CACHE="lexicon-pilot-010:"+self.registration.scope;const urls=new Set(SHELL.map(p=>new URL(p,self.registration.scope).href));\n'+
 'self.addEventListener("install",e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);try{for(let i=0;i<SHELL.length;i+=6)await c.addAll(SHELL.slice(i,i+6));}catch(e){await caches.delete(CACHE);throw e;}})()));\n'+
 'self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));\n'+
 'self.addEventListener("message",e=>{if(e.data?.type==="EXAMINA_MORPHOLOGY_CACHE")e.ports[0]?.postMessage({cacheName:CACHE});});\n'+
 'self.addEventListener("fetch",e=>{if(e.request.method!=="GET")return;const home=new URL("index.html",self.registration.scope).href;const target=e.request.mode==="navigate"&&e.request.url===self.registration.scope?home:e.request.url;if(urls.has(target))e.respondWith(caches.open(CACHE).then(c=>c.match(target).then(r=>r||fetch(e.request))));});\n';
 await put('sw.js',sw);await rename(tmp,out);
 console.log(JSON.stringify({version:m.version,verifiedFiles:m.files.length,hostFiles:local.length,shell:shell.length,output:out}));
}catch(e){await rm(tmp,{recursive:true,force:true});throw e;}
