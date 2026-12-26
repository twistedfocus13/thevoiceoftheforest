// 🍂 The Harvest Feast (fall event, September to November): Woodland Base dresses up for fall (amber leaves, pumpkins and
// leaf garlands on the camp squares, garlands showing the way down to the feast), and a new square along the bottom of the
// map opens the Harvest Feast clearing: two long tables, three cooks carrying turkey, bread and pumpkin pie from the prep
// corner, a leaf pile to jump in, a lawn where the camp kids play tag, a football to toss, and "Rain at the Table" (an
// original loop with rain and wind) while you're there. Joining the feast the first time gives three Secret Base pieces.
// Light on phones: everything moves with CSS transitions (left/top) or short one-off animations; nothing runs when closed.
import * as store from './store.js?v=6b0c6791';
import { $, esc, toast } from './util.js?v=6b0c6791';
import { modal } from './ui.js?v=6b0c6791';
import { walkSprite, FALL_ON } from './fzscene.js?v=6b0c6791';
import { DECOR } from './basedecor.js?v=6b0c6791';
import { hasBase } from './mybase.js?v=20261226-winter-art';
import { myId } from './app.js?v=20261226-winter-art';
import { startMusic, stopMusic, startRain, muted, setMuted, ensureAudio, fadeMusic, rustle } from './chiptune.js?v=6b0c6791';

const F = 'assets/fall/';
const ROW = { down: 0, right: 2, up: 4, left: 6 };
const REWARDS = ['fz_feast_table', 'fz_maple_garland', 'fz_pumpkin_patch'];
const LEAVES = ['#d9661c', '#c0392b', '#f2b437', '#a0522d', '#e0702a'];
const LEAF = 'M12 1 14 6 17 4.5 16 9.5 20.5 8 19 11.5 22.5 13 17.5 16.5 18.5 19 13 18 12.6 23H11.4L11 18 5.5 19 6.5 16.5 1.5 13 5 11.5 3.5 8 8 9.5 7 4.5 10 6Z';
const leafImg = (c) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='${LEAF}' fill='${c}'/></svg>`)}")`;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// the clearing picture is 200 x 150; everything is placed in those picture pixels and shown in % so it fits any screen
const X = (x) => `${x / 2}%`; const Y = (y) => `${y / 1.5}%`; const Wd = (w) => `${w / 2}%`;

// ---------------------------------------------------------------- Woodland Base in fall colors
export function fallHubDecor(box) {
  if (!FALL_ON() || !box?.isConnected) return;
  const strip = box.querySelector('.fzs-strip'); if (!strip || strip.dataset.fall) return; strip.dataset.fall = '1';
  const ROUTE = new Set(['camp', 'hearthstone-circle', 'mushroom-rest']);   // the way down to the feast square
  const GARLAND = new Set(['gravity-falls-guild', 'camp', 'miltankshake', 'staff', 'cafe', ...ROUTE]);
  strip.querySelectorAll('.fzs-cube').forEach((cube, i) => {
    const key = cube.dataset.key; if (key === 'harvest-clearing') return;
    const d = document.createElement('div'); d.className = `ff-hub${key === 'camp' ? ' ff-canopy' : ''}`; d.setAttribute('aria-hidden', 'true');
    let html = GARLAND.has(key) ? '<i class="ff-garland"></i>' : '';
    // pumpkins in the corners (the paths through the middle stay clear)
    if (i % 2 === 0 || key === 'camp' || key === 'gravity-falls-guild') html += `<img class="ff-pk" src="${F}pumpkin.png" style="left:3%;bottom:4%">`;
    if (i % 3 === 1 || key === 'camp') html += `<img class="ff-pk sm" src="${F}pumpkin.png" style="right:4%;bottom:6%">`;
    for (let k = 0; k < 5; k++) html += `<b class="ff-leaf" style="left:${rnd(2, 94).toFixed(0)}%;top:${(k % 2 ? rnd(78, 94) : rnd(18, 30)).toFixed(0)}%;background-image:${leafImg(pick(LEAVES))};rotate:${rnd(0, 360).toFixed(0)}deg"></b>`;
    if (ROUTE.has(key)) html += '<i class="ff-garland bottom"></i>';
    if (key === 'camp') html += '<span class="ff-sign">🍂 Feast this way ↓</span>';
    d.innerHTML = html; cube.appendChild(d);
  });
}

// ---------------------------------------------------------------- the clearing
const TABLES = [{ x: 70, y: 46 }, { x: 70, y: 76 }];   // each long table's top-left (110 x 22)
const SLOTS = TABLES.flatMap((t, ti) => [['turkey', 22], ['bread', 55], ['pie', 88]].map(([dish, dx]) => ({ dish, x: t.x + dx, y: t.y + 8, front: t.y + 26, ti })));
const COUNTER = { x: 4, y: 38 };                      // the prep counter (52 x 26)
const COOKS = [['Spinda', 'turkey', 16], ['Audino', 'bread', 30], ['Chansey', 'pie', 44]];   // who carries what, and where they stand
const KIDS = ['Pichu', 'Skitty', 'Treecko', 'Torchic'];
const LAWN = { x0: 112, x1: 190, y0: 112, y1: 146 };
const STAND = { x: 186, y: 104 };
const PILE = { x: 30, y: 128 };                       // the leaf pile's bottom middle

export function openFeast({ from = null } = {}) {
  const el = modal(`<h2>🍂 The Harvest Feast</h2>
    <p class="small muted">Woodland Base’s fall clearing. The cooks are setting the tables, the kids are playing tag on the lawn, and there’s a seat saved for you.</p>
    <div class="ff-scene" id="ffscene"><img class="ff-bg" src="${F}clearing.png" alt=""><i class="ff-garland top"></i></div>
    <div class="row ff-btns"><button class="btn" id="ffjoin">🍽️ Join the feast</button><button class="btn alt sm" id="ffmusic"></button><span class="small muted" id="ffcatch"></span></div>
    <div id="ffmsg"></div>
    <p class="small muted">Tap the leaf pile to jump in. Tap the 🏈 to toss it to someone on the lawn.</p>`);
  el.classList.add('ff-sheet');
  const scene = $('#ffscene', el);
  if (from) { const a = from.getBoundingClientRect(); const b = scene.getBoundingClientRect();
    if (b.width) scene.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})` }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2, .8, .2, 1)' }); }
  const alive = () => scene.isConnected;
  const k = () => (scene.clientWidth || 360) / 200;   // screen px per picture px

  // props: the prep counter, the two tables with pumpkins at the ends, the leaf pile and the football stand
  const prop = (src, x, y, w, cls = '') => { const i = document.createElement('img'); i.src = F + src; i.alt = ''; i.className = 'ff-prop ' + cls;
    i.style.cssText = `left:${X(x)};top:${Y(y)};width:${Wd(w)};z-index:${Math.round(y + 20)}`; scene.appendChild(i); return i; };
  prop('prep_counter.png', COUNTER.x, COUNTER.y, 52);
  TABLES.forEach((t) => { prop('long_table.png', t.x, t.y, 110); prop('pumpkin.png', t.x - 9, t.y + 9, 9); prop('pumpkin.png', t.x + 111, t.y + 9, 9); });
  const dishes = SLOTS.map((s) => { const i = prop(`${s.dish}.png`, s.x, s.y, s.dish === 'turkey' ? 15 : 13, 'ff-dish'); i.style.zIndex = Math.round(TABLES[s.ti].y + 40); return i; });
  const filled = SLOTS.map(() => false);
  const setDish = (n, on) => { filled[n] = on; dishes[n].classList.toggle('on', on); };
  [0, 4].forEach((n) => setDish(n, true));   // a couple of dishes are out already
  // her seat: an open place setting at the front table, tap it to join (same as the button)
  const seat = document.createElement('button'); seat.className = 'ff-seat'; seat.title = 'Join the feast'; seat.innerHTML = '✨';
  seat.style.cssText = `left:${X(TABLES[1].x + 40)};top:${Y(TABLES[1].y + 6)};z-index:${TABLES[1].y + 60}`; scene.appendChild(seat);

  // ---- Pokémon: cooks and kids, each one sprite moved with a CSS transition
  const layer = scene;
  const S = () => Math.max(1, Math.min(2.5, k() * 0.62));
  async function mon(name, x, y) {
    const sp = await walkSprite(name, S(), 'down'); if (!sp || !alive()) return null;
    const d = document.createElement('div'); d.className = 'ff-mon'; d.dataset.name = name; d.innerHTML = sp.html + '<span class="ff-carry"></span>';
    layer.appendChild(d);
    const m = { el: d, spr: d.firstChild, a: sp.a, x, y, name, moving: false };
    const place = (ms = 0) => { d.style.transition = ms ? `left ${ms}ms linear, top ${ms}ms linear` : 'none'; d.style.left = X(m.x); d.style.top = Y(m.y); d.style.zIndex = Math.round(m.y + 30); };
    m.face = (dir) => { m.spr.style.backgroundPositionY = `-${ROW[dir] * m.a.h * S()}px`; };
    m.go = (tx, ty, speed = 28) => new Promise((ok) => {
      const dx = tx - m.x; const dy = ty - m.y; const ms = Math.max(250, Math.hypot(dx, dy) / speed * 1000);
      m.face(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
      m.spr.classList.add('walking'); m.moving = true; m.x = tx; m.y = ty; place(ms);
      setTimeout(() => { m.spr.classList.remove('walking'); m.moving = false; ok(); }, ms); });
    m.say = (t, ms = 1600) => { const s = document.createElement('span'); s.className = 'fzs-say ff-say'; s.textContent = t; d.appendChild(s); setTimeout(() => s.remove(), ms); };
    m.hop = () => { d.classList.remove('hop'); void d.offsetWidth; d.classList.add('hop'); };
    m.carry = (what) => { d.querySelector('.ff-carry').innerHTML = what ? `<img src="${F}${what}.png" alt="">` : ''; };
    m.face('down'); place(); requestAnimationFrame(() => d.classList.add('in'));
    return m;
  }

  // cooks: from the counter, along the prep-side aisle, to an empty place for their dish; set it down; back the same way
  const AISLE = 62;
  async function cook([name, dish, cx]) {
    const c = await mon(name, cx, COUNTER.y + 34); if (!c) return;
    c.el.classList.add('ff-cook');
    while (alive()) {
      await wait(rnd(900, 2200)); if (!alive()) return;
      const free = SLOTS.map((s, n) => n).filter((n) => SLOTS[n].dish === dish && !filled[n]);
      if (!free.length) { // nothing to carry: straighten the place settings (the pie cook) or tidy the counter
        if (dish === 'pie' && Math.random() < 0.5) { const t = pick(TABLES); await c.go(AISLE, t.y + 26); await c.go(t.x + rnd(10, 100), t.y + 26); c.face('up'); c.say('✨'); await wait(900); await c.go(AISLE, t.y + 26); await c.go(cx, COUNTER.y + 34); }
        else { c.face('up'); c.say(pick(['🔪', '🥄', '♪'])); await wait(1500); c.face('down'); }
        continue;
      }
      const n = pick(free); const s = SLOTS[n];
      c.face('up'); await wait(500); c.carry(dish); c.say(dish === 'turkey' ? '🍗' : dish === 'bread' ? '🥖' : '🥧');
      await c.go(AISLE, COUNTER.y + 34); await c.go(AISLE, s.front); await c.go(s.x, s.front);
      if (!alive()) return; c.face('up'); await wait(350); c.carry(''); setDish(n, true); c.hop(); await wait(500);
      await c.go(AISLE, s.front); await c.go(AISLE, COUNTER.y + 34); await c.go(cx, COUNTER.y + 34); c.face('down');
    }
  }
  // once both tables are full, everyone digs in for a while; then the plates are cleared and the cooks start again
  (async () => { while (alive()) { await wait(2000); if (filled.every(Boolean)) { await wait(14000); if (!alive()) return; SLOTS.forEach((s, n) => setTimeout(() => setDish(n, false), n * 350)); } } })();

  // ---- tag on the lawn: whoever is "it" (❗) chases the nearest friend; a catch makes them "it"
  let kids = []; let it = null;
  const inLawn = (x, y) => [Math.max(LAWN.x0, Math.min(LAWN.x1, x)), Math.max(LAWN.y0, Math.min(LAWN.y1, y))];
  async function tag() {
    kids = (await Promise.all(KIDS.map((n, i) => mon(n, LAWN.x0 + 10 + i * 20, LAWN.y0 + 10 + (i % 2) * 18)))).filter(Boolean);
    if (kids.length < 2 || !alive()) return;
    const setIt = (m) => { kids.forEach((x) => x.el.classList.toggle('ff-it', x === m)); it = m; };
    setIt(pick(kids)); it.say('I’m it! ❗');
    let pause = Date.now() + 1500;
    while (alive()) {
      await wait(450); if (!alive()) return;
      for (const r of kids) { // runners: keep away from whoever is it, or wander a little
        if (r === it || r.moving || r.busy) continue;
        const d = Math.hypot(r.x - it.x, r.y - it.y);
        if (d < 50) { const ux = (r.x - it.x) / (d || 1); const uy = (r.y - it.y) / (d || 1); r.go(...inLawn(r.x + ux * 26 + rnd(-8, 8), r.y + uy * 18 + rnd(-8, 8)), 34); }
        else if (Math.random() < 0.25) r.go(...inLawn(r.x + rnd(-20, 20), r.y + rnd(-12, 12)), 22);
      }
      if (Date.now() < pause || it.moving || it.busy) continue;
      const near = kids.filter((x) => x !== it).sort((a, b) => Math.hypot(a.x - it.x, a.y - it.y) - Math.hypot(b.x - it.x, b.y - it.y))[0];
      if (!near) continue;
      await it.go(...inLawn(near.x, near.y), 40);
      if (!alive()) return;
      if (Math.hypot(near.x - it.x, near.y - it.y) < 16) { it.say('Tag! 👋'); near.hop(); setIt(near); near.say('I’m it! ❗'); pause = Date.now() + 1800; }
    }
  }

  // ---- the football: tap it to toss it to someone on the lawn; a catch is held until you tap again; a miss lands on the
  // grass (tap to pick it up); left alone for 20 seconds it goes back on its stand
  prop('ball_stand.png', STAND.x - 7, STAND.y, 14);
  const ball = document.createElement('button'); ball.className = 'ff-ball'; ball.title = 'Toss the football'; ball.innerHTML = `<img src="${F}football.png" alt="Football">`;
  scene.appendChild(ball);
  let bState = 'stand'; let holder = null; let bx = STAND.x; let by = STAND.y + 1; let idle = 0; let catches = 0; let streak = 0;
  const showBall = () => { if (bState === 'held') return; ball.style.left = X(bx); ball.style.top = Y(by); ball.style.zIndex = Math.round(by + 40); if (ball.parentNode !== scene) scene.appendChild(ball); };
  const toStand = () => { holder = null; bState = 'stand'; bx = STAND.x; by = STAND.y + 1; showBall(); };
  const park = () => { clearTimeout(idle); idle = setTimeout(() => { if (alive() && bState !== 'air') { if (holder) holder.carry(''); toStand(); } }, 20000); };
  const counter = () => { $('#ffcatch', el).textContent = catches ? `🏈 Catches: ${catches}${streak > 1 ? ` · ${streak} in a row!` : ''}` : ''; };
  toStand();
  ball.onclick = async (e) => {
    e.stopPropagation(); if (bState === 'air' || !kids.length) return;
    ensureAudio();
    const from = holder; const targets = kids.filter((x) => x !== from); if (!targets.length) return;
    const to = pick(targets); to.busy = true; to.say('Over here! 🙌', 900); const sx = from ? from.x : bx; const sy = from ? from.y - 14 : by;
    if (from) { from.carry(''); from.say('Go long! 🏈'); }
    holder = null; bState = 'air'; showBall();
    const tx = to.x; const ty = to.y - 14; const kk = k();
    ball.style.left = X(sx); ball.style.top = Y(sy); ball.style.zIndex = 999;
    const fly = ball.animate([{ transform: 'translate(-50%, -100%) rotate(0deg)' },
      { transform: `translate(calc(-50% + ${(tx - sx) / 2 * kk}px), calc(-100% + ${((ty - sy) / 2 - 34) * kk}px)) rotate(360deg)` },
      { transform: `translate(calc(-50% + ${(tx - sx) * kk}px), calc(-100% + ${(ty - sy) * kk}px)) rotate(720deg)` }], { duration: 950, easing: 'linear' });
    await fly.finished.catch(() => {}); to.busy = false; if (!alive()) return;
    const close = Math.hypot(to.x - tx, to.y - (ty + 14)) < 14;   // the catcher waits for it (busy), unless they were already tagged away
    if (close && Math.random() < 0.72) {
      bState = 'held'; holder = to; to.carry('football'); to.hop(); to.say(pick(['Caught it! 🏈', 'Got it!', 'Nice throw!'])); catches++; streak++; ball.remove();
    } else {
      streak = 0; bState = 'ground'; bx = Math.max(6, Math.min(194, tx + rnd(-14, 14))); by = Math.max(LAWN.y0, Math.min(148, ty + 14 + rnd(-4, 6))); showBall();
      ball.animate([{ transform: 'translate(-50%, -100%) translateY(-10px)' }, { transform: 'translate(-50%, -100%)' }], { duration: 260, easing: 'ease-in' });
      to.say(pick(['Missed! 😅', 'Whoops!', 'Over here!']));
    }
    counter(); park();
  };
  // tapping a kid who's holding the ball throws it too
  scene.addEventListener('click', (e) => { const m = kids.find((x) => x.el.contains(e.target)); if (m && m === holder) ball.onclick(e); });

  // ---- the leaf pile: tap to jump in; the leaves fly out with a rustle and the pile builds back up after 3 seconds
  const pile = document.createElement('button'); pile.className = 'ff-pile'; pile.title = 'Jump in the leaf pile!'; pile.innerHTML = `<img src="${F}leaf_pile_big.png" alt="Leaf pile">`;
  pile.style.cssText = `left:${X(PILE.x)};top:${Y(PILE.y)};width:${Wd(32)};z-index:${PILE.y + 20}`; scene.appendChild(pile);
  let piling = false;
  pile.onclick = (e) => {
    e.stopPropagation(); if (piling) return; piling = true; rustle();
    const kk = k(); const img = pile.firstChild;
    img.animate([{ transform: 'scale(1, 1)' }, { transform: 'scale(1.25, .35)', opacity: 0.15 }], { duration: 250, fill: 'forwards' });
    for (let i = 0; i < 18; i++) {
      const l = document.createElement('b'); l.className = 'ff-fly'; l.style.backgroundImage = leafImg(LEAVES[i % LEAVES.length]);
      l.style.left = X(PILE.x + rnd(-8, 8)); l.style.top = Y(PILE.y - 4); scene.appendChild(l);
      const a = rnd(-Math.PI * 0.95, -Math.PI * 0.05); const r = rnd(18, 42) * kk;
      l.animate([{ transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * r}px), calc(-50% + ${Math.sin(a) * r}px)) rotate(${rnd(-200, 200)}deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * r * 1.2}px), calc(-50% + ${Math.sin(a) * r * 0.3 + 12 * kk}px)) rotate(${rnd(-360, 360)}deg)`, opacity: 0 }],
      { duration: rnd(1100, 1700), easing: 'ease-out' }).finished.then(() => l.remove()).catch(() => l.remove());
    }
    setTimeout(() => { if (!alive()) return; img.animate([{ transform: 'scale(1.1, .3)', opacity: 0.2 }, { transform: 'scale(1, 1)', opacity: 1 }], { duration: 500, easing: 'ease-out', fill: 'forwards' }); piling = false; }, 3000);
  };

  // ---- "Rain at the Table": fades in now, fades out when you leave; 🔊 turns all the site's music on or off
  const mb = $('#ffmusic', el);
  const drawMb = () => { mb.textContent = muted() ? '🔇 Music off' : '🔊 Music on'; };
  const play = () => { try { ensureAudio(); fadeMusic(0, 0.01); startMusic('feast'); startRain(false); fadeMusic(0.5, 2.2); } catch { /* no sound on this device */ } };
  mb.onclick = () => { const m = !muted(); setMuted(m); drawMb(); if (!m) play(); };
  drawMb(); if (!muted()) play();
  window.addEventListener('modalclosed', () => { fadeMusic(0, 1.2); setTimeout(() => { stopMusic(); fadeMusic(0.5, 0.05); }, 1300); clearTimeout(idle); }, { once: true });

  // ---- join the feast
  const join = () => joinFeast($('#ffmsg', el));
  $('#ffjoin', el).onclick = join; seat.onclick = (e) => { e.stopPropagation(); join(); };

  COOKS.forEach((c, i) => setTimeout(() => cook(c), 300 + i * 500));
  tag();
}

// the first time a character joins the feast (each fall), three Secret Base pieces; after that a warm welcome back
export function joinFeast(box) {
  const id = myId(); const me = (store.get('party') || {})[id];
  if (!me || me.guest) { box.innerHTML = '<p class="ff-note">Pick your character first (at the top of the page), then pull up a seat!</p>'; return; }
  const path = `fallfeast/${new Date().getFullYear()}/${id}`;
  if (store.get(path)) { box.innerHTML = `<p class="ff-note">🍂 <b>Welcome back to the feast!</b> There’s always room for ${esc(me.nickname)}.</p>`; return; }
  for (const key of REWARDS) store.update(`base/${id}/owned/${key}`, (n) => (Number(n) || 0) + 1);
  store.set(path, Date.now());
  store.pushLimited('log', { t: Date.now(), text: `🍂 ${me.nickname} joined the Harvest Feast and got the Harvest Feast Table, Maple Leaf Garland and Little Pumpkin Patch!` });
  box.innerHTML = `<div class="card ff-reward"><h3 style="margin:0 0 6px">🎉 ${esc(me.nickname)} joined the feast!</h3><p class="small">Three fall pieces for your base:</p>
    <div class="ff-gifts">${REWARDS.map((key) => `<div><img src="${DECOR[key][1]}" alt=""><b>${esc(DECOR[key][0])}</b></div>`).join('')}</div>
    <p class="small">${hasBase(me) ? 'Put them out at your base with <b>🔨 Build</b>.' : 'They’ll be waiting at your base once you reach Beginner rank.'}</p></div>`;
  toast('🍂 Three fall pieces for your base!');
}
