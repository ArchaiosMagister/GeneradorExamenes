import {readFile,writeFile} from 'node:fs/promises';
const local=path=>new URL('../'+path,import.meta.url);
const {entry,files,shell,version,schema}=JSON.parse(await readFile(local('lexicon-core/core-assets.json'),'utf8'));
if(schema!=='lexicon-classicum/1'||entry!=='lexicon-classicum.mjs')throw Error('Paquete Lexicon incompatible');
const path=local('sw.js');
const original=await readFile(path,'utf8');
const precache=[...new Set([...shell,...files.filter(f=>f.path.startsWith('vendor/collatinus/')).map(f=>f.path)])]
 .map(p=>'./lexicon-core/'+p).sort();
const start='// LEXICON SHELL START',end='// LEXICON SHELL END';
if(!original.includes(start)||!original.includes(end))throw Error('Faltan marcadores del shell');
const code=start+'\nconst LEXICON_VERSION='+JSON.stringify(version)+';\nconst LEXICON_FILES='+JSON.stringify(precache,null,1)+';\n'+end;
const updated=original.slice(0,original.indexOf(start))+code+original.slice(original.indexOf(end)+end.length);
if(process.argv.includes('--check')){
 if(original!==updated)throw Error('Actualiza el shell de Lexicon con node scripts/refresh-lexicon-shell.mjs');
}else await writeFile(path,updated);
