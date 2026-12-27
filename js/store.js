// Table state: everything the table tracks (party, guild, missions, bag, combat, log).
// Saved on this device; when a Firebase Realtime Database URL is set in config.js the same
// tree is shared live with everyone at the table (REST + server-sent events, no SDK).
// GM-only data is encrypted with the GM passcode before it is stored anywhere.
import { CONFIG } from './config.js?v=6b0c6791';
import { uid } from './util.js?v=6b0c6791';

const LS = 'dc.table.';
const listeners = new Set();
let tree = {};
let code = '';
let remote = null;      // EventSource when shared
let gmKey = null;       // CryptoKey while the GM view is unlocked
let gm = null;          // decrypted GM data
let tableEpoch = 0;     // invalidates work started for a previous table
let gmEpoch = 0;        // invalidates an unlock or decrypt after lock/switch
export const status = { mode: 'local', connected: false, error: '' };

export const tableCode = () => code;
const safeKey = k => k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
const pathParts = path => {
  if (typeof path !== 'string') return null;
  const parts = path.split('/').filter(Boolean);
  return parts.every(safeKey) ? parts : null;
};
const own = (obj, key) => obj != null && Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : undefined;
const getRaw = (path) => pathParts(path)?.reduce(own, tree);
// the whole party never includes nameless leftovers (see ghostWrite below), so no page shows a blank character
export const get = (path) => {
  const v = getRaw(path);
  if (typeof path !== 'string' || path.replace(/^\/+|\/+$/g, '') !== 'party' || !v || typeof v !== 'object') return v;
  return Object.fromEntries(Object.entries(v).filter(([k, c]) => k !== 'undefined' && c && c.nickname));
};
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });

function setIn(obj, parts, value) {
  if (!parts.length) return value;
  const [k, ...rest] = parts;
  const base = obj && typeof obj === 'object' ? { ...obj } : {};
  const v = setIn(own(base, k), rest, value);
  if (v === null || v === undefined) delete base[k]; else base[k] = v;
  return base;
}

function persist() { try { localStorage.setItem(LS + code, JSON.stringify(tree)); } catch { /* storage full or blocked */ } }

const dbUrl = (path) => `${CONFIG.firebaseDbUrl.replace(/\/$/, '')}/tables/${encodeURIComponent(code)}${path ? '/' + path : ''}.json`;

// Saves to the shared table never get lost on a weak phone signal: a save that fails is tried again
// (every few seconds, and as soon as the signal or the app comes back) until it lands, unless a
// newer save of the same spot replaced it first.
// Keep accepted writes in order for each table: a slower earlier request must not
// commit after a newer request, and a failed parent write must precede later child writes.
// Independent tables have independent queues. No live test writes are needed to exercise this.
const queues = new Map();
const queueFor = table => {
  if (!queues.has(table)) queues.set(table, { jobs: [], busy: false, timer: null, wait: 2000, failed: false, denied: new Set() });
  return queues.get(table);
};
const queueError = table => {
  const q = queues.get(table);
  return q?.denied.size ? 'The shared table would not take that change.' : q?.failed ? 'Saving… waiting for a connection.' : '';
};
const updateError = table => {
  if (table !== code) return;
  const error = queueError(table);
  if (error !== status.error) { status.error = error; emit(); }
};
function send(method, path, body) {
  const q = queueFor(code);
  // Timestamp writes describe the latest state; replace a waiting timestamp at the end
  // rather than sending every superseded timestamp when the connection is weak.
  const job = { url: dbUrl(path), path, method, body: JSON.stringify(body), table: code };
  const tail = q.jobs.at(-1);
  if (path === 'updated' && tail?.path === 'updated' && !(q.busy && q.jobs.length === 1)) q.jobs[q.jobs.length - 1] = job;
  else q.jobs.push(job);
  drain(code);
}
function drain(table) {
  const q = queues.get(table);
  if (!q || q.busy || q.timer || !q.jobs.length) return;
  const job = q.jobs[0]; q.busy = true;
  Promise.resolve().then(() => fetch(job.url, { method: job.method, body: job.body })).then(res => {
    if (!res.ok && (res.status >= 500 || res.status === 429 || res.status === 408)) throw new Error('server');
    q.jobs.shift(); q.busy = false; q.failed = false; q.wait = 2000;
    const paths = job.method === 'PATCH' ? Object.keys(JSON.parse(job.body)).map(k => (job.path ? job.path + '/' : '') + k) : [job.path];
    if (!res.ok) paths.forEach(p => q.denied.add(p));
    else for (const p of paths) for (const denied of [...q.denied]) if (!p || denied === p || denied.startsWith(p + '/')) q.denied.delete(denied);
    updateError(table);
    drain(table);
  }).catch(() => {
    q.busy = false; q.failed = true; updateError(table);
    q.timer = setTimeout(() => { q.timer = null; drain(table); }, q.wait);
    q.wait = Math.min(q.wait * 2, 30000);
  });
}
function flushRetries() {
  for (const [table, q] of queues) {
    if (q.timer) { clearTimeout(q.timer); q.timer = null; }
    drain(table);
  }
}
function overlayPending(root) {
  // A remote echo or reconnect can arrive before our newest accepted write is acknowledged.
  // Keep local optimistic fields while the ordered queue drains; don't overwrite other fields.
  for (const job of queues.get(code)?.jobs || []) {
    const parts = pathParts(job.path); if (!parts) continue;
    const body = JSON.parse(job.body);
    if (job.method === 'PATCH') {
      for (const [k, v] of Object.entries(body)) {
        const sub = pathParts(k); if (sub?.length) root = setIn(root, [...parts, ...sub], v);
      }
    } else root = setIn(root, parts, body);
  }
  return root || {};
}

// her report 11-08: nameless "ghost" characters showed as blank cards (bases, Mess Hall). Causes: a late write into a deleted
// character (party/<id>/field recreated a stub) and writes to party/undefined. Character fields can only be written while that
// character exists; a whole character is only saved with a name.
function ghostWrite(path, value) {
  const m = /^party\/([^/]+)(\/.+)?$/.exec(path.split('/').filter(Boolean).join('/')); if (!m) return false;
  if (m[1] === 'undefined' || m[1] === 'null') return true;
  if (m[2]) return !get('party/' + m[1]);
  return value != null && typeof value === 'object' && !value.nickname;
}
export function set(path, value) {
  const parts = pathParts(path); if (!parts) return;
  if (ghostWrite(path, value)) { console.warn('skipped write to a missing character:', path); return; }
  tree = setIn(tree, parts, value);
  tree.updated = Date.now();
  persist(); emit(); bc?.postMessage({ code, path, value });
  if (status.mode === 'shared') {
    send('PUT', path, value ?? null);
    send('PUT', 'updated', tree.updated);
  }
}
// update() saves only the fields that changed (a PATCH), so two devices editing the same character
// (HP on one, status on another) can't put back each other's old values.
const plain = (v) => v && typeof v === 'object' && !Array.isArray(v);
function diffInto(a, b, pre, out) {
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!pathParts(k)) continue;
    const before = own(a, k), after = own(b, k);
    if (plain(before) && plain(after)) diffInto(before, after, pre + k + '/', out);
    else if (JSON.stringify(before ?? null) !== JSON.stringify(after ?? null)) out[pre + k] = after ?? null;
  }
  return out;
}
export function update(path, fn) {
  const parts = pathParts(path); if (!parts) return;
  const before = get(path) ?? null;
  const after = fn(structuredClone(before));
  if (!plain(before) || !plain(after)) return set(path, after);
  const diff = diffInto(before, after, '', {});
  if (!Object.keys(diff).length) return;
  tree = setIn(tree, parts, after);
  tree.updated = Date.now();
  persist(); emit(); bc?.postMessage({ code, path, value: diff, patch: true });
  if (status.mode === 'shared') {
    send('PATCH', path, diff);
    send('PUT', 'updated', tree.updated);
  }
}

// Time-ordered id so log/roll entries sort naturally.
export const tid = () => Date.now().toString(36).padStart(9, '0') + uid().slice(0, 4);

export function pushLimited(path, entry, keep = 60) {
  const id = tid(); const keys = [...Object.keys(get(path) || {}), id].sort();
  // Each append has its own path, so two friends writing chat or log entries at once
  // cannot erase one another by saving an old copy of the whole log.
  set(path + '/' + id, entry);
  keys.slice(0, Math.max(0, keys.length - keep)).forEach(k => set(path + '/' + k, null));
}

// Same-browser tabs stay in step.
const bc = 'BroadcastChannel' in window ? new BroadcastChannel('dc-table') : null;
if (bc) bc.onmessage = (e) => {
  if (e.data?.code !== code) return;
  const parts = pathParts(e.data.path); if (!parts) return;
  if (e.data.patch && plain(e.data.value)) {
    for (const [k, value] of Object.entries(e.data.value)) { const sub = pathParts(k); if (sub?.length) tree = setIn(tree, [...parts, ...sub], value); }
  } else tree = setIn(tree, parts, e.data.value);
  tree = overlayPending(tree); persist(); emit();
};

// Resolves once the shared table's first full copy has arrived: 'empty' (a brand-new table) or 'data'.
let loadedRes = null; let loadedP = Promise.resolve('local');
export const whenLoaded = () => loadedP;

export async function open(tableCode) {
  // Finish encrypting any accepted GM edits before changing the table identity.
  const epoch = ++tableEpoch;
  ++gmEpoch;
  gmKey = null; gm = null;
  remote?.close(); remote = null;
  status.connected = false;
  await gmSaveChain;
  if (epoch !== tableEpoch) return;
  code = tableCode;
  status.connected = false;
  status.error = queueError(code);
  firstRemote = true;
  loadedP = new Promise((r) => { loadedRes = r; });
  remote?.close(); remote = null;
  try { tree = JSON.parse(localStorage.getItem(LS + code) || '{}'); } catch { tree = {}; }
  gm = null; gmKey = null;
  if (CONFIG.firebaseDbUrl) {
    status.mode = 'shared';
    connect();
  } else {
    status.mode = 'local';
    loadedRes('local');
  }
  emit();
}

// The live link to the shared table. Phones quietly drop it while the app sits in the background,
// so it is reopened (with a fresh full copy) when the app comes back, the signal returns, or it closes.
let hiddenAt = 0;
function connect() {
  remote?.close();
  const es = remote = new EventSource(dbUrl(''));
  const receive = (e, patch) => {
    if (remote !== es) return;
    let payload;
    try { payload = JSON.parse(e.data, (k, v) => safeKey(k) ? v : undefined); }
    catch { return; }
    applyRemote(payload, patch);
  };
  es.addEventListener('put', (e) => receive(e, false));
  es.addEventListener('patch', (e) => receive(e, true));
  es.onopen = () => { if (remote !== es) return; status.connected = true; status.error = queueError(code); emit(); flushRetries(); };
  es.onerror = () => { if (remote !== es) return; status.connected = false; emit(); if (es.readyState === 2 && remote === es) setTimeout(() => remote === es && connect(), 3000); };
}
const revive = () => { if (status.mode !== 'shared' || !code) return; flushRetries(); if (!status.connected || remote?.readyState !== 1 || (hiddenAt && Date.now() - hiddenAt > 20e3)) connect(); hiddenAt = 0; };
addEventListener('online', revive);
document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else revive(); });

let firstRemote = true;
function applyRemote(payload, patch) {
  if (!payload || !Object.prototype.hasOwnProperty.call(payload, 'data')) return;
  const { path, data } = payload;
  const parts = pathParts(path); if (!parts || (patch && !plain(data))) return;
  if (!parts.length && firstRemote) {
    firstRemote = false;
    loadedRes?.(data == null ? 'empty' : 'data');
    // Empty shared table: upload what this device already has.
    if (data == null && Object.keys(tree).length) { send('PUT', '', tree); return; }
  }
  if (patch) {
    for (const [k, v] of Object.entries(data)) {
      const sub = pathParts(k);
      if (sub?.length) tree = setIn(tree, [...parts, ...sub], v);
    }
  } else tree = setIn(tree, parts, data);
  tree = overlayPending(tree);
  persist();
  if (gmKey && (parts[0] === 'gmEnc' || !parts.length)) loadGm().then(emit).catch(() => { /* keep the last unlocked snapshot if a remote box cannot be decrypted */ }); else emit();
}

export function exportJSON() { return JSON.stringify({ app: 'dungeoncrawling', code, saved: Date.now(), tree }, null, 1); }
export function importJSON(text) {
  const j = JSON.parse(text);
  if (!j || !j.tree) throw new Error('Not a table save file');
  tree = j.tree; persist();
  if (status.mode === 'shared') send('PUT', '', tree);
  if (gmKey) loadGm(); emit();
}

// ---------------------------------------------------------------- GM data (encrypted)
const te = new TextEncoder(); const td = new TextDecoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function keyFor(pass) {
  const base = await crypto.subtle.importKey('raw', te.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: te.encode('voice-of-the-forest-gm'), iterations: 150000, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function enc(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj)));
  return { iv: b64(iv), ct: b64(ct) };
}
async function dec(key, box) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct));
  return JSON.parse(td.decode(pt));
}
async function loadGm() {
  const key = gmKey, epoch = gmEpoch, box = get('gmEnc');
  if (!key) return;
  const value = box ? await dec(key, box) : {};
  if (key === gmKey && epoch === gmEpoch && box === get('gmEnc')) gm = value;
}

export const gmExists = () => !!get('gmEnc');
export const gmUnlocked = () => !!gmKey;
export const gmData = () => gm;

export async function gmUnlock(pass, remember) {
  const table = code, epoch = ++gmEpoch;
  await gmSaveChain;
  const key = await keyFor(pass);
  if (table !== code || epoch !== gmEpoch) throw new Error('Table changed. Open the GM screen again.');
  const box = get('gmEnc');
  let value, created;
  if (box) { try { value = await dec(key, box); } catch { throw new Error('Wrong GM passcode'); } }
  else { value = {}; created = await enc(key, value); }
  if (table !== code || epoch !== gmEpoch || box !== get('gmEnc')) throw new Error('Table changed. Open the GM screen again.');
  gm = value; gmKey = key;
  if (created) set('gmEnc', created);
  try { if (remember) localStorage.setItem('dc.gmpass.' + code, pass); } catch { /* ignore */ }
  emit();
}
export async function gmTryRemembered() {
  let p = null; try { p = localStorage.getItem('dc.gmpass.' + code); } catch { /* ignore */ }
  if (p && gmExists()) { try { await gmUnlock(p); return true; } catch { /* stale */ } }
  return false;
}
export function gmLock() { ++gmEpoch; gmKey = null; gm = null; try { localStorage.removeItem('dc.gmpass.' + code); } catch { /* ignore */ } emit(); }

let gmSaveChain = Promise.resolve();
export function gmSet(key, value) {
  if (!gmKey) return;
  gm = { ...gm, [key]: value };
  const snapshot = gm, keyForSave = gmKey, table = code;
  ++gmEpoch;
  emit();
  gmSaveChain = gmSaveChain.then(async () => {
    // A lock removes the UI's key, not the key for a save the GM already accepted.
    const box = await enc(keyForSave, snapshot);
    if (code === table) set('gmEnc', box);
  }).catch(() => {
    if (code === table) { status.error = 'Could not save GM notes. Please try again.'; emit(); }
  });
}
export const gmUpdate = (key, fn) => gmSet(key, fn(structuredClone(gm?.[key] ?? null)));
