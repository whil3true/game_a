import test from 'node:test';
import assert from 'node:assert/strict';
import { act, salvage, newRun, validRun, KINDS, fleetCount } from '../src/rules.js';
import { play } from '../tools/balance.mjs';

function setEnemies(run, enemies) {
  run.enemies = enemies.map(([kind,lane,ring,hp], index) =>
    ({kind,lane,ring,hp: hp ?? KINDS[kind].hp,id:index+1}));
  run.nextId = enemies.length + 1;
}

test('encounters are seeded and reject unavailable actions without advancing time', () => {
  const run = newRun(42);
  assert.deepEqual(run, newRun(42));
  assert.notDeepEqual(run.enemies, newRun(80).enemies);
  for (const args of [['bell'],['beam',8],['beam',.1],['beam',null],['other']]) assert.equal(act(run,...args),null);
  assert.deepEqual(run, newRun(42));
});

test('the previous beam resolves before the next shot, including on winding or a bell', () => {
  const run = newRun(2);
  setEnemies(run, [['shell',1,1,3],['wisp',1,3,2],['skate',3,2,2]]);
  act(run,'beam',1);
  assert.equal(run.enemies[0].hp,1);
  const hits = act(run,'beam',3).filter(e=>e.type === 'hit');
  assert.deepEqual(hits.map(e=>[e.source,e.id]),[['echo',1],['beam',3]]);
  assert.equal(run.echo,3);
  assert.equal(run.kills,2);
  const gas = newRun(4);
  gas.echo = 0;
  setEnemies(gas,[['shell',0,2]]);
  act(gas,'wind');
  assert.equal(gas.echo,0);
  assert.equal(gas.charge,3);
  act(gas,'bell');
  assert.equal(gas.echo,null);
  assert.equal(gas.enemies.find(e=>e.id===1).ring,2);
  assert.equal(gas.enemies.find(e=>e.id===1).hp,1);
});

test('tide trajectories wrap, an unanswered breach damages the tower, a crown circles back', () => {
  const run=newRun(1);
  run.turn=1;run.beats=1;
  setEnemies(run,[['skate',7,2],['shell',0,3],['wisp',3,1],['crown',2,1]]);
  act(run,'wind');
  assert.deepEqual(run.enemies.slice(0,3).map(e=>[e.kind,e.lane,e.ring]),[['skate',0,1],['shell',7,2],['crown',7,3]]);
  assert.equal(run.hull,3);
});

test('relay lenses interact, ward absorbs one breach, and ending a watch deals two distinct relics', () => {
  const run=newRun(10);
  run.relics=['long','fork','wick'];run.hull=2;run.echo=0;
  setEnemies(run,[['wisp',0,2,1],['wisp',0,3,1],['wisp',1,2,1]]);
  run.wave=fleetCount(run);
  act(run,'wind');
  assert.equal(run.kills,3);
  assert.equal(run.hull,4);
  assert.equal(run.phase,'salvage');
  assert.equal(new Set(run.offers).size,2);
  assert.equal(salvage(run,'bad'),false);
  assert.ok(salvage(run,'repair'));
  assert.equal(run.hull,7);
  assert.equal(run.watch,1);
  assert.equal(run.echo,null);
  assert.ok(validRun(run));
  run.wardReady=true;run.turn=1;
  setEnemies(run,[['shell',0,1],['skate',2,1]]);
  act(run,'wind');
  assert.equal(run.hull,6);
});

test('the crown can die to an echo before a fatal tide and the run stops once', () => {
  const run=newRun(14);
  run.watch=3;run.hull=1;run.echo=2;run.turn=1;run.beats=1;
  setEnemies(run,[['crown',2,1,1],['shell',5,1]]);
  act(run,'wind');
  assert.equal(run.phase,'won');
  assert.equal(run.hull,1);
  assert.equal(act(run,'wind'),null);
  assert.ok(validRun(run));
});

test('checkpoint parsing rejects broken ranges, phases, unknown enemies and missing fields', () => {
  const run=newRun(50);
  for(const bad of [{version:9},{hull:-1},{offers:['invalid']},{echo:20},{enemies:[null]},{enemies:[{kind:'toString'}]},{phase:'salvage'}]) {
    assert.equal(validRun({...run,...bad}),false);
  }
  assert.equal(validRun(JSON.parse(JSON.stringify(run))),true);
});

test('96 complete seeded expeditions terminate, survive serialization and reward deliberate play', () => {
  let wins=0;
  for(let seed=0;seed<96;seed++){
    const run=play(seed);
    assert.ok(validRun(JSON.parse(JSON.stringify(run))));
    wins+=run.phase==='won';
    assert.equal(play(seed,'idle').phase,'lost');
  }
  assert.ok(wins>=70);
});

test('charged lens, deep bell, spring and clapper use the current loadout and respect caps', () => {
  const run=newRun(19);
  setEnemies(run,[['shell',1,3],['shell',6,3]]);
  run.relics=['prism','chime','anchor','coil'];run.charge=3;
  act(run,'beam',1);
  assert.equal(run.enemies[0].hp,1);
  act(run,'bell');
  assert.equal(run.enemies.find(e=>e.id===2).hp,2);
  assert.equal(run.charge,1);
  act(run,'wind');assert.equal(run.charge,4);
  act(run,'wind');assert.equal(run.charge,5);
});

test('salvage cannot discard a choice for a repair which would restore nothing', () => {
  const run=newRun(22);
  run.phase='salvage';run.wave=fleetCount(run);run.enemies=[];run.offers=['coil','long'];run.charge=5;
  assert.ok(validRun(run));
  assert.equal(salvage(run,'repair'),false);
  assert.ok(salvage(run,'coil'));
  assert.ok(validRun(run));
});
