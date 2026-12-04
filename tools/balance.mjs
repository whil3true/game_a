import { pathToFileURL } from 'node:url';
import { act, newRun, salvage, validRun, KINDS } from '../src/rules.js';

const impactValue = { wisp: 1, skate: 1.15, shell: 2, crown: 8 };

function position(run) {
  if (run.phase === 'won') return 10000;
  if (run.phase === 'lost') return -10000;
  let value = run.hull * 11 + run.kills * 1.2 + run.charge * .35;
  for (const e of run.enemies) {
    const factor = impactValue[e.kind] / (e.ring + .15);
    value -= factor * (2 + 3 * e.hp / KINDS[e.kind].hp);
    if (e.lane === run.echo) value += factor * .45;
  }
  return value;
}

export function keeper(run) {
  const options = [...new Set(run.enemies.map(e => e.lane))].map(lane => ['beam', lane]);
  options.push(['wind']);
  if (run.charge >= 3) options.push(['bell']);
  let best = -Infinity, choice;
  for (const option of options) {
    const trial = structuredClone(run);
    act(trial, ...option);
    const score = position(trial);
    if (score > best) { best = score; choice = option; }
  }
  return choice;
}

export function play(seed, policy = 'keeper') {
  const run = newRun(seed);
  let mistakes = (seed ^ 0x7ab3) >>> 0;
  while (run.phase === 'watch' || run.phase === 'salvage') {
    if (!validRun(run) || run.beats > 180) throw new Error('Invalid simulation at seed ' + seed);
    if (run.phase === 'salvage') {
      salvage(run, run.hull <= 4 ? 'repair' : run.offers[0]);
      continue;
    }
    mistakes = (Math.imul(mistakes, 1103515245) + 12345) >>> 0;
    let action;
    if (policy === 'idle') action = ['wind'];
    else if (policy === 'novice' && mistakes % 4 === 0) action = ['beam', (mistakes >>> 8) % 8];
    else action = keeper(run);
    act(run, ...action);
  }
  if (!validRun(run)) throw new Error('Invalid ending at seed ' + seed);
  return run;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const count = Number(process.argv[2] || 200);
  for (const policy of ['keeper', 'novice', 'idle']) {
    const ends = Array.from({length: count}, (_, i) => play(i, policy));
    const avg = key => +(ends.reduce((n, r) => n + r[key], 0) / count).toFixed(2);
    console.log(JSON.stringify({ policy, count, wins: ends.filter(r => r.phase === 'won').length,
      averageBeats: avg('beats'), averageHull: avg('hull'), averageKills: avg('kills') }));
  }
}
