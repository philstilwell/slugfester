import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {labels,elapsed,intervals,median,metrics,comparison,report,saveOnce,start,state,finish} from './phase-timing.mjs';

const row=(n,minutes=2,moves=20)=>({
  number:String(n),originalNumber:String(n),videoId:'sample00000',requestedAt:'2024-01-01T00:00:00Z',
  merge:'a'.repeat(40),moves,windowMs:3600000,phases:labels.map(()=>minutes*60000),corrections:2,
  revisions:{inventory:1,publication:1},reviews:{},repairMs:180000,open:[]
});
function folder(t) {
  const dir=mkdtempSync(join(tmpdir(),'phase-test-'));
  t.after(()=>rmSync(dir,{force:true,recursive:true}));
  return dir;
}

test('count parallel work once and disclose an incomplete timer',()=>{
  assert.equal(elapsed([[600,950],[100,200],[100,800],[1100,1150]]),900);
  const time=(id,event,s,kind='repair')=>({id,stage:'review',kind,event,at:new Date(s).toISOString()});
  const result=intervals([time('a','start',0),time('b','start',30),time('b','stop',130),
    time('a','stop',70),time('c','start',5,'active')]);
  assert.equal(result.repairMs,130);
  assert.equal(result.open.length,1);
  assert.equal(intervals([time('a','start',0)]).repairMs,null);
  assert.throws(()=>intervals([time('a','start',5),time('a','stop',4)]));
});

test('use the median of per-debate durations and ratios, not sums of phase medians',()=>{
  const baseline=[row(10,1,5),row(11,1,10),row(12,1,50)];
  for (const [i,r] of baseline.entries()) r.phases[i]=600000;
  const current=row(13,1,10);
  const results=comparison(baseline,current);
  assert.equal(labels.length,12);
  assert.equal(results[12].median,21);
  assert.equal(results[12].actual,12);
  assert.equal(results[12].delta,-9);
  assert(Math.abs(results[12].percent+900/21)<1e-8);
  assert.equal(results[16].median,14);
  assert.equal(metrics(current)[16],7);
  assert.equal(median([8,5,4,10]),6.5);
  baseline.forEach(r=>r.repairMs=0);
  assert.equal(comparison(baseline,current)[21].percent,null);
  assert(!report(baseline,current).includes('NaN'));
});

test('one video claims the next observation, preserves its original start and finishes once',t=>{
  const dir=folder(t);
  assert.equal(state(dir).status,'inactive');
  const preparedAt='2023-01-01T00:00:00Z';
  saveOnce(join(dir,'baseline.json'),{preparedAt,baseline:[row(10)]});
  assert.equal(state(dir).status,'ready');
  assert.throws(()=>start(dir,'sample00000',preparedAt));
  assert.throws(()=>start(dir,'sample00001','2022-01-01T00:00:00Z'));
  assert.throws(()=>start(dir,'sample00001','invalid'));
  const record={...row(11),videoId:'sample00001'};
  const first=start(dir,record.videoId,record.requestedAt);
  assert.equal(first.status,'tracking');
  assert.deepEqual(start(dir,'sample00002','2024-01-02T00:00:00Z'),first);
  assert.throws(()=>finish(dir,{...record,videoId:'sample00002'}));
  assert(!existsSync(join(dir,'observation.json')));
  const result=finish(dir,record);
  assert.equal(result.status,'complete');
  const original=readFileSync(result.report,'utf8');
  assert(original.includes('Inventory through tag decisions'));
  finish(dir,{...record,moves:80});
  assert.equal(readFileSync(result.report,'utf8'),original);
  assert.deepEqual(start(dir,'sample00003','2024-01-02T00:00:00Z'),result);
});
