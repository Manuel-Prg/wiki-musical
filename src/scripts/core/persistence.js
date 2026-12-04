import { S } from './state.js';

const AUTOSAVE_KEY = 'wikiMusicalAutosave_v1';

export function saveAutoSession() {
  try {
    const payload = {
      v: 1,
      theme: S.theme,
      lang: S.lang,
      nt: S.nt,
      name: S.name,
      root: S.root,
      mode: S.mode,
      ts: S.ts,
      tsDen: S.tsDen,
      bpm: S.bpm,
      tuning: S.tuning,
      loops: S.loops,
    };
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function restoreAutoSession() {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return false;

    if (data.theme === 'light' || data.theme === 'dark') S.theme = data.theme;
    if (data.lang === 'es' || data.lang === 'en') S.lang = data.lang;
    if (data.nt === 'do' || data.nt === 'c') S.nt = data.nt;
    if (typeof data.name === 'string' && data.name.trim()) S.name = data.name;
    if (typeof data.root === 'number') S.root = data.root;
    if (typeof data.mode === 'string') S.mode = data.mode;
    if (typeof data.ts === 'number') S.ts = data.ts;
    if (typeof data.tsDen === 'number') S.tsDen = data.tsDen;
    if (typeof data.bpm === 'number') S.bpm = data.bpm;
    if (typeof data.tuning === 'string') S.tuning = data.tuning;
    if (Array.isArray(data.loops) && data.loops.length > 0) {
      S.loops = data.loops;
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function initAutoSave() {
  window.addEventListener('beforeunload', saveAutoSession);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveAutoSession();
  });
  setInterval(saveAutoSession, 15000);
}
