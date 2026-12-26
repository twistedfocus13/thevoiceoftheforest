// Friend Zone camp scene (her asks 10-29: see the camp's Pokémon roaming and interacting, make it work like the Cube
// World toy, and for Woodland Base a big guild square with the camp squares attached, each a piece of her camp map).
// Every spot is its own little room. Each Pokémon lives in its home room and potters about there; now and then one
// walks through to a room that touches its own to visit a neighbour: they meet, chat (bubbles), hop, and the visitor
// wanders home again. Tap one to see its name.
// Layouts: a camp with a map (MAPS below) is a grid of squares cut from that map (guild in the middle, 2x2); any other
// camp is a row of cube rooms you swipe through.
// Sprites are the PMD Explorers-style walk animations from SpriteCollab (by Pokédex number, looked up in the Index).
import { loadIndex } from './effects.js?v=6b0c6791';
import { esc } from './util.js?v=6b0c6791';
import { currentWeather, wxFxHTML } from './weather.js?v=6b0c6791';
import { groundBounds, groundPoint, stepProgress, poseTop, depthFor, frameStops, canopyRoom, canopyPoints, nearestPoint, canopyRoute, fitMapCell } from './scene-motion.js?v=20261226';

const RAW = 'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite/';
const ROW = { down: 0, right: 2, up: 4, left: 6 };
// Woodland Base: keep the canopy square as the dominant focal point. The guild
// and chapter entrances frame it, with compact service and habitat cards on each side.
// [key, picture, row, column, span (or [width,height]), optional label]
const WB = 'assets/friendzone/woodland_';
export const MAPS = {
  'woodland-base': [
    ['chapter-5-7-8', WB + 'band_l.jpg', 0, 0, 1.25], ['gravity-falls-guild', WB + 'guild.jpg', 0, 1.25, [2.5,1.25]], ['my-base', WB + 'band_r.jpg', 0, 3.75, 1.25],
    ['chapter-3-4-9', WB + 'c_tl.jpg', 1.25, 0], ['camp', WB + 'camp.jpg', 1.25, 1, 3, 'Woodland Base'], ['cafe', WB + 'c_tr.jpg', 1.25, 4, 1, 'Shelter Patch-Up'],
    ['fernshade-camp', WB + 'fernshade.jpg', 2.25, 0], ['staff', WB + 'staff.jpg', 2.25, 4],
    ['mossy-hollow', WB + 'mossy.jpg', 3.25, 0], ['miltankshake', WB + 'miltankshack.jpg', 3.25, 4, 1, 'Miltankshack'],
    ['acorn-grove', WB + 'acorn.jpg', 4.25, 0, [1.5,.75]], ['hearthstone-circle', WB + 'hearth.jpg', 4.25, 1.5, [2,.75]], ['watcher-s-grove', WB + 'watcher.jpg', 4.25, 3.5, [1.5,.75]],
    ['chapter-2', WB + 'c_bl.jpg', 5, 0, [1.5,.75]], ['mushroom-rest', WB + 'mushroom.jpg', 5, 1.5, [2,.75]], ['chapter-6', WB + 'c_br.jpg', 5, 3.5, [1.5,.75]],
  ],
};
// Autumn event stays a full-width row under the redesigned map.
export const FALL_ON = () => [8, 9, 10].includes(new Date().getMonth()) || /[?&]fall=1/.test(location.search);
if (FALL_ON()) MAPS['woodland-base'].push(['harvest-clearing', 'assets/fall/clearing_sq.png', 5.75, 0, [5, 1.25], 'Harvest Feast']);
// her ask 11-01: 'my-base' (the forest square right of the Guild) is each player's own base from Beginner rank (mybase.js)
// a square that zooms in to a different picture than the one on the map
export const ZOOM_PICS = { 'gravity-falls-guild': WB + 'guild_inside.jpg' };
const animCache = new Map();
const poseStyles = new Map();
// Respect the actual SpriteCollab frame holds, rather than playing every pose for the same duration.
function poseTiming(a) {
  if (!a?.durs?.length || a.durs.length !== a.n) return ['fzs-walk', `steps(${a?.n || 1})`];
  const key = a.durs.join(','); if (poseStyles.has(key)) return poseStyles.get(key);
  const name = 'world-pose-' + poseStyles.size;
  const frames = frameStops(a.durs).map(({offset,frame}) => `${(offset*100).toFixed(4)}%{background-position-x:calc(var(--fw) * ${-frame});}`).join('');
  const style = document.createElement('style');
  style.textContent = `@keyframes ${name}{${frames}100%{background-position-x:calc(var(--fw) * ${-(a.n-1)});}}`;
  document.head.append(style);
  const result = [name,'step-end']; poseStyles.set(key,result); return result;
}
// her ask 10-29 'can Diglett come out of the ground more often': Diglett and Dugtrio, whose walk is underground
const DIGGERS = new Set(['0050', '0051']);
// the Walk animation's frame size and timing for one species (from its AnimData.xml)
function walkData(dex) {
  if (!animCache.has(dex)) animCache.set(dex, fetch(`${RAW}${dex}/AnimData.xml`).then((r) => (r.ok ? r.text() : '')).then((x) => {
    const anims = [...x.matchAll(/<Anim>([\s\S]*?)<\/Anim>/g)].map((m) => m[1]);
    const read = (name) => { const an = anims.find((a) => a.includes(`<Name>${name}</Name>`)); if (!an) return null;
      const num = (tag) => Number((an.match(new RegExp(`<${tag}>(\\d+)</${tag}>`)) || [])[1]);
      const durs = [...an.matchAll(/<Duration>(\d+)<\/Duration>/g)].map((m) => Number(m[1]));
      const w = num('FrameWidth'), h = num('FrameHeight');
      if (!w || !h) return null;
      return { w, h, n: durs.length || 1, durs, ms: Math.max(300, durs.reduce((s, d) => s + d, 0) * 1000 / 60), foot: 0, rows: 8 }; };
    const a = read('Walk'); if (!a) return null;
    // a Pokémon that walks underground (Diglett's walk is just a dirt mound) shows its Idle picture, out of the ground, when it stops
    const idle = read('Idle');
    const sleep = read('Sleep');   // her ask 11-01: napping on a bed at your base
    return Promise.all([footRoom(dex, a), idle && footRoom(dex, idle, 'Idle')]).then(([walkInfo, idleInfo]) => ({ ...a, ...(walkInfo || {}), idle: idle && idleInfo ? { ...idle, ...idleInfo } : null, sleep, digger: DIGGERS.has(dex.slice(0, 4)) }));
  }).catch(() => null));
  return animCache.get(dex);
}
// empty pixel rows under the feet in the facing-down walk frames (her ask 10-29: name plates sit right under the Pokémon,
// not under its padded frame); 0 if the picture can't be read
function footRoom(dex, a, anim = 'Walk') {
  return new Promise((ok) => {
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onerror = () => ok(null);
    img.onload = () => { try {
      const rows = Math.max(1, Math.floor(img.naturalHeight / a.h));
      const c = document.createElement('canvas'); c.width = a.w * a.n; c.height = a.h; const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, a.w * a.n, a.h, 0, 0, a.w * a.n, a.h); const d = g.getImageData(0, 0, c.width, c.height).data;
      for (let y = a.h - 1; y >= 0; y--) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) return ok({foot:a.h - 1 - y,rows});
      ok({foot:0,rows}); } catch { ok({foot:0,rows:8}); } };
    img.src = `${RAW}${dex}/${anim}-Anim.png`;
  });
}
// "Bramble the Scolipede" -> Scolipede; "Nidorino" -> Nidorino
function speciesIn(ix, name) {
  const direct = ix.byName.get(String(name).toLowerCase());
  if (direct?.kind === 'Species') return direct;
  const words = String(name).replace(/[^\w\s'-]/g, ' ').split(/\s+/).filter(Boolean);
  for (let i = words.length - 1; i >= 0; i--) { const e = ix.byName.get(words[i].toLowerCase()); if (e?.kind === 'Species') return e; }
  return null;
}
// one Pokémon's walk sprite by species name (her ask 10-29: the player's character joins the nursery walk);
// null if it isn't in the Index or SpriteCollab has no walk for it. face = which way it looks; stand = a digger shows
// its Idle picture (out of the ground) instead of its underground walk.
export async function walkSprite(name, S = 2, face = 'right', stand = false, shiny = false) {
  const ix = await loadIndex(); const e = speciesIn(ix, name); const dex = e && (String(e.aka || '').match(/#(\d+)/) || [])[1]; if (!dex) return null;
  let d4 = dex.padStart(4, '0'); let a = shiny ? await walkData(d4 + '/0000/0001') : null; if (a) d4 += '/0000/0001'; else a = await walkData(d4); if (!a) return null;
  const p = stand && a.idle ? a.idle : a; const file = p === a ? 'Walk' : 'Idle';
  return { a: p, html: `<div class="fzs-spr" style="width:${p.w * S}px;height:${p.h * S}px;background-image:url(${RAW}${d4}/${file}-Anim.png);background-size:${p.w * p.n * S}px ${p.h * (p.rows || 8) * S}px;--fw:${p.w * S}px;--n:${p.n};--ms:${p.ms}ms;background-position-y:-${(p.rows === 1 ? 0 : Math.floor(ROW[face] * (p.rows || 8) / 8)) * p.h * S}px;margin-bottom:-${p.foot * S}px"></div>` };
}
// dawn / day / dusk / night, the same hours as the nursery
const tod = (d = new Date()) => { const m = d.getHours() * 60 + d.getMinutes(); return m >= 19 * 60 + 30 || m < 6 * 60 ? 'night' : m < 8 * 60 ? 'dawn' : m < 17 * 60 ? 'day' : 'dusk'; };
// a tint for the time of day and the weather's rain, snow, sun rays... laid over a scene; refreshed every few minutes
function skyFx(strip) {
  if (!strip) return;
  const paint = () => {
    if (!strip.isConnected) { clearInterval(timer); return; }
    const key = currentWeather().key; const t = tod(); const was = strip.querySelector(':scope > .fz-sky');
    if (was && was.dataset.k === key + t) return;
    was?.remove();
    strip.insertAdjacentHTML('beforeend', `<div class="fz-sky tod-${t}" data-k="${key + t}" aria-hidden="true">${wxFxHTML(key)}</div>`);
  };
  const timer = setInterval(paint, 5 * 60e3); paint();
}
const SAYS = ['💕', '♪', '❗', '💬', '✨', '😊', '🍎', '💤'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// mount into `box`; cubes = [{ key, name, mons: [{ name, label }] }]; mapId = a MAPS entry to lay the rooms out on;
// solo = a picture: one big room of that picture (the zoomed-in square) holding cubes[0]'s Pokémon
export async function mountFzScene(box, cubes, mapId = '', solo = '') {
  // The box may be reused while a previous asynchronous sprite load is still finishing.
  const loadId = String(Number(box.dataset.sceneLoad || 0) + 1);
  box.dataset.sceneLoad = loadId; box.classList.add('loading'); box.setAttribute('aria-busy','true');
  box.innerHTML = '<div class="fzs-loading" role="status"><span class="fzs-loading-lantern">✦</span><b>Waking the camp…</b><span class="fzs-loading-track"><i></i></span></div>';
  const active = () => box.isConnected && box.dataset.sceneLoad === loadId;
  let ix;
  try { ix = await loadIndex(); } catch { if(active()){box.classList.remove('loading');box.removeAttribute('aria-busy');box.innerHTML='<p class="fzs-unavailable">The camp art is temporarily unavailable. You can still use the area controls below.</p>';} return; }
  if (!active()) return;
  const withMons = async (c) => {
    const mons = [], limit=c.max||5;
    const getMon = async m => {
      const e=speciesIn(ix,m.name), dex=m.dex||(e&&(String(e.aka||'').match(/#(\d+)/)||[])[1]);
      if(!dex)return null;
      let d4=dex.padStart(4,'0'), a=m.shiny?await walkData(d4+'/0000/0001'):null;
      if(a)d4+='/0000/0001';else a=await walkData(d4);
      return a?{...m,d4,a}:null;
    };
    // Three independent assets at a time. Maintain the original party order and cap.
    for(let i=0;i<c.mons.length && mons.length<limit && active();i+=3){
      const batch=await Promise.all(c.mons.slice(i,i+3).map(getMon));
      if(!active())return mons;
      for(const m of batch)if(m && mons.length<limit)mons.push(m);
    }
    return mons;
  };
  const map = MAPS[mapId]; let rooms; let W; let H; let S;
  if (solo) { // one big square, the width of the box
    const size = box.clientWidth || 340; S = size >= 600 ? 2.5 : size >= 330 ? 2 : 1.5; W = size; H = size;   // her ask 10-29: smaller sprites in the zoomed-in window
    rooms = [{ key: cubes[0].key, name: '', img: solo, x: 0, y: 0, w: size, h: size, floor: cubes[0].floor, mons: await withMons(cubes[0]) }];
    if (!active()) return;
  } else if (map) { // fit the entire map, including both side strips
    const tvBox = box.classList.contains('tv-fz') ? box : box.closest('.tv-fz');
    const fixedTV = !!tvBox && matchMedia('(min-width: 1001px)').matches;
    const rowsN = Math.max(...map.map(([, , r, , span = 1]) => r + (Array.isArray(span) ? span[1] : span)));
    const colsN = Math.max(...map.map(([, , , c, span = 1]) => c + (Array.isArray(span) ? span[0] : span)));
    const cell = fitMapCell(tvBox?.clientWidth || box.clientWidth || 380,
      fixedTV && tvBox.clientHeight > 14 ? tvBox.clientHeight : tvBox ? Math.max(160, window.innerHeight - 128) : Infinity, rowsN, tvBox ? Infinity : 270, colsN);
    const cellH = cell; // never crop/stretch the center illustration or its ground path
    S = Math.min(cell, cellH) < 120 ? 1.5 : 2;
    rooms = [];
    for (const [key, img, r, c, span = 1, label] of map) {
      const cube = cubes.find((x) => x.key === key); const [sw, sh] = Array.isArray(span) ? span : [span, span];
      rooms.push({ key, name: label || cube?.name || '', img, locked: !!cube?.locked, x: Math.round(c * cell), y: Math.round(r * cellH), w: Math.round((c + sw) * cell) - Math.round(c * cell), h: Math.round((r + sh) * cellH) - Math.round(r * cellH), mons: cube ? await withMons(cube) : [] });
      if (!active()) return;
    }
    W = Math.round(colsN * cell); H = Math.max(...rooms.map((x) => x.y + x.h));
  } else { // a row of cube rooms
    S = 2; rooms = []; let i = 0;
    for (const c of cubes) { const mons = await withMons(c); if (!active()) return; if (mons.length) rooms.push({ key: c.key, name: c.name, x: i++ * 190, y: 0, w: 186, h: 196, mons }); }
    if (!rooms.length) { box.remove(); return; }
    W = rooms.length * 190; H = 200;
  }
  if(!active()) return;
  box.classList.remove('loading'); box.removeAttribute('aria-busy');
  box.innerHTML = `<div class="fzs-strip ${map ? 'fzs-map' : ''}" style="width:${W}px;height:${H}px">${rooms.map((r) => `<div class="fzs-cube ${r.img ? 'pic' : ''} ${r.name ? 'has-info' : ''} ${r.locked ? 'locked' : ''}" data-key="${esc(r.key || '')}" style="left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;${r.img ? `background-image:url(${r.img}?v=6b0c6791)` : ''}">${r.locked ? '<span class="fzs-lock" role="img" aria-label="Locked"><svg viewBox="0 0 32 38" aria-hidden="true"><path d="M6 15V11a10 10 0 0 1 20 0v4" fill="none" stroke="#e7ce90" stroke-width="4"/><rect x="2" y="14" width="28" height="22" rx="5" fill="#ad8050" stroke="#e7ce90" stroke-width="1.5"/><path d="M16 21a4 4 0 0 0-2 7v4h4v-4a4 4 0 0 0-2-7" fill="#483321"/></svg></span>' : ''}${r.name ? `<span class="fzs-cube-nm${!/\s/.test(r.name) && r.name.length > 9 ? ' nm-long' : ''}">${esc(r.name)}</span>` : ''}</div>`).join('')}</div>`;
  box.classList.add('ready', solo ? 'solo' : map ? 'map' : 'row'); box.style.setProperty('--fzh', H + 14 + 'px');
  const strip = box.firstChild;
  // If surrounding cards or the viewport change while sprites are loading, re-fit
  // the complete strip without resetting actors, hitboxes or the current room.
  // CSS zoom scales the actual layout and hit targets along with its artwork.
  let fitObserver;
  if (map) {
    const panel = box.closest('.tv-fz');
    const fit = () => {
      if (!strip.isConnected) return;
      const fixed = panel && matchMedia('(min-width: 1001px)').matches;
      const availableW = panel?.clientWidth || box.clientWidth || W;
      const availableH = fixed && panel.clientHeight > 14 ? panel.clientHeight : panel ? Math.max(160, window.innerHeight - 128) : Infinity;
      const scale = Math.min(1, (availableW - 4) / W, (availableH - 14) / H);
      const z = Math.max(.01,scale);
      strip.style.zoom = String(z);
      box.style.setProperty('--fzh', Math.ceil((H + 14) * z) + 'px');
    };
    fit();
    if (typeof ResizeObserver === 'function') {
      fitObserver = new ResizeObserver(fit);
      fitObserver.observe(panel || box);
    }
  }
  // Location dialogs have a square scene that can resize independently of the
  // viewport. Keep sprite anchors/hit targets coherent if the screen rotates.
  if (solo && box.closest('.fz-room-sheet')) {
    const fit=()=>{if(strip.isConnected){const z=Math.min(box.clientWidth/W,box.clientHeight/H);if(z>0)strip.style.zoom=String(z);}};
    fit();if(typeof ResizeObserver==='function'){fitObserver=new ResizeObserver(fit);fitObserver.observe(box);}
  }
  // her ask 11-01: the Friend Zone and bases follow the weather and the time of day, like the nursery
  skyFx(strip);
  // Foreground copy of the artist's existing canopy roof. Only actors whose
  // feet are behind its front hem are occluded; sprites emerging in front stay above it.
  rooms.filter(canopyRoom).forEach(r=>{
    const layer=document.createElement('div');layer.className='fzs-canopy-layer';layer.setAttribute('aria-hidden','true');
    const pad=solo?0:2;
    layer.style.cssText=`left:${r.x+pad}px;top:${r.y+pad}px;width:${r.w-2*pad}px;height:${r.h-2*pad}px;z-index:${depthFor(r.y+r.h*.56,0)};background-image:url(${r.img}?v=6b0c6791)`;
    strip.append(layer);
  });
  // tap a room (not a Pokémon) to open that spot's info (her ask 10-29: the spot boxes live inside their squares)
  strip.addEventListener('click', (e) => { if (e.target.closest('.fzs-mon')) return; const c = e.target.closest('.fzs-cube.has-info'); if (c) box.dispatchEvent(new CustomEvent('fzspot', { detail: c.dataset.key })); });
  const touching = (a, b) => a !== b && ((Math.abs(a.x + a.w - b.x) < 2 || Math.abs(b.x + b.w - a.x) < 2) && a.y < b.y + b.h && b.y < a.y + a.h
    || (Math.abs(a.y + a.h - b.y) < 2 || Math.abs(b.y + b.h - a.y) < 2) && a.x < b.x + b.w && b.x < a.x + a.w);
  const live = rooms.filter((r) => r.mons.length);
  const bots = [], moves = new Map();
  let raf = 0, last = 0, inView = true, disposed = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const paused = () => document.hidden || !inView;
  const syncPaused = () => {
    strip.toggleAttribute('data-motion-paused', paused());
    if (paused()) { if(raf) cancelAnimationFrame(raf);raf=0;last=0; }
    else if (!raf && moves.size && !disposed) { last=0;raf=requestAnimationFrame(frame); }
  };
  const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    inView = entries[0]?.isIntersecting ?? true; syncPaused();
  }, { rootMargin:'24px' }) : null;
  observer?.observe(box);
  document.addEventListener('visibilitychange', syncPaused);
  function dispose() {
    if (disposed) return; disposed = true;
    observer?.disconnect(); fitObserver?.disconnect(); document.removeEventListener('visibilitychange', syncPaused);
    if (raf) cancelAnimationFrame(raf); raf = 0;
    for (const [,move] of moves) move.resolve(); moves.clear();
  }
  function frame(now) {
    raf = 0;
    if (!strip.isConnected) { dispose(); return; }
    const dt = last ? Math.min(50, Math.max(0,now - last)) : 0; last = now;
    for (const [b,m] of moves) {
      // No offscreen time debt: re-enter at the pose/position you actually left.
      if (paused()) continue;
      m.elapsed += dt;
      const t = Math.min(1,m.elapsed/m.duration), progress = stepProgress(t);
      b.x = m.x0+(m.tx-m.x0)*progress; b.y = m.y0+(m.ty-m.y0)*progress;
      b.place();
      if (t >= 1) {
        moves.delete(b); b.spr.classList.remove('walking');
        b.sheet(true); b.face(m.face);
        m.resolve();
      }
    }
    if (moves.size && !paused()) raf = requestAnimationFrame(frame); else last = 0;
  }
  // A detached old scene must stop even when its outer box survives a redraw.
  const cleanup = setInterval(() => { if (!strip.isConnected) { clearInterval(cleanup); dispose(); } }, 1200);
  rooms.forEach((rm) => rm.mons.forEach((m) => {
    const largestW=Math.max(m.a.w,m.a.idle?.w||0,m.a.sleep?.w||0), largestH=Math.max(m.a.h,m.a.idle?.h||0,m.a.sleep?.h||0);
    const A=Math.min(S,Math.min(...rooms.map(r=>r.w))*.84/largestW,Math.min(...rooms.map(r=>r.h))*.74/largestH);
    const el = document.createElement('div'); el.className = 'fzs-mon fzs-actor';
    el.setAttribute('role','button'); el.tabIndex=0; el.setAttribute('aria-label',`Say hello to ${m.label || m.name}`);
    el.innerHTML = `<div class="fzs-spr"></div><span class="fzs-tag">${esc(m.label || m.name)}${m.by ? `<small class="fzs-by">Recruited by ${esc(m.by)}</small>` : ''}</span>`;
    strip.appendChild(el);
    const b = { el, spr: el.firstChild, m, home: rm, room: rm, busy: false, w: m.a.w * A, h: m.a.h * A, footY:(m.a.h-m.a.foot)*A };
    el.style.width=b.w+'px'; el.style.height=b.h+'px';
    el.style.setProperty('--foot-y',b.footY+'px');
    el.style.setProperty('--shadow-w',Math.max(9,b.w*.56)+'px');
    el.style.setProperty('--shadow-h',Math.max(4,b.w*.15)+'px');
    b.spot = (r) => {
      if(canopyRoom(r)){
        const pts=canopyPoints(r,b.w,b.h,b.footY);
        return pts[Math.floor(Math.random()*pts.length)];
      }
      const g=groundBounds(r,b.w,b.h,b.footY);
      let pt=[g.minX,g.minY];
      // Keep destinations apart, but leave deliberate social contact and furniture interactions intact.
      for (let tryN=0;tryN<7;tryN++) {
        pt=[g.minX+Math.random()*(g.maxX-g.minX),g.minY+Math.random()*(g.maxY-g.minY)];
        if (!bots.some(o=>o!==b&&o.room===r&&Math.hypot((pt[0]+b.w/2)-(o.x+o.w/2),(pt[1]+b.footY)-(o.y+o.footY))<Math.max(14,(b.w+o.w)*.28))) break;
      }
      return pt;
    };
    [b.x,b.y]=b.spot(rm);
    b.place=()=>{ el.style.transform=`translate3d(${b.x.toFixed(2)}px,${b.y.toFixed(2)}px,0)`; el.style.zIndex=depthFor(b.y,b.footY); };
    const renderPose=(a,file)=>{
      const st=b.spr.style, top=poseTop(b.footY,a.h,a.foot||0,A);
      b.cur=a; st.width=a.w*A+'px'; st.height=a.h*A+'px'; st.top=top+'px';
      st.backgroundImage=`url(${file})`; st.backgroundSize=`${a.w*a.n*A}px ${a.h*(a.rows||8)*A}px`;
      st.setProperty('--fw',a.w*A+'px'); st.setProperty('--n',a.n); st.setProperty('--ms',a.ms+'ms');
      const [name,timing]=poseTiming(a); st.setProperty('--pose-anim',name); st.setProperty('--pose-timing',timing);
      el.style.setProperty('--say-y',Math.min(-14,top-18)+'px');
    };
    // Use the actual species' idle pose, but don't swap a dressed-up custom walk sheet
    // for an undressed idle asset. Both poses share the exact foot anchor.
    b.sheet=(idle)=>{
      const a=idle&&m.a.idle&&!m.walk?m.a.idle:m.a;
      renderPose(a,a===m.a?(m.walk||`${RAW}${m.d4}/Walk-Anim.png`):`${RAW}${m.d4}/Idle-Anim.png`);
      b.spr.classList.toggle('idling',a!==m.a);
      if(a===m.a) b.spr.style.backgroundPositionX='0px';
    };
    b.face=(d)=>{ const a=b.cur||m.a, rows=a.rows||8; b.dir=d; b.spr.style.backgroundPositionY=`-${(rows===1?0:Math.floor(ROW[d]*rows/8))*a.h*A}px`; };
    b.go=(tx,ty)=>new Promise(resolve=>{
      if(!strip.isConnected||disposed){resolve();return;}
      const prior=moves.get(b); if(prior){moves.delete(b);prior.resolve();}
      const dx=tx-b.x,dy=ty-b.y,d=Math.hypot(dx,dy);
      if(d<.5||reduced.matches){b.x=tx;b.y=ty;b.place();resolve();return;}
      const face=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');
      b.el.classList.remove('hop'); b.sheet(false);b.face(face);b.spr.classList.add('walking');
      moves.set(b,{x0:b.x,y0:b.y,tx,ty,elapsed:0,duration:Math.max(240,d/45*1000),face,resolve});
      if(!raf&&!paused()){last=0;raf=requestAnimationFrame(frame);}
    });
    b.roam=async(tx,ty)=>{
      if(!canopyRoom(b.room))return b.go(tx,ty);
      const pts=canopyPoints(b.room,b.w,b.h,b.footY);
      const from=nearestPoint(pts,b.x,b.y),to=nearestPoint(pts,tx,ty);
      const path=canopyRoute(from,to);
      for(const i of path){if(!strip.isConnected)return;await b.go(...pts[i]);}
    };
    b.say=(t)=>{el.querySelector('.fzs-say')?.remove();const sp=document.createElement('span');sp.className='fzs-say';sp.textContent=t;el.append(sp);setTimeout(()=>sp.remove(),1600);};
    b.vanish=()=>new Promise(resolve=>{
      if(reduced.matches){el.style.opacity='0';resolve();return;}
      const anim=el.animate([{opacity:1},{opacity:0}],{duration:240,easing:'ease-in',fill:'forwards'});
      anim.finished.catch(()=>{}).finally(()=>{el.style.opacity='0';anim.cancel();resolve();});
    });
    b.pop=()=>new Promise(resolve=>{
      b.place();el.style.opacity='1';
      if(reduced.matches){resolve();return;}
      const anim=el.animate([{opacity:0},{opacity:1}],{duration:280,easing:'ease-out'});
      anim.finished.catch(()=>{}).finally(resolve);
    });
    let hopTimer;
    b.hop=()=>{if(reduced.matches||moves.has(b))return;clearTimeout(hopTimer);el.classList.remove('hop');void el.offsetWidth;el.classList.add('hop');hopTimer=setTimeout(()=>el.classList.remove('hop'),490);};
    b.nap=(on)=>{
      const z=m.a.sleep;
      el.classList.toggle('napping',!!on);el.classList.toggle('dozing',!!on&&!z);
      if(!on||!z){b.sheet(true);b.face('down');return;}
      const sleepFile=`${RAW}${m.d4}/Sleep-Anim.png`;
      renderPose({...z,rows:1},sleepFile);
      b.spr.style.backgroundSize=`${z.w*z.n*A}px auto`;
      b.face('down');b.spr.classList.add('idling');
      if(!b.sleepRequest) b.sleepRequest=footRoom(m.d4,z,'Sleep');
      b.sleepRequest.then(info=>{
        if(!info||!el.isConnected||!el.classList.contains('napping'))return;
        renderPose({...z,...info},sleepFile);b.face('down');
      });
    };
    const greet=()=>{b.say(SAYS[Math.floor(Math.random()*3)]);b.hop();el.classList.add('named');setTimeout(()=>el.classList.remove('named'),2500);};
    el.onclick=greet;
    el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();greet();}};
    b.sheet(true);b.face('down');b.place();el.style.opacity='1';
    bots.push(b);
  }));
  if (!bots.length) { clearInterval(cleanup); dispose(); if (!map && !solo) box.remove(); return { bots, strip }; }
  const rand = (a, z) => a + Math.random() * (z - a);
  const meet = async (b, f) => {
    b.busy = f.busy = true; const side = f.x > b.x ? -1 : 1;
    await b.roam(...groundPoint(b.room,b.w,b.h,b.footY,f.x+side*Math.max(24,(b.w+f.w)*.48),f.y+f.footY-b.footY)); b.face(side < 0 ? 'right' : 'left'); f.face(side < 0 ? 'left' : 'right');
    const t = SAYS[Math.floor(Math.random() * SAYS.length)]; b.say(t); await wait(500); f.say(Math.random() < 0.5 ? t : '😊'); b.hop(); f.hop();
    await wait(1400); b.face('down'); f.face('down'); f.busy = false;
  };
  const life = async (b) => {
    while (strip.isConnected) {
      if (paused() || reduced.matches) { await wait(900); continue; }
      if (b.busy) { await wait(400); continue; }
      // her ask 10-29: guild lockdown (the GM's button; the page sets data-alert on the scene): everyone pops back to their home
      // square, the one they sleep in, and stands ready to fight there instead of wandering
      if (box.dataset.alert === '1') {
        b.el.classList.add('ready');
        if (b.room !== b.home) { b.busy = true; await b.vanish(); b.room = b.home; [b.x, b.y] = b.spot(b.home); await b.pop(); b.busy = false; }
        else if (Math.random() < 0.3) { b.hop(); b.say(Math.random() < 0.5 ? '⚔️' : '❗'); }
        await wait(rand(1200, 2600)); continue;
      }
      b.el.classList.remove('ready');
      const r = Math.random();
      if (r < 0.5) { b.busy=true; await b.roam(...b.spot(b.room)); b.busy=false; }
      else if (r < 0.68 && !b.m.stay) { // visit a neighbour, Cube World style (a Pokémon marked stay never leaves its square): walk through to a room touching this one, then back home
        // her ask 10-29 'more foot traffic in the base where the canopy is': a neighbour next to the Woodland Base square goes there half the time
        const near = live.filter((x) => touching(x, b.room)); const base = near.find((x) => x.key === 'camp');
        const next = b.room === b.home ? (base && Math.random() < 0.5 ? base : near[Math.floor(Math.random() * near.length)]) : b.home;
        if (next) {
          // her ask 10-29: no walking across the border; they vanish at the edge of their square and pop up just inside the next one
          b.busy = true; const cx = Math.max(Math.max(b.room.x, next.x), Math.min(b.room.x + b.room.w, next.x + next.w) - b.w); const cy = Math.max(Math.max(b.room.y, next.y), Math.min(b.room.y + b.room.h, next.y + next.h) - b.h);
          const mx = (cx + Math.min(b.room.x + b.room.w, next.x + next.w) - b.w) / 2; const my = (cy + Math.min(b.room.y + b.room.h, next.y + next.h) - b.h) / 2;
          const inside = (r, gap) => groundPoint(r,b.w,b.h,b.footY,
            mx + Math.sign(r.x + r.w / 2 - mx - b.w / 2) * gap * (Math.abs(next.x - b.room.x) > 2),
            my + Math.sign(r.y + r.h / 2 - my - b.h / 2) * gap * (Math.abs(next.y - b.room.y) > 2));
          await b.roam(...inside(b.room,b.w*.6)); await b.vanish();
          b.room=next; [b.x,b.y]=inside(next,b.w*.6);
          if(canopyRoom(next)){const pts=canopyPoints(next,b.w,b.h,b.footY);[b.x,b.y]=pts[nearestPoint(pts,b.x,b.y)];}
          await b.pop(); await b.roam(...b.spot(next));
          const f = bots.filter((o) => o.room === next && o !== b && !o.busy)[0];
          if (f && next !== b.home) await meet(b, f); else { b.hop(); b.say('👋'); }
          b.busy = false;
        }
      } else if (r < 0.82) { const f = bots.filter((o) => o.room === b.room && o !== b && !o.busy)[0]; if (f) { b.busy = true; await meet(b, f); b.busy = false; } }
      else { b.hop(); if (Math.random() < 0.4) b.say(SAYS[Math.floor(Math.random() * SAYS.length)]); }
      await wait(b.m.a.digger ? rand(2500, 5500) : rand(900, 2600)); // diggers stay out of the ground longer between moves
    }
  };
  bots.forEach((b, i) => setTimeout(() => life(b), 600 + i * 300));
  return { bots, strip };
}
