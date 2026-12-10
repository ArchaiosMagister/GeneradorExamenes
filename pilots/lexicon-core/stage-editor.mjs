// Stage only a local copy of the validated site; never patch repository files.
import {readFile,writeFile,mkdir,mkdtemp,rename,rm,access,cp} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const [siteArg,coreArg,outArg,paradigmsArg]=process.argv.slice(2);
if(!siteArg||!coreArg||!outArg)throw Error('Usage: node stage-editor.mjs /validated/site /extracted/core /outside/repo/editor-site');
const src=resolve(siteArg),core=resolve(coreArg),out=resolve(outArg),here=fileURLToPath(new URL('.',import.meta.url)),host=resolve(here,'../..');
if(out===host||out.startsWith(host+'/')||out===src||out.startsWith(src+'/'))throw Error('Stage outside source and repository');
if(await access(out).then(()=>true,()=>false))throw Error('Destination exists');
const digest=b=>createHash('sha256').update(b).digest('hex');
const manifestBytes=await readFile(join(core,'core-assets.json')),m=JSON.parse(manifestBytes);
if(digest(manifestBytes)!=='3a53ec7a6a8627098927223a88947657898712dcaaef96adec3b5682a496d542'||m.version!=='0.1.0'||m.files.length!==37)throw Error('Unexpected Core manifest');
const overlay=paradigmsArg?resolve(paradigmsArg):null;
let addon=null,addonBytes=null;
if(overlay){addonBytes=await readFile(join(overlay,'paradigms-assets.json'));if(digest(addonBytes)!=='42bdbf9d1e239894b8d35849ce380ad1485afe3218b0619c3fb7904fafe59a00')throw Error('Unexpected Paradigms overlay manifest');addon=JSON.parse(addonBytes);if(addon.requiresCoreManifestSha256!==digest(manifestBytes)||addon.privateDataIncluded!==false)throw Error('Incompatible overlay');}
const pins={
 'index.html':'9fdfa2f6631745872644043629d93cbc01ea2b0f5321edc839372e0f5dcd273d',
 'sw.js':'6e802c28a6f4f643ef39116df5f3d792b5617abb50dc8ad65b780cf4fabc3930',
 'offline.html':'70520b82a37d6b23aa498d91ac3bb91de4ee362c2e272a3af35459cbcd7df64b'
};
for(const [path,pin] of Object.entries(pins))if(digest(await readFile(join(src,path)))!==pin)throw Error('Host fixture differs from qualified build: '+path);
const html=await readFile(join(src,'index.html'),'utf8'),sw=await readFile(join(src,'sw.js'),'utf8');
const needle='function queryExamReader(name,request){\n return window.ExaminaMorphologyReaders.query(name,request);\n}';
const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Host anchor changed: '+a.slice(0,50));return s.replace(a,b);};
const observed=replace(html,needle,'function queryExamReader(name,request){\n const result=window.ExaminaMorphologyReaders.query(name,request);\n try{window.ExaminaLexiconShadow?.observe(name,request,result)}catch{}\n return result;\n}');
// The pinned host ships only lat-v.json. Avoid the seven optional 404s in
// this staged copy; no morphology data or fallback logic changes.
const optional=['lat-n','lat-adj','lat-pro','grc-v','grc-n','grc-adj','grc-pro'].map(x=>'data/unimorph/'+x+'.json');
for(const p of optional)if(await access(join(src,p)).then(()=>true,()=>false))throw Error('Host optional resource changed: '+p);
await access(join(src,'data/unimorph/lat-v.json'));
const absentGuard="if(location.protocol==='file:')return;\n    const response=await fetch(path,{cache:'force-cache'});";
const patched=replace(observed,absentGuard,"if(location.protocol==='file:'||"+JSON.stringify(optional)+".includes(path))return;\n    const response=await fetch(path,{cache:'force-cache'});");
if(!/<\/html>\s*$/u.test(patched))throw Error('Host terminal HTML marker changed');
const entry=patched.replace(/<\/html>(\s*)$/u,'<script type="module" src="./editor-shadow-ui.mjs"></script>\n'+(addon?'<script type="module" src="./editor-paradigm-ui.mjs"></script>\n':'')+'</html>$1');
const shell=['./editor-shadow-ui.mjs','./editor-observer.mjs','./compare.mjs',...m.shell.map(x=>'./lexicon-core/'+x),...(addon?['./editor-paradigm-ui.mjs',...addon.shell.map(x=>'./lexicon-core/'+x)]:[])];
const worker=replace(replace(sw,'const CORE_FILES=[','const CORE_FILES=[\n ...'+JSON.stringify(shell)+','),"const CACHE_PREFIX='examina-pwa-';","const CACHE_PREFIX='examina-shadow-pilot-';");
await mkdir(dirname(out),{recursive:true});const tmpRoot=await mkdtemp(join(dirname(out),'.editor-shadow-')),tmp=join(tmpRoot,'site');
try{
 await cp(src,tmp,{recursive:true,errorOnExist:true,force:false});
 for(const f of m.files){
  if(!/^[A-Za-z0-9._/-]+$/.test(f.path)||f.path.split('/').some(x=>!x||x==='.'||x==='..'))throw Error('Unsafe path');
  const bytes=await readFile(join(core,f.path));if(bytes.length!==f.bytes||digest(bytes)!==f.sha256)throw Error('Core resource mismatch '+f.path);
  const target=join(tmp,'lexicon-core',f.path);await mkdir(dirname(target),{recursive:true});await writeFile(target,bytes,{flag:'wx'});
 }
 await writeFile(join(tmp,'lexicon-core/core-assets.json'),manifestBytes,{flag:'wx'});
 if(addon){for(const f of addon.files){if(!/^[A-Za-z0-9._/-]+$/.test(f.path)||f.path.split('/').some(x=>!x||x==='.'||x==='..'))throw Error('Unsafe add-on path');const bytes=await readFile(join(overlay,f.path));if(bytes.length!==f.bytes||digest(bytes)!==f.sha256)throw Error('Paradigms integrity: '+f.path);const target=join(tmp,'lexicon-core',f.path);await mkdir(dirname(target),{recursive:true});await writeFile(target,bytes,{flag:'wx'});}
 await writeFile(join(tmp,'lexicon-core/paradigms-assets.json'),addonBytes,{flag:'wx'});await writeFile(join(tmp,'editor-paradigm-ui.mjs'),await readFile(join(here,'editor-paradigm-ui.mjs')),{flag:'wx'});}
 for(const p of ['compare.mjs','editor-observer.mjs','editor-shadow-ui.mjs'])await writeFile(join(tmp,p),await readFile(join(here,p)),{flag:'wx'});
 await writeFile(join(tmp,'index.html'),entry);await writeFile(join(tmp,'sw.js'),worker);
 for(const p of shell)await access(join(tmp,p));
 if(await access(out).then(()=>true,()=>false))throw Error('Destination appeared during stage');
 await rename(tmp,out);console.log(JSON.stringify({version:m.version,shell:shell.length,output:out,offlineHtmlUntouched:true}));
}finally{await rm(tmpRoot,{recursive:true,force:true});}
