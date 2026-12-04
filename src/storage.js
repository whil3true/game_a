import { validRun } from './rules.js';

export const STORAGE_KEY = 'tideglass.keeper.v1';

const count = n => Number.isSafeInteger(n) && n >= 0;
export function readLedger(storage, language, reduced = false) {
  const ledger = { version: 1, settings: { lang: language?.startsWith('ru') ? 'ru' : 'en', volume: 58, muted: false, reduced },
    record: { voyages: 0, wins: 0, best: 0 }, run: null };
  let warning = '';
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { ledger, warning };
    const saved = JSON.parse(raw);
    if (saved?.version !== 1) return { ledger, warning: 'badSave' };
    const s = saved.settings || {};
    if (['ru','en'].includes(s.lang)) ledger.settings.lang = s.lang;
    if (Number.isInteger(s.volume) && s.volume >= 0 && s.volume <= 100) ledger.settings.volume = s.volume;
    for (const k of ['muted','reduced']) if (typeof s[k] === 'boolean') ledger.settings[k] = s[k];
    const rec = saved.record;
    if (rec && count(rec.voyages) && count(rec.wins) && rec.wins <= rec.voyages && count(rec.best) && rec.best <= 4) {
      ledger.record = { voyages: rec.voyages, wins: rec.wins, best: rec.best };
    }
    if (saved.run != null) {
      if (validRun(saved.run)) ledger.run = saved.run;
      else warning = 'badSave';
    }
  } catch (error) { warning = error instanceof SyntaxError ? 'badSave' : 'noStore'; }
  return { ledger, warning };
}

export function saveLedger(storage, ledger) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(ledger));
    return true;
  } catch { return false; }
}
