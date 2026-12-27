// Watching friends play the skill games live (her ask 10-27: "allow all friends to watch all skill games").
// While someone plays, playing/<id> = { g, name, t } says what they're in. When a friend opens Watch, they add
// watching/<player>/<watcher> (refreshed every 30 s) and only then does the player's device stream: canvas games send a small
// picture ~6 times a second, the dance sends its board. The stream goes to a side table (tables/<code>-live/<id>) so it never
// wakes up everyone else's pages.
import { CONFIG } from './config.js?v=6b0c6791';
import * as store from './store.js?v=6b0c6791';
import { $, esc, num } from './util.js?v=6b0c6791';
import { modal } from './ui.js?v=6b0c6791';

const FRESH = 90e3; const FRAME_MS = 160;
const meId = (table = store.tableCode()) => { try { return localStorage.getItem('dc.me.' + table) || ''; } catch { return ''; } };
const liveUrl = (table, id) => `${CONFIG.firebaseDbUrl.replace(/\/$/, '')}/tables/${encodeURIComponent(table + '-live')}/${encodeURIComponent(id)}.json`;
const party = () => store.get('party') || {};
export const playingNow = (id) => { const p = store.get('playing/' + id); return p && Date.now() - num(p.t) < FRESH ? p : null; };
const watchersOf = (id) => Object.entries(store.get('watching/' + id) || {}).filter(([w, t]) => t && Date.now() - num(t) < FRESH && party()[w]).map(([w]) => party()[w].nickname);

// a page's HTML with each canvas swapped for a small picture of it, so wheels and boards show up for watchers too
function snapshot(el) {
  const cvs = el.querySelectorAll('canvas');
  const copy = el.cloneNode(true); copy.querySelectorAll('.watch-badge,input[type=password],input[type=hidden]').forEach(b => b.remove());
  copy.querySelectorAll('textarea').forEach(b => b.textContent = '');
  copy.querySelectorAll('canvas').forEach((c, i) => {
    const src = cvs[i]; let d = '';
    try { const s = document.createElement('canvas'); const w = Math.min(360, src.width || 1); s.width = w; s.height = Math.round(w * src.height / (src.width || 1)); s.getContext('2d').drawImage(src, 0, 0, s.width, s.height); d = s.toDataURL('image/jpeg', 0.6); } catch { /* tainted canvas: leave it blank */ }
    const img = document.createElement('img'); img.src = d; img.className = c.className; img.style.cssText = c.style.cssText + ';max-width:100%;height:auto'; img.width = src.clientWidth || src.width; c.replaceWith(img);
  });
  return copy.outerHTML;
}

// Remote frames are presentation, never trusted interactive HTML. Keep the same
// local asset paths and visual CSS, but never allow event handlers, URLs outside
// the site's assets, active SVG, forms, or duplicate host element IDs.
const raster = /^data:image\/(?:jpeg|png|gif|webp);base64,[a-z0-9+/=]+$/i;
function safeImage(src) {
  if (typeof src !== 'string' || src.length > 1500000) return false;
  if (raster.test(src)) return true;
  try {
    const url = new URL(src, location.href), base = new URL('assets/', location.href);
    return url.origin === base.origin && url.pathname.startsWith(base.pathname) && !url.search && !url.hash && !/%2f|%5c/i.test(url.pathname);
  } catch { return false; }
}
const htmlTags = new Set('div section article main aside header footer nav span p b strong i em s small h1 h2 h3 h4 h5 h6 br hr img ul ol li table tbody thead tfoot tr th td button input label select option textarea a canvas figure figcaption time details summary dl dt dd progress meter'.split(' '));
const svgTags = new Set('svg g path circle ellipse polygon polyline line rect defs clippath lineargradient radialgradient stop text tspan mask pattern title desc'.split(' '));
const htmlAttrs = new Set('class style title role alt width height colspan rowspan type checked selected disabled readonly placeholder max min step value tabindex open'.split(' '));
const svgAttrs = new Set('class style role viewbox preserveaspectratio width height x y x1 x2 y1 y2 cx cy r rx ry d points transform fill stroke stroke-width stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset fill-opacity stroke-opacity opacity fill-rule clip-rule clip-path mask offset stop-color stop-opacity gradientunits gradienttransform patternunits patterntransform patterncontentunits vector-effect font-size font-weight text-anchor dominant-baseline'.split(' '));
function frameStyles(node, ids) {
  const style = node.style; if (!style) return;
  for (const key of Array.from(style)) {
    let value = style.getPropertyValue(key);
    if (key === 'position' && /^(fixed|sticky)$/i.test(value.trim())) { style.removeProperty(key); continue; }
    if (/\\|expression\s*\(|@import|image-set\s*\(|image\s*\(|paint\s*\(|cross-fade\s*\(|-moz-binding/i.test(value)) { style.removeProperty(key); continue; }
    let bad = false;
    value = value.replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (_, quote, url) => {
      if (url.startsWith('#') && ids.has(url.slice(1))) return 'url(#' + ids.get(url.slice(1)) + ')';
      if (!safeImage(url)) { bad = true; return ''; }
      return 'url("' + url.replace(/["\\]/g, '') + '")';
    });
    if (bad || /url\s*\(/i.test(value) && !/url\(/i.test(value)) style.removeProperty(key);
    else style.setProperty(key, value, style.getPropertyPriority(key));
  }
}
export function safeWatchFrame(html, doc = document) {
  const template = doc.createElement('template');
  if (typeof html !== 'string' || html.length > 2500000) return template.content;
  template.innerHTML = html;
  const nodes = [...template.content.querySelectorAll('*')], ids = new Map(), prefix = 'wf-' + Math.random().toString(36).slice(2) + '-';
  for (const el of nodes) {
    const tag = el.localName.toLowerCase(), svg = el.namespaceURI === 'http://www.w3.org/2000/svg';
    if (!(svg ? svgTags : htmlTags).has(tag)) { el.remove(); continue; }
    const id = el.getAttribute('id');
    if (id) { if (svg && /^[\w-]+$/.test(id)) { if (!ids.has(id)) ids.set(id, prefix + ids.size); el.setAttribute('id', ids.get(id)); } else el.removeAttribute('id'); }
  }
  for (const el of nodes) {
    if (!template.content.contains(el)) continue;
    const tag = el.localName.toLowerCase(), svg = el.namespaceURI === 'http://www.w3.org/2000/svg';
    for (const attr of [...el.attributes]) {
      const k = attr.name.toLowerCase();
      if (k === 'id' && svg) continue;
      if (k === 'src' && tag === 'img' && !svg && safeImage(attr.value)) continue;
      if (/^aria-[a-z-]+$/.test(k)) continue;
      if (!(svg ? svgAttrs : htmlAttrs).has(k) || k === 'value' && tag === 'input' && el.getAttribute('type') === 'password') { el.removeAttribute(attr.name); continue; }
      if (svg && k !== 'style' && /\\/.test(attr.value)) { el.removeAttribute(attr.name); continue; }
      if (svg && k !== 'style' && /url\s*\(/i.test(attr.value)) {
        const m = /^url\(#([\w-]+)\)$/.exec(attr.value.trim());
        if (m && ids.has(m[1])) el.setAttribute(attr.name, 'url(#' + ids.get(m[1]) + ')');
        else el.removeAttribute(attr.name);
      }
    }
    frameStyles(el, ids);
    if (['button','input','select','textarea','option'].includes(tag)) { el.disabled = true; el.tabIndex = -1; }
    if (tag === 'a' || el.hasAttribute('tabindex')) el.tabIndex = -1;
    if (tag === 'textarea') el.textContent = '';
    if (tag === 'input' && /^(password|hidden)$/i.test(el.type)) el.remove();
  }
  return template.content;
}

// every game page (her ask 10-29: "allow friends to watch all games"): streams while the player is on that game's page.
let pageStop = null, activeStop = null;
const streamTails = new Map();
function publish(table, id, body) {
  const url = liveUrl(table, id), prev = streamTails.get(url) || Promise.resolve();
  const next = prev.catch(() => {}).then(() => fetch(url, { method: 'PUT', body: JSON.stringify(body) })).catch(() => {});
  streamTails.set(url, next);
  next.finally(() => { if (streamTails.get(url) === next) streamTails.delete(url); });
  return next;
}
export function watchGamePage(gameId, gameName, main) {
  pageStop?.(); const hash = location.hash, table = store.tableCode();
  pageStop = startBroadcast(gameId, gameName, { el: main, box: main, alive: () => location.hash === hash && store.tableCode() === table });
}
export const stopGamePage = () => { pageStop?.(); pageStop = null; };
export const stopAllBroadcasts = () => { stopGamePage(); activeStop?.(); activeStop = null; };

// Player side. Capture identity and table once; do not follow a table switch.
export function startBroadcast(gameId, gameName, { canvas, el, box, alive }) {
  const table = store.tableCode(), id = meId(table); if (!table || !id || !CONFIG.firebaseDbUrl) return () => {};
  activeStop?.();
  const run = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  let stopped = false, busy = false, lastHTML = '', tick = 0, lastBeat = 0, timer = null;
  const badge = document.createElement('div'); badge.className = 'watch-badge'; badge.hidden = true; box?.prepend(badge);
  const shrink = canvas ? document.createElement('canvas') : null;
  if (shrink) { shrink.width = 480; shrink.height = Math.max(1, Math.round(480 * canvas.height / Math.max(1, canvas.width))); }
  const owns = () => store.tableCode() === table && store.get('playing/' + id)?.run === run;
  const beat = () => { lastBeat = Date.now(); store.set('playing/' + id, { g: gameId, name: gameName, t: lastBeat, run }); };
  const send = body => { busy = true; publish(table, id, { ...body, run }).finally(() => { busy = false; }); };
  const stop = (result) => {
    if (stopped) return; stopped = true; clearTimeout(timer); badge.remove();
    if (activeStop === stop) activeStop = null;
    if (!owns()) return;
    const interested = watchersOf(id).length;
    store.set('playing/' + id, null);
    if (interested) publish(table, id, { g: gameId, name: gameName, run, t: Date.now(), end: true, result: result || '' });
  };
  const loop = () => {
    if (stopped) return;
    if (!owns() || (box && !box.isConnected) || (alive && !alive())) { stop(); return; }
    if (Date.now() - lastBeat > 30e3) beat();
    const who = watchersOf(id);
    if (box && who.length && !badge.isConnected) box.prepend(badge);
    badge.hidden = !who.length; if (who.length) badge.textContent = '👀 Watching you: ' + who.join(', ');
    if (who.length && !busy) {
      try {
        if (canvas) { const q = shrink.getContext('2d'); q.drawImage(canvas, 0, 0, shrink.width, shrink.height); send({ g: gameId, name: gameName, t: Date.now(), kind: 'img', d: shrink.toDataURL('image/jpeg', 0.6) }); }
        else if (el) { const h = snapshot(el); if (h !== lastHTML || ++tick % 20 === 0) { lastHTML = h; send({ g: gameId, name: gameName, t: Date.now(), kind: 'html', d: h }); } }
      } catch { /* a malformed or tainted frame never stops the heartbeat */ }
    }
    timer = setTimeout(loop, FRAME_MS);
  };
  activeStop = stop; beat(); loop();
  return stop;
}

// Watcher side: only the current table's game is displayed. Invalid streams are ignored.
export function openWatch(playerId) {
  const table = store.tableCode(), me = meId(table), who = party()[playerId]; if (!who || !me || !table || !CONFIG.firebaseDbUrl) return;
  const p = playingNow(playerId);
  const box = modal('<h2>👀 Watching ' + esc(who.nickname) + '</h2><p class="small muted" id="wsub">' + (p ? 'Playing <b>' + esc(p.name) + '</b>' : 'Waiting for them to start a game…') + '</p><div class="watch-view" id="wview"><p class="muted">Connecting…</p></div>');
  box.classList.add('watch-sheet');
  const view = $('#wview', box), sub = $('#wsub', box);
  let closed = false, img = null, hbT, es, unsub = () => {};
  const hb = () => { if (store.tableCode() !== table || !box.isConnected) { done(); return; } store.set('watching/' + playerId + '/' + me, Date.now()); };
  const done = () => {
    if (closed) return; closed = true; es?.close(); clearInterval(hbT); unsub();
    if (store.tableCode() === table) store.set('watching/' + playerId + '/' + me, null);
    window.removeEventListener('modalclosed', done);
  };
  hb(); hbT = setInterval(hb, 30e3);
  es = new EventSource(liveUrl(table, playerId));
  unsub = store.subscribe(() => { if (store.tableCode() !== table) done(); });
  const show = v => {
    if (closed || store.tableCode() !== table || !box.isConnected || !v || typeof v !== 'object') return;
    const age = Date.now() - Number(v.t); if (!Number.isFinite(age) || age < -FRESH || age > 5 * 60e3) return;
    const now = playingNow(playerId);
    if (now?.run && now.run !== v.run) return;
    sub.textContent = 'Playing ' + String(v.name || 'a game').slice(0, 160);
    if (v.end) { view.innerHTML = '<p class="watch-end"><b>' + esc(who.nickname) + '’s game is over.</b>' + (v.result ? ' ' + esc(String(v.result).slice(0, 500)) : '') + '</p><p class="small muted">Stay here to watch their next game.</p>'; img = null; return; }
    if (v.kind === 'img' && safeImage(v.d) && raster.test(v.d)) {
      if (!img) { view.innerHTML = '<img class="watch-frame" alt="">'; img = $('img', view); } img.src = v.d;
    } else if (v.kind === 'html' && typeof v.d === 'string' && v.d.length <= 2500000) {
      img = null; const frame = document.createElement('div'); frame.className = 'watch-html'; frame.inert = true; frame.style.cssText = 'contain:layout paint;position:relative;overflow:hidden;pointer-events:none'; frame.append(safeWatchFrame(v.d)); view.replaceChildren(frame);
    }
  };
  let cur = null;
  const keys = new Set(['g','name','t','kind','d','end','result','run']);
  const receive = (e, patch) => {
    if (closed || store.tableCode() !== table) return;
    try {
      const { path, data } = JSON.parse(e.data);
      if (path === '/' && !patch) cur = data && typeof data === 'object' ? Object.fromEntries(Object.entries(data).filter(([k])=>keys.has(k))) : null;
      else if (path === '/' && patch && data && typeof data === 'object') cur = { ...(cur || {}), ...Object.fromEntries(Object.entries(data).filter(([k])=>keys.has(k))) };
      else if (typeof path === 'string' && keys.has(path.slice(1)) && cur && !patch) cur = { ...cur, [path.slice(1)]: data };
      else return;
      show(cur);
    } catch { /* malformed or hostile event; don't close the watch session */ }
  };
  es.addEventListener('put', e => receive(e, false)); es.addEventListener('patch', e => receive(e, true));
  window.addEventListener('modalclosed', done);
}
