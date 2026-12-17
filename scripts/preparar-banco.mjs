import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const [source,output,site]=process.argv.slice(2);
const sizes={latin4:[211,539],latin1:[720,668],greek1:[335,768]};
const rows=[];
for(const [course,counts] of Object.entries(sizes)){
 for(const [i,scope] of ['exam','review'].entries()){
  const data=JSON.parse(fs.readFileSync('banco-2026/'+course+'-'+scope+'.json'));
  assert.equal(data.length,counts[i]);
  assert(data.every(r=>r.course===course&&r.scope===scope&&r.reference));
  rows.push(...data);
 }
}
fs.writeFileSync(source,JSON.stringify(rows));
execFileSync(process.execPath,['scripts/banco-privado.mjs','2026-2027','offline.html',source,output,...(site?[site]:[])],{stdio:'inherit'});
