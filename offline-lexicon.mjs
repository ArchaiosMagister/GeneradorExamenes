/* Adaptador de diccionarios privados por sesión para el HTML de archivo único. */
import {SOURCE,buildIndex,gitHash,inspect} from './lexicon-core/core.mjs';
import {BAILLY_BLOCK_SIZE,prepareBailly} from './lexicon-core/bailly-install.mjs';
import {buildBaillyLookup} from './lexicon-core/bailly-editorial.mjs';
import {entryEvidence} from './lexicon-core/lexicon-entry-evidence.mjs';
import {entryGlosses,translateGlosses} from './lexicon-core/portable-glosses.mjs';
import {translateSpanishValencianOnline} from './lexicon-core/online-translation.mjs';
import {glossKey} from './lexicon-core/portable-identity.mjs';

export function createOfflineLexicon(){
 const books=new Map();
 return {
  core:{
   async dictionaryStatus(language){return {installed:books.has(language)};},
   async installDictionary(language,{file}){
    if(language==='la'){
     if(file.size!==SOURCE.bytes)throw Error('Selecciona el JSON original de Gaffiot 2016.');
     const bytes=await file.arrayBuffer();
     if(await gitHash(bytes)!==SOURCE.sha)throw Error('El archivo no coincide con el Gaffiot verificado.');
     const rows=JSON.parse(new TextDecoder().decode(bytes));
     inspect(rows);
     const index=buildIndex(rows);
     books.set(language,{lookup:query=>index.search(query,[],70,{exactOnly:true}),entry:index.entry});
    }else{
     const prepared=await prepareBailly(await file.arrayBuffer());
     const index=buildBaillyLookup(prepared.headers,prepared.synonyms);
     books.set(language,{lookup:query=>({hits:index.search(query).entries.slice(0,70)}),
      entry:ordinal=>prepared.blocks[Math.floor(ordinal/BAILLY_BLOCK_SIZE)]?.[1][ordinal%BAILLY_BLOCK_SIZE]});
    }
    return {installed:true};
   },
   async lookup(query,{language}){return books.get(language).lookup(query);}
  },
  async glosses(ordinal,{language}){
   const evidence=entryEvidence(language,books.get(language).entry(ordinal),{meanings:true});
   return entryGlosses({...evidence,ordinal});
  },
  identity:{glossKey},translateGlosses,translateSpanishValencianOnline
 };
}
