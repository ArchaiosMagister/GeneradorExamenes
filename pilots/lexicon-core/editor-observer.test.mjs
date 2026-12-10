import assert from 'node:assert/strict';
import {test} from 'node:test';
import {extractTargets,createEditorObserver} from './editor-observer.mjs';
const tick=()=>new Promise(r=>setImmediate(r));
test('single words only, contextual jobs select indexed token, pairs omitted',()=>{
 assert.deepEqual(extractTargets('Collatinus','essem'),[{language:'la',word:'essem',position:null}]);
 assert.deepEqual(extractTargets('Collatinus','profectus est'),[]);
 assert.deepEqual(extractTargets('Eulexis',[{words:['οἱ','λόγοι'],index:1},{pair:['λέλυμαι','εἰμί']},{words:['ἀπ’'],index:0}]),[{language:'grc',word:'λόγοι',position:0}]);
});
test('disabled observer leaves exact legacy promise alone',async()=>{
 let calls=0;const o=createEditorObserver({core:{analyzeMany:async()=>{calls++;return []}}});
 const promise=Promise.resolve([{lemme:'sum'}]);assert.equal(o.observe('Collatinus','essem',promise),promise);await tick();assert.equal(calls,0);
});
test('observer retains legacy value and compares without selection',async()=>{
 const rows=[{lid:1,lemme:'sum'}],p=Promise.resolve(rows);
 const o=createEditorObserver({core:{analyzeMany:async()=>[{status:'ok',candidates:[{id:'a',lemma:'sum'}]}]}});
 o.toggle(true);assert.equal(o.observe('Collatinus','essem',p),p);assert.equal(await p,rows);
 await tick();assert.equal(o.snapshot().comparisons,1);assert.equal(o.snapshot().status['shared-spelling'],1);o.toggle(false);assert.equal(o.snapshot().comparisons,0);
});
test('late response after disable or a newer request is discarded',async()=>{
 let release;const o=createEditorObserver({core:{analyzeMany:()=>new Promise(r=>{release=r})}});
 o.toggle(true);o.observe('Collatinus','essem',Promise.resolve([]));await tick();o.toggle(false);
 release([{status:'ok',candidates:[]}]);await tick();assert.equal(o.snapshot().comparisons,0);
});

test('optional live observation exposes only latest core candidates and clears on skip or disable',async()=>{
 const readings=[{status:'ok',candidates:[{sourceId:'1273',lemma:'amo'}]}],o=createEditorObserver({core:{analyzeMany:async()=>readings}}),seen=[];
 const unsubscribe=o.subscribe(value=>seen.push(value));o.toggle(true);
 const legacy=Promise.resolve([{lemme:'amo'}]);assert.equal(o.observe('Collatinus','amem',legacy),legacy);await tick();
 assert.deepEqual(seen.at(-1),{language:'la',queries:[{word:'amem',result:readings[0]}]});
 o.observe('Collatinus','profectus est',legacy);assert.equal(seen.at(-1),null);
 o.toggle(false);assert.equal(seen.at(-1),null);unsubscribe();
});
