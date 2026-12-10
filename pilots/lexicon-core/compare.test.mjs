import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compareResults,createShadow,spellingKey} from './compare.mjs';
const modern=(candidates,status='ok')=>({candidates,status,selected:null});
test('quantity and orthography only, never homograph identity',()=>{
 assert.equal(spellingKey('ādfĭcĭo','la'),'adficio');
 const a=[{lid:1,lemme:'amo'},{lid:2,lemme:'amo'}],b=modern([{id:'C:5',lemma:'āmo'},{id:'C:8',lemma:'amo'}]);
 const r=compareResults('la',a,b);assert.equal(r.pairs.length,4);assert.equal(r.selected,null);assert.equal(r.certified,false);assert.equal(r.legacy,a);assert.equal(r.core,b);
});
test('unavailable differs from absence; decomposition is never a lemma',()=>{
 assert.equal(compareResults('la',[],modern([],'unavailable')).status,'unavailable');
 assert.equal(compareResults('grc',[],modern([],'not-found')).status,'neither');
 assert.equal(compareResults('grc',[{lemme:'βάλλω'}],modern([{id:'E:1',lemma:null,baseLemma:'βάλλω',lemmaStatus:'decomposed'}])).status,'different');
 assert.equal(compareResults('la',null,modern([],'not-found')).status,'unavailable');
});
test('no legacy writes, failed readers settle independently',async()=>{
 const original={id:'a',lemma:'sum',readings:[{sourceTag:'perfect'}]};
 const core={analyze:async()=>modern([original])};
 const f=createShadow({legacy:async()=>{throw Error('offline')},core});
 const r=await f('essem','la');assert.equal(r.status,'unavailable');assert.equal(r.core.candidates[0],original);assert.equal(r.errors[0],'offline');
});

test('core rejection is not an empty valid result',async()=>{
 const f=createShadow({legacy:async()=>[{lemme:'sum'}],core:{analyze:async()=>{throw Error('unavailable')}}});
 const r=await f('essem','la');assert.equal(r.status,'unavailable');assert.equal(r.errors[1],'unavailable');assert.equal(r.counts.legacyCandidates,1);
});
