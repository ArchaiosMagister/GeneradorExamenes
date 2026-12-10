import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';

export const morphologyManifest=JSON.parse(await readFile(
 new URL('../vendor/morphology/manifest.json',import.meta.url),'utf8'
));
export async function readMorphology(language,path){
 const base=new URL('../vendor/morphology/'+language+'/',import.meta.url);
 if(path.endsWith('.js'))return readFile(new URL(path,base),'utf8');
 return gunzipSync(await readFile(new URL(path+'.gz',base))).toString('utf8');
}
