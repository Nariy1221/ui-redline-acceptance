import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const dir=await mkdtemp(join(tmpdir(),'redline-check-'));
const ids=Array.from({length:8},(_,i)=>'reply-'+(i+1));
const context={width:390,route:'fixture'};
const plan={version:1,unit:'css-px',context,guides:{x:[16],y:[24]},
  checks:[{id:'gap',operands:['body.top','label.bottom'],expected:8,tolerance:0.5}],coverage:{expected:ids}};
const sample={version:1,unit:'css-px',context,nodes:{body:{top:28},label:{bottom:20}},coverage:{measured:ids,painted:ids}};
async function run(p,s,exit,scope,strict=false){
  const files=[join(dir,'plan.json'),join(dir,'sample.json')];
  await Promise.all([p,s].map((value,i)=>writeFile(files[i],JSON.stringify(value))));
  const flags = strict ? ['--require-scope'] : [];
  if (scope) {
    const path = join(dir,'scope.json');
    await writeFile(path,JSON.stringify(scope));
    flags.push('--scope',path);
  }
  const result=spawnSync(process.execPath,[fileURLToPath(new URL('./compare.mjs',import.meta.url)),...files,...flags],{encoding:'utf8'});
  assert.equal(result.status,exit,result.stderr);
  return JSON.parse(result.stdout);
}
try {
  assert.equal((await run(plan,sample,0)).coverage.passed,true);
  for(const [kind,painted] of [
    ['missing',ids.filter(id=>id!=='reply-5')],['duplicate',ids.map(id=>id==='reply-5'?'reply-4':id)],
    ['wrong identity',ids.map(id=>id==='reply-5'?'reply-X':id)]]) {
    const report=await run(plan,{...sample,coverage:{measured:ids,painted}},1);
    assert.equal(report.geometryPassed,true,kind);
    assert.equal(report.coverage.issues.length,kind==='missing'?1:2,kind);
    assert.ok(report.coverage.issues.some(item=>item.position===5 && item.painted===0),kind);
  }
  const geometry=await run(plan,{...sample,nodes:{...sample.nodes,body:{top:33}}},1);
  assert.equal(geometry.coverage.passed,true);
  assert.equal(geometry.geometryPassed,false);
  assert.equal((await run({...plan,coverage:undefined},sample,0)).coverage.passed,null);
  const checked = await run(plan,sample,0);
  assert.equal(checked.passed,null);
  assert.equal(checked.scope.status,'unverified');
  await run(plan,sample,1,undefined,true);
  const scope = {label:'reply list',context,entries:[
    {id:'reply-4',checks:['gap']},{id:'reply-5',checks:['secondGap']},
  ]};
  const second = {...plan.checks[0],id:'secondGap',operands:['second.top','label.bottom']};
  const all = {...plan,checks:[...plan.checks,second]};
  const both = {...sample,nodes:{...sample.nodes,second:{top:28}}};
  assert.equal((await run(all,both,0,scope,true)).passed,true);
  const omitted = await run(plan,both,1,scope,true);
  assert.equal(omitted.geometryPassed,true);
  assert.equal(omitted.passed,false);
  assert.deepEqual(omitted.scope.issues,[{id:'reply-5',unplanned:['secondGap'],missing:[]}]);
  assert.deepEqual((await run(all,sample,1,scope,true)).scope.issues,
    [{id:'reply-5',unplanned:[],missing:['secondGap']}]);
  console.log('Pass: complete, missing, duplicate, wrong identity, geometry-only failure, legacy plan.');
} finally { await rm(dir,{recursive:true,force:true}); }

// A correct length alone cannot detect a ruler displaced from its reading column.
const laneModule=await import('../assets/web/ruler-lanes.js');
const lanes=(laneModule.default?.rulerLanes ?? globalThis.rulerLanes)();
for(const axis of ['x','y']){
  const ids=['first','second'].map(key=>axis+'-'+key);
  lanes.define(axis+'-chain',axis,32,ids);
}
const actual=new Map(['x-first','x-second','y-first','y-second'].map(id=>[id,32]));
assert.ok(lanes.audit(actual).every(r=>r.passed));
actual.set('y-second',39);
assert.deepEqual(lanes.audit(actual).filter(r=>!r.passed).map(r=>r.id),['y-second']);

// An unregistered gap disappears from the plan and the renderer together.
const flowModule=await import('../assets/web/reading-flow.js');
const auditFlow=flowModule.default?.auditReadingFlows ?? globalThis.auditReadingFlows;
const flow=[{scope:'form',axis:'y',items:[
  {key:'intro',top:0,bottom:20},{key:'entry',top:28,bottom:52}
]}];
const registration={axis:'y',pair:['intro','entry'],start:20,end:28};
assert.ok(auditFlow(flow,[registration]).passed);
assert.equal(auditFlow(flow,[]).issues[0].reason,'missing-registration');
assert.equal(auditFlow(flow,[{...registration,end:24}]).issues[0].reason,'wrong-edges');
assert.equal(auditFlow(flow,[registration,registration]).issues[0].reason,'duplicate-registration');
const withNewChild=[{...flow[0],items:[flow[0].items[0],{key:'tab',top:22,bottom:24},flow[0].items[1]]}];
assert.deepEqual(auditFlow(withNewChild,[registration]).issues.map(i=>[i.from,i.to]),[['intro','tab'],['tab','entry']]);
console.log('Pass: live reading-flow registration, omitted gap, wrong edges, duplicate and new child.');
