import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const target=resolve(root,'vendor/morphology');
const readers=[
 {name:'latin',repository:'genuensis/lector-latino',revision:'6e3a05c55dfd0514d1bd507a246172f103b49e92',
  datasets:['modeles.txt','lexique.txt','extra.json','tags.txt']},
 {name:'greek',repository:'genuensis/lector-griego',revision:'e3ca505b0e028af68a800673f5dc4565b0b05104',
  datasets:['morph.json',...Array.from({length:128},(_,i)=>'f/'+i+'.txt'),
   ...Array.from({length:32},(_,i)=>'l/'+i+'.txt')]}
];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const sources={};
for(const [index,{name,repository,revision,datasets}] of readers.entries()){
 const checkout=process.argv[index+2];
 if(!checkout)throw Error('Uso: node scripts/import-morphology-readers.mjs <lector-latino local> <lector-griego local>');
 const commit=execFileSync('git',['-C',checkout,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
 if(commit!==revision)throw Error(repository+': revisión inesperada '+commit);
 const files={};
 for(const file of [name+'.js',...datasets.map(path=>'data/'+path)]){
  const original=execFileSync('git',['-C',checkout,'show',revision+':'+file],{maxBuffer:16*1024*1024});
  let bytes=original;
  if(file==='data/lexique.txt'){
   bytes=Buffer.from(original.toString().split('\n').map(line=>{
    if(!line||line==='#EXT')return line;
    const columns=line.split('|');
    if(columns.length!==9)throw Error('Fila inesperada de Collatinus: '+columns[0]);
    columns[6]='';columns[7]=''; // idioma y glosa
    return columns.join('|');
   }).join('\n'));
  }else if(file.startsWith('data/l/')){
   bytes=Buffer.from(original.toString().split('\n').map(line=>{
    if(!line||line==='#EXT')return line;
    const [id,beta,,,frequency,,citation]=line.split('\t');
    return [id,beta,'','',frequency,'',citation||''].join('\t');
   }).join('\n'));
  }
  const path=file.startsWith('data/')?file+'.gz':file;
  if(path.endsWith('.gz'))bytes=gzipSync(bytes,{level:9});
  await mkdir(dirname(resolve(target,name,path)),{recursive:true});
  await writeFile(resolve(target,name,path),bytes);
  files[path]={sourceSha256:sha(original),sha256:sha(bytes),bytes:bytes.length};
 }
 sources[name]={repository,revision,files};
}
await writeFile(resolve(target,'manifest.json'),JSON.stringify(sources,null,2)+'\n');
