// localStorage that never throws (private windows and sandboxed frames may refuse it).
const mem = new Map();
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return mem.has(k) ? mem.get(k) : null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { mem.set(k, String(v)); return false; } },
};
// True inside an embedding frame (e.g. a sandboxed preview), where downloads and printing are blocked.
export const FRAMED = (() => { try { return window.top !== window.self; } catch { return true; } })();
