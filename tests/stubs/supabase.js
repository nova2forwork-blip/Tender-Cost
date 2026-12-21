// ฐานข้อมูลจำลองในหน่วยความจำ · สวิตช์จำลองปัญหา: __FAIL __FAIL_READ __DENY __DELAY __FAIL_MANY · __remote(key) = อีกเครื่องบันทึก
import { mergeForWrite } from "real-supabase";
const KV = (window.__KV = window.__KV || {});
const clone = (v) => v === undefined ? null : JSON.parse(JSON.stringify(v));
const has = (list, k) => (window[list] || []).includes(k);
const delay = (k) => { const d = (window.__DELAY || {})[k]; return d ? new Promise(r => setTimeout(r, d)) : Promise.resolve(); };
window.__WRITES = [];
export const sgOrThrow = async (k) => { await delay(k); if (has("__FAIL_READ", k)) throw new Error("injected read failure " + k); return clone(KV[k]); };
export const sg = async (k) => { try { return await sgOrThrow(k); } catch { return null; } };
export const sgMany = async (keys) => { await delay("__many"); if (window.__FAIL_MANY) throw new Error("injected many failure"); const o = {}; keys.forEach(k => { if (k in KV) o[k] = clone(KV[k]); }); return o; };
export const ssOrThrow = async (k, v) => { if (has("__FAIL", k)) throw new Error("injected failure " + k); KV[k] = clone(v); window.__WRITES.push(k); };
export const ss = async (k, v) => { try { await ssOrThrow(k, v); } catch { /* ของจริงก็เงียบ */ } };
export const ssMerge = async (k, prev, next, opts = {}) => {
  if (has("__DENY", k)) { const e = new Error("permission denied"); e.code = "42501"; throw e; }
  if (has("__FAIL", k)) throw new Error("injected failure " + k);
  const server = k in KV ? clone(KV[k]) : null;
  let m = server ? mergeForWrite(clone(server), prev, next) : next;
  if (m !== next && opts.normalize) m = opts.normalize(m, server);
  KV[k] = clone(m); window.__WRITES.push(k); return clone(m);
};
export const sdOrThrow = async (k) => { if (has("__FAIL", k)) throw new Error("injected failure " + k); delete KV[k]; };
export const sd = async (k) => { try { await sdOrThrow(k); } catch { /* ของจริงก็เงียบ */ } };
export const loadKvSnapshots = async () => { if (window.__FAIL_SNAP) throw new Error("snap fail"); return []; };
export const restoreKvSnapshot = async () => {};
export const loadKvHistory = async () => [];
export const restoreKvVersion = async () => {};
window.__RT = [];
const chan = { on(_e, _f, cb) { if (cb) window.__RT.push(cb); return chan; }, subscribe() { return chan; } };
window.__remote = (key) => window.__RT.forEach(cb => cb({ new: { key } }));
export const supabase = { channel: () => chan, removeChannel() {}, auth: { onAuthStateChange: (cb) => { window.__authCb = cb; return { data: { subscription: { unsubscribe() {} } } }; } } };
export const recordSeen = async (info) => { const uid = window.__SESSION?.id; if (!uid || window.__DENY_SEEN) return false; KV[`tcs-seen-${uid}`] = { ...info, at: new Date().toISOString() }; window.__WRITES.push(`tcs-seen-${uid}`); return true; };
export const loadSeen = async () => Object.entries(KV).filter(([k]) => k.startsWith("tcs-seen-")).map(([k, v]) => ({ key: k, ...v, updated_at: v.at }));
