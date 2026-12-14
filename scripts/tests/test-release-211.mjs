import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FilotecaDb } from '../../electron/db.ts';
import { api } from '../../src/lib/api.ts';
import { useStore } from '../../src/store/useStore.ts';
import { buildSeed } from '../../src/lib/seed.ts';
import { demoRows, applyDemoToSnapshot } from '../../src/shared/demo.ts';
import { groupInventoryForReplenishment } from '../../src/lib/replenishment.ts';
import { DEFAULT_SETTINGS } from '../../src/shared/types.ts';

const dir = mkdtempSync(join(tmpdir(), 'filoteca-211-'));
const seed = buildSeed();
const get = useStore.getState;
useStore.setState({ toast: () => {} });
let db;
async function open(name) {
  if (db) db.flushNow();
  db = new FilotecaDb(join(dir, name));
  await db.init();
  for (const key of ['load','changeDemo','upsertRoll','deleteShopping','upsertOrder','receiveOrder']) {
    api.db[key] = async (...args) => ({ ok: true, data: db[key](...args) });
  }
}
try {
  await open('empty');
  await get().load();
  assert.equal(get().rolls.length, seed.rolls.length);
  assert.equal(db.getSettings().seeded, true);
  const hidden = { id:'hidden', printTimeSeconds:0, totalLayersCount:0, thumbnailSmallPath:'' };
  const visible = { id:'visible', printTimeSeconds:120, totalLayersCount:4 };
  await open('filtered');
  db.upsertGcodeJob(hidden);
  db.upsertGcodeJob(visible);
  await get().load();
  assert.equal(get().rolls.length, 0);
  assert.deepEqual(get().gcodeJobs, [visible]);
  await get().loadSeed();
  await get().clearSeed();
  await open('filtered');
  assert.deepEqual(db.load(true).gcodeJobs, [hidden,visible]);
  assert.equal(db.load().rolls.length, 0);
  await open('only-hidden');
  db.upsertGcodeJob(hidden);
  await get().load();
  await open('only-hidden');
  assert.deepEqual(db.load(true).gcodeJobs, [hidden]);
  assert.equal(db.load().rolls.length, 0);

  await open('collision');
  const real = { ...seed.rolls[0], seed:false, brand:'Actual', price:17.5 };
  const realJob = { ...visible, id: 'seed-job-01', fileHash:'real-job' };
  db.upsertRoll(real);
  db.upsertGcodeJob(realJob);
  await get().load();
  await get().loadSeed();
  await get().loadSeed();
  const restore = demoRows(db.load());
  assert.ok(restore.rolls.length > 0);
  assert.equal(db.load().usage.filter(u => u.rollId === real.id).length, 0);
  await get().clearSeed();
  await open('collision');
  assert.deepEqual(db.load().rolls,[real]);
  assert.deepEqual(db.load().gcodeJobs,[realJob]);
  db.upsertGcodeJob(hidden);
  db.changeDemo({action:'undo',rows:restore});
  assert.equal(db.load(true).gcodeJobs.length,2);
  assert.deepEqual(db.load().rolls.find(r => r.id === real.id),real);
  const browser = db.load(true);
  applyDemoToSnapshot(browser,{action:'clear'});
  assert.deepEqual(browser.rolls,[real]);
  assert.deepEqual(browser.gcodeJobs,[realJob,hidden]);
  console.log('PASS · demo insert, clear, undo, filtered jobs and ID collisions');

  for (const currency of ['COP','EUR','USD']) {
    await open(currency);
    db.setSetting('currency',currency);
    db.setSetting('seeded',true);
    await get().load();
    await get().convertShoppingToRoll({id:'item',brand:'A',label:'Black',material:'PLA'});
    await get().convertShoppingToRoll({id:'item2',brand:'A',label:'Black',material:'PLA',estimatedPrice:18.5});
    const [a,b]=db.load().rolls;
    assert.equal(a.price,0);
    assert.equal(b.price,18.5);
    assert.ok(a.productId && a.productId===b.productId);
    const order = { id:'order',brand:'B',material:'PLA',colorName:'Black',orderedAt:'2026-12-14',received:false };
    await get().upsertOrder(order);
    await Promise.all([get().markOrderReceived(order),get().markOrderReceived(order)]);
    assert.equal(db.load().rolls.length,3);
    assert.equal(db.load().rolls[2].price,0);
    const paid={...order,id:'paid',unitPrice:23.5,spoolWeight:750,productId:'product-1'};
    await get().upsertOrder(paid);
    assert.throws(()=>db.receiveOrder('paid',a), /unique/i);
    assert.equal(db.load().orders.find(o=>o.id==='paid').received,false);
    await get().markOrderReceived(paid);
    await open(currency);
    const received = db.load().rolls.find(r=>r.productId==='product-1');
    assert.equal(received.price,23.5);
    assert.equal(received.remainingWeight,750);
    assert.equal(db.load().orders.filter(o=>o.received).length,2);
  }
  console.log('PASS · COP, EUR, USD, no invented prices, duplicate receipt and rollback');
  const a={...real,productId:'common',colorName:'Negro carbón'};
  const b={...a,id:'b',colorName:'Nero carbone'};
  const older={...real,id:'old',productId:undefined,colorName:a.colorName};
  const other={...older,id:'independent',colorName:'My own black'};
  const groups=groupInventoryForReplenishment([a,b,older,other],[],[],DEFAULT_SETTINGS);
  assert.equal(groups.length,2);
  assert.equal(groups.find(g=>g.productKey==='id:common').rolls.length,3);
  console.log('PASS · stable IDs, legacy exact matches, distinct custom names');
} finally {
  if(db) db.flushNow();
  rmSync(dir, { recursive:true,force:true });
}
