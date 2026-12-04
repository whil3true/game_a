export const WATCHES = 4;
export const MAX_HULL = 7;
export const MAX_CHARGE = 5;
export const KINDS = {
  wisp:  { hp: 2, drift: 0, impact: 1 },
  skate: { hp: 2, drift: 1, impact: 1 },
  shell: { hp: 4, drift: -1, impact: 2 },
  crown: { hp: 12, drift: 1, impact: 3 },
};
export const RELICS = ['prism', 'fork', 'long', 'chime', 'coil', 'wick', 'anchor', 'ward'];

// Each row arrives on a tide. Later watches introduce heavier mixed arrivals.
const FLEETS = [
  ['ws', 'wh', 'sw', 'hw'],
  ['hws', 'sw', 'shw', 'wh', 'ss'],
  ['swh', 'hws', 'shw', 'hh', 'ssw'],
  ['csw', 'sh', 'ws', 'hsw', 'hs', 'ws'],
];
const SPECIES = { w: 'wisp', s: 'skate', h: 'shell', c: 'crown' };
const has = (run, relic) => run.relics.includes(relic);
export const bearing = value => (value + 8) % 8;
export const nextLane = enemy => bearing(enemy.lane + KINDS[enemy.kind].drift);
export const nextTide = run => 2 - (run.turn % 2);
export const fleetCount = run => FLEETS[run.watch].length;

function roll(run, limit) {
  run.rng = (Math.imul(run.rng, 1664525) + 1013904223) >>> 0;
  return Math.floor(run.rng / 4294967296 * limit);
}

function shuffled(run, source) {
  const values = [...source];
  for (let i = values.length - 1; i > 0; i--) {
    const j = roll(run, i + 1);
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

function arrive(run) {
  const fleet = FLEETS[run.watch][run.wave];
  if (!fleet) return;
  const lanes = shuffled(run, [0, 1, 2, 3, 4, 5, 6, 7]);
  for (const [i, mark] of [...fleet].entries()) {
    const kind = SPECIES[mark];
    const hp = KINDS[kind].hp;
    const ring = run.wave === 0 && i === 0 && kind !== 'crown' ? 2 : 3;
    run.enemies.push({ id: run.nextId++, kind, hp, lane: lanes[i], ring });
  }
  run.wave++;
}

function startWatch(run) {
  Object.assign(run, { phase: 'watch', turn: 0, wave: 0, echo: null,
    enemies: [], offers: [], wickUsed: false, wardReady: has(run, 'ward') });
  arrive(run);
}

export function newRun(seed) {
  const run = { version: 1, seed: seed >>> 0, rng: seed >>> 0, watch: 0,
    hull: MAX_HULL, charge: 1, relics: [], nextId: 1, beats: 0, kills: 0 };
  startWatch(run);
  return run;
}

export function targets(run, lane) {
  return run.enemies.filter(e => e.lane === lane).sort((a, b) => a.ring - b.ring || a.id - b.id);
}

function strike(run, enemy, amount, source, events) {
  if (!enemy) return;
  enemy.hp -= amount;
  events.push({ type: 'hit', source, id: enemy.id, lane: enemy.lane, ring: enemy.ring, amount });
  if (enemy.hp > 0) return;
  run.enemies.splice(run.enemies.indexOf(enemy), 1);
  run.kills++;
  events.push({ type: 'kill', kind: enemy.kind, id: enemy.id, lane: enemy.lane, ring: enemy.ring });
  if (source === 'echo' && has(run, 'wick') && !run.wickUsed) {
    run.hull = Math.min(MAX_HULL, run.hull + 2);
    run.wickUsed = true;
  }
  if (enemy.kind === 'crown') run.phase = 'won';
}

function releaseEcho(run, events) {
  if (run.echo === null) return;
  const lane = run.echo;
  events.push({ type: 'echo', lane });
  const line = targets(run, lane);
  for (const enemy of has(run, 'long') ? line : line.slice(0, 1)) strike(run, enemy, 1, 'echo', events);
  if (has(run, 'fork')) strike(run, targets(run, bearing(lane + 1))[0], 1, 'echo', events);
}

function tide(run, events) {
  events.push({ type: 'tide' });
  for (const enemy of [...run.enemies]) {
    const from = { lane: enemy.lane, ring: enemy.ring };
    enemy.lane = nextLane(enemy);
    enemy.ring--;
    if (enemy.ring > 0) {
      events.push({ type: 'move', id: enemy.id, from, lane: enemy.lane, ring: enemy.ring });
      continue;
    }
    const amount = run.wardReady ? 0 : KINDS[enemy.kind].impact;
    run.wardReady = false;
    run.hull = Math.max(0, run.hull - amount);
    events.push({ type: 'breach', amount, lane: from.lane, ring: from.ring });
    if (enemy.kind === 'crown') {
      enemy.ring = 3;
      enemy.lane = bearing(enemy.lane + 4);
    } else {
      run.enemies.splice(run.enemies.indexOf(enemy), 1);
    }
  }
  if (!run.hull) run.phase = 'lost';
  else arrive(run);
}

export function beamPower(run) {
  return 2 + Number(has(run, 'prism') && run.charge >= 3);
}

export function act(run, action, lane = null) {
  if (run.phase !== 'watch' || !['beam', 'wind', 'bell'].includes(action)) return null;
  if (action === 'beam' && (!Number.isInteger(lane) || lane < 0 || lane > 7)) return null;
  if (action === 'bell' && run.charge < 3) return null;
  const events = [];
  run.turn++;
  run.beats++;
  releaseEcho(run, events);
  if (run.phase === 'won') return events;
  if (action === 'beam') {
    events.push({ type: action, lane });
    const target = targets(run, lane)[0];
    strike(run, target, beamPower(run), 'beam', events);
    if (target) run.charge = Math.min(MAX_CHARGE, run.charge + 1);
    run.echo = lane;
  } else if (action === 'wind') {
    run.charge = Math.min(MAX_CHARGE, run.charge + (has(run, 'coil') ? 3 : 2));
    events.push({ type: action });
  } else {
    run.charge -= 3;
    run.echo = null;
    events.push({ type: action });
    for (const enemy of [...run.enemies]) {
      if (enemy.ring === 3 && !has(run, 'anchor')) continue;
      strike(run, enemy, has(run, 'chime') ? 2 : 1, 'bell', events);
      if (enemy.hp > 0) enemy.ring = Math.min(3, enemy.ring + 1);
    }
  }
  if (run.phase === 'won') return events;
  if (run.turn % 2 === 0) tide(run, events);
  if (run.phase === 'watch' && !run.enemies.length && run.wave === fleetCount(run)) {
    run.phase = 'salvage';
    run.offers = shuffled(run, RELICS.filter(relic => !has(run, relic))).slice(0, 2);
  }
  return events;
}

export function salvage(run, choice) {
  if (run.phase !== 'salvage' || (choice !== 'repair' && !run.offers.includes(choice))) return false;
  if (choice === 'repair' && run.hull === MAX_HULL && run.charge === MAX_CHARGE) return false;
  if (choice === 'repair') {
    run.hull = Math.min(MAX_HULL, run.hull + 3);
    run.charge = Math.min(MAX_CHARGE, run.charge + 1);
  } else {
    run.relics.push(choice);
    if (choice === 'ward') run.hull = Math.min(MAX_HULL, run.hull + 2);
  }
  run.watch++;
  startWatch(run);
  return true;
}

const int = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const relicList = items => Array.isArray(items) && items.length <= RELICS.length &&
  new Set(items).size === items.length && items.every(item => RELICS.includes(item));

export function validRun(run) {
  if (!run || run.version !== 1 || !int(run.seed, 0, 0xffffffff) || !int(run.rng, 0, 0xffffffff) ||
    !int(run.watch, 0, 3) || !['watch', 'salvage', 'won', 'lost'].includes(run.phase) ||
    !int(run.hull, 0, MAX_HULL) || !int(run.charge, 0, MAX_CHARGE) ||
    !int(run.turn, 0, 1000000) || !int(run.beats, run.turn, 1000000) || !int(run.kills, 0, 10000) ||
    !int(run.nextId, 1, 100000) || !int(run.wave, 1, fleetCount(run)) ||
    !(run.echo === null || int(run.echo, 0, 7)) || !relicList(run.relics) || !relicList(run.offers) ||
    typeof run.wardReady !== 'boolean' || typeof run.wickUsed !== 'boolean' ||
    !Array.isArray(run.enemies) || run.enemies.length > 32) return false;
  if ((run.phase === 'lost') !== (run.hull === 0) || (run.phase === 'won' && run.watch !== 3)) return false;
  if (run.phase === 'salvage' && (run.watch === 3 || run.enemies.length || run.offers.length !== 2 ||
      run.wave !== fleetCount(run) || run.offers.some(item => run.relics.includes(item)))) return false;
  if (run.phase !== 'salvage' && run.offers.length) return false;
  if (run.phase === 'watch' && run.watch === 3 && !run.enemies.some(e => e?.kind === 'crown')) return false;
  if (new Set(run.enemies.map(e => e?.id)).size !== run.enemies.length) return false;
  return run.enemies.every(e => e && Object.hasOwn(KINDS, e.kind) && int(e.hp, 1, KINDS[e.kind].hp) &&
    int(e.id, 1, run.nextId - 1) && int(e.lane, 0, 7) && int(e.ring, 1, 3));
}
