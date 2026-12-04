import test from 'node:test';
import assert from 'node:assert/strict';
import { readLedger, saveLedger, STORAGE_KEY } from '../src/storage.js';
import { newRun } from '../src/rules.js';

test('settings, record and in-progress run make an atomic round trip', () => {
  const db=new Map();
  const storage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  const {ledger}=readLedger(storage,'ru-RU');
  ledger.run=newRun(123);
  ledger.settings.muted=true;
  assert.ok(saveLedger(storage,ledger));
  assert.deepEqual(readLedger(storage,'en').ledger,ledger);
  assert.ok(db.has(STORAGE_KEY));
});

test('disabled storage, broken JSON and incompatible saves preserve a playable menu', () => {
  const blocked={getItem(){throw Error()},setItem(){throw Error()}};
  assert.equal(readLedger(blocked,'ru').warning,'noStore');
  assert.equal(saveLedger(blocked,{}),false);
  for (const v of ['{','null','{"version":2}','{"version":1,"run":{}}']) {
    assert.equal(readLedger({getItem:()=>v},'en').warning,'badSave');
  }
});
