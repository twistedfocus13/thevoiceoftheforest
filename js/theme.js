// Site themes. Everyone has the Woodland Base theme; each character also gets the theme of their own type(s),
// and the GM can hand out more as rewards (party/<id>/themes). The choice is saved on this device.
import { CURSORS, REWARD_CURSORS, cursorKind, cursorChoices, setCursorKind, refreshCursor } from './digcursor.js?v=6b0c6791';
import * as store from './store.js?v=6b0c6791';
import { $, $$, esc, toast } from './util.js?v=6b0c6791';
import { giftNote } from './mailbox.js?v=20261226-winter-art';
import { unlockChar } from './charlock.js?v=6b0c6791';
import { modal, closeModal, portrait } from './ui.js?v=6b0c6791';
import { skinPicker } from './dice3d.js?v=6b0c6791';
import { appSection, wireAppSection } from './install.js?v=6b0c6791';
import { openTour } from './tour.js?v=6b0c6791';
import { setLeafFall } from './leaffall.js?v=6b0c6791';

export const TYPE_COLORS = { Normal: '#9a9a6b', Fire: '#e0692f', Water: '#4f7fe0', Electric: '#d9b30f', Grass: '#5ba83a', Ice: '#6fc4c4', Fighting: '#b3352b',
  Poison: '#924094', Ground: '#c9a24f', Flying: '#8f7fe0', Psychic: '#e8507f', Bug: '#98a420', Rock: '#a8902f', Ghost: '#6a5590', Dragon: '#6a38e8',
  Dark: '#6a5444', Steel: '#9a9ab8', Fairy: '#d685ad' };
export const TYPE_ICONS = { Normal: '⚪', Fire: '🔥', Water: '💧', Electric: '⚡', Grass: '🌿', Ice: '❄️', Fighting: '🥊', Poison: '☠️', Ground: '⛰️', Flying: '🪶',
  Psychic: '🔮', Bug: '🐛', Rock: '🪨', Ghost: '👻', Dragon: '🐉', Dark: '🌙', Steel: '⚙️', Fairy: '✨' };

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
const lum = (h) => { const [r, g, b] = hex(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };

// A whole palette from one type colour, keeping the site's look (dark header, warm paper, bright buttons).
export function palette(base) {
  const btn = lum(base) > 0.55 ? mix(base, '#000000', 0.25) : base;
  return {
    '--brown': mix(base, '#000000', 0.62), '--brown2': mix(base, '#000000', 0.42), '--brown3': mix(base, '#000000', 0.22), '--ink': mix(base, '#000000', 0.78),
    '--muted': mix(base, '#000000', 0.5), '--cream': mix(base, '#ffffff', 0.86), '--cream2': mix(base, '#ffffff', 0.74), '--cream3': mix(base, '#ffffff', 0.6),
    '--paper': mix(base, '#ffffff', 0.95), '--line': mix(base, '#ffffff', 0.4), '--hotbar': mix(base, '#000000', 0.7), '--gold': mix(base, '#ffffff', 0.55), '--orange': btn, '--orange-d': mix(btn, '#000000', 0.3), '--orange-l': mix(btn, '#ffffff', 0.35),
  };
}

export const THEMES = {
  woodland: { name: 'Woodland Base', icon: '🌳', swatch: ['#4a2f17', '#f7eed6', '#e07b1f'], vars: null },
  // reward themes (her asks 10-27): Time Gear = deep night blue with the gears' cyan glow; Ancient Runes = carved stone with an amber glow
  timegear: { name: 'Time Gear', icon: '⚙️', swatch: ['#0e1f3d', '#e3f4fa', '#22b6d6'], vars: { ...palette('#1f6fa8'), '--orange': '#22b6d6', '--orange-d': '#137a92', '--orange-l': '#7ee6f7', '--gold': '#5ff2ff', '--hotbar': '#0a1730', '--brown': '#0e1f3d' } },
  runes: { name: 'Ancient Runes', icon: '🗿', swatch: ['#2c2a27', '#ece7dd', '#e09a2c'], vars: { ...palette('#6d6a66'), '--orange': '#d98c22', '--orange-d': '#9a5f10', '--orange-l': '#f2bf6b', '--gold': '#ffb84a' } },
  // her ask 11-06: a fall theme gifted to every player: deep maple brown, warm cream paper and a pumpkin-orange glow
  fall: { name: 'Autumn Harvest', icon: '🍂', swatch: ['#4a2210', '#fbeedd', '#d9661c'], vars: { ...palette('#b4531e'), '--orange': '#d9661c', '--orange-d': '#9c4210', '--orange-l': '#f4a052', '--gold': '#f2b437', '--hotbar': '#341607', '--brown': '#4a2210', '--cream': '#fbeedd', '--paper': '#fffaf2' } },
  // Winter gift from the GM, available to every character without overwriting any saved choices.
  winter: { name: 'Winter Wonderland', icon: '❄', swatch: ['#152e49', '#eef7fb', '#397b9c'], vars: { ...palette('#487f9f'), '--brown': '#152e49', '--brown2': '#254965', '--brown3': '#436782', '--ink': '#142d42', '--muted': '#405e73', '--cream': '#eaf4fa', '--cream2': '#dbeaf4', '--cream3': '#c3dce9', '--paper': '#f8fcff', '--line': '#8db7ce', '--orange': '#397b9c', '--orange-d': '#205674', '--orange-l': '#8bcce2', '--hotbar': '#10263d', '--gold': '#c1f2ff' } },
  // her ask 11-11: Star Carnival prize themes (traded for tickets): midnight purple with marquee red and gold; pastel cotton candy
  carnival: { name: 'Star Carnival', icon: '🎪', swatch: ['#1d1238', '#f6eedf', '#d63a3a'], vars: { ...palette('#5b3aa8'), '--orange': '#d63a3a', '--orange-d': '#9a2222', '--orange-l': '#f07a6a', '--gold': '#f2c14e', '--hotbar': '#140b28', '--brown': '#1d1238', '--cream': '#f6eedf', '--paper': '#fffaf0' } },
  cottoncandy: { name: 'Cotton Candy', icon: '🍭', swatch: ['#5a3a6e', '#fdeef6', '#f27bb8'], vars: { ...palette('#d87fb5'), '--orange': '#f27bb8', '--orange-d': '#c04f8c', '--orange-l': '#ffb3da', '--gold': '#8fd3ff', '--hotbar': '#3f2a52', '--brown': '#5a3a6e', '--cream': '#fdeef6', '--paper': '#fffafd' } },
  ...Object.fromEntries(Object.entries(TYPE_COLORS).map(([t, c]) => [`type-${t.toLowerCase()}`, { name: `${t} Type`, icon: TYPE_ICONS[t], swatch: [mix(c, '#000000', 0.62), mix(c, '#ffffff', 0.86), c], vars: palette(c) }])),
};

const KEY = () => 'dc.theme.' + store.tableCode();
const meId = () => { try { return localStorage.getItem('dc.me.' + store.tableCode()) || ''; } catch { return ''; } };
const me = () => (store.get('party') || {})[meId()];

// Themes this player may use: Woodland Base, their own type(s), and any the GM gave them.
export function unlocked(c = me()) {
  const own = c ? [c.type1, c.type2].filter(Boolean).map((t) => `type-${String(t).toLowerCase()}`) : [];
  const gifts = c && Array.isArray(c.themes) ? c.themes : [];
  return [...new Set(['woodland', 'winter', ...own, ...gifts])].filter((k) => THEMES[k]);
}

// Dice sets: everyone starts with Classic and Poké Ball, plus the set matching their type; the GM gives out the rest
// (and "custom" = making your own colours) as rewards (party/<id>/dice).
const TYPE_DICE = { Grass: 'leaf', Bug: 'leaf', Fire: 'ember', Water: 'water', Ice: 'water', Dark: 'night', Ghost: 'night', Steel: 'gold', Ground: 'oak', Rock: 'oak' };
export const DICE_REWARDS = { greatball: 'Great Ball dice', ultraball: 'Ultra Ball dice', leaf: 'Leaf dice', ember: 'Ember dice', water: 'Water dice', night: 'Night dice', gold: 'Gold dice', oak: 'Oak dice', timegear: 'Time Gear dice', runes: 'Rune dice', fall: 'Autumn Leaf dice', comet: 'Comet dice', cottoncandy: 'Cotton Candy dice', carousel: 'Carousel dice', custom: 'Make-your-own dice colours' };
export function diceUnlocked(c = me()) {
  const own = c ? [c.type1, c.type2].map((t) => TYPE_DICE[t]).filter(Boolean) : [];
  return new Set(['classic', 'pokeball', ...own, ...(c && Array.isArray(c.dice) ? c.dice : [])]);
}

// "Character sheet only" view (per device): body[data-sheetonly] hides rolling and extras.
export const sheetOnly = () => { try { return localStorage.getItem('dc.sheetonly') === '1'; } catch { return false; } };
export function setSheetOnly(on) {
  try { localStorage.setItem('dc.sheetonly', on ? '1' : ''); } catch { /* ignore */ }
  document.body.toggleAttribute('data-sheetonly', on);
}
// her ask 11-07: TV display mode (per device): the home screen and side overview live in tv.js
export const tvMode = () => { try { return localStorage.getItem('dc.tv') === '1'; } catch { return false; } };
export function setTvMode(on) {
  try { localStorage.setItem('dc.tv', on ? '1' : ''); } catch { /* ignore */ }
  document.body.toggleAttribute('data-tv', on);
}
export function applyTheme() {
  document.body.toggleAttribute('data-sheetonly', sheetOnly());
  document.body.toggleAttribute('data-tv', tvMode());
  window.diceAllowed = store.gmUnlocked() ? null : diceUnlocked();
  { const c = me(); window.cursorAllowed = store.gmUnlocked() ? null : new Set(c && Array.isArray(c.cursors) ? c.cursors : []); refreshCursor(); }
  // her ask 11-07: the theme is saved on the character, so it matches on every browser; this browser's own choice is only the fallback
  let k = me()?.prefs?.theme || 'winter'; if (!me()?.prefs?.theme) { try { k = localStorage.getItem(KEY()) || 'winter'; } catch { /* default */ } }
  if (!unlocked().includes(k)) k = 'woodland';
  const root = document.documentElement; const vars = THEMES[k].vars || {};
  // Table heartbeats and dice rolls don't change the palette. Avoid rewriting every CSS variable.
  if (root.dataset.theme !== k) {
    for (const v of Object.keys(THEMES['type-fire'].vars)) root.style.removeProperty(v);
    for (const [v, val] of Object.entries(vars)) root.style.setProperty(v, val);
    root.dataset.theme = k;
  }
  setLeafFall(k === 'fall');
  setWinterSnow(k === 'winter');
}
// Purely decorative, bounded animation, with no shared state or input handlers.
function setWinterSnow(on) {
  const old = document.querySelector('.winter-snow');
  if (!on) { old?.remove(); return; }
  if (old) return;
  const layer = document.createElement('div');
  layer.className = 'winter-snow'; layer.setAttribute('aria-hidden', 'true');
  for (let i = 0, n = innerWidth < 700 ? 12 : 22; i < n; i++) {
    const flake = document.createElement('i');
    flake.style.cssText = `left:${(i + .5) / n * 100}%;--snow-size:${10 + i % 4 * 4}px;--snow-speed:${15 + i % 8 * 2}s;--snow-delay:-${i * 1.7}s;--snow-drift:${i % 2 ? 35 : -35}px;--snow-y:${(i * 19) % 100}%;`;
    layer.append(flake);
  }
  document.body.prepend(layer);
}
const setTheme = (k) => { try { localStorage.setItem(KEY(), k); } catch { /* ignore */ } if (me()) store.set(`party/${meId()}/prefs/theme`, k); applyTheme(); };

const swatch = (t) => `<span class="th-sw">${t.swatch.map((c) => `<i style="background:${c}"></i>`).join('')}</span>`;

export function openSettings() {
  const c = me(); const cur = document.documentElement.dataset.theme || 'woodland';
  const gm = store.gmUnlocked(); const party = Object.entries(store.get('party') || {}).filter(([, x]) => !x.guest);
  const el = modal(`<h2>⚙️ Settings</h2>
    <h3>👤 Character</h3><p class="small muted">${c ? `Playing as <b>${esc(c.nickname)}</b>.` : 'No character picked on this device.'}</p><button class="btn alt" id="setswitch">🔁 Switch Character</button><div class="themes who-list" id="setwho" hidden></div>
    <h3 style="margin-top:14px">🧭 Tutorial</h3><p class="small muted">A quick tour of what’s new: the app, Friend Zone, battles, the nursery and more.</p><button class="btn alt" id="settour">🧭 Tutorial</button>
    <h3 style="margin-top:14px">📱 App</h3>${appSection()}
    <h3 style="margin-top:14px">🎲 Dice skin</h3><p class="small muted">How your 3D dice look when you roll. You start with Classic, Poké Ball and your type’s set; the GM hands out more as rewards.</p><button class="btn alt" id="setdice">Change dice skin</button>
    <h3 style="margin-top:14px">📄 Character sheet only</h3>
    <label class="check"><input type="checkbox" id="setsheetonly" ${sheetOnly() ? 'checked' : ''}> Just show my stats, moves and items. Hides the roll buttons, actions and extras, for players who roll at the table or on Roll20. (This device only.)</label>
    <h3 style="margin-top:14px">📱 Tablet mode</h3>
    <label class="check"><input type="checkbox" id="settv" ${tvMode() ? 'checked' : ''}> Big tiles around the Friend Zone map, with the guild and mission overview underneath (or at the side on a big screen). Made for a tablet, a phone or a TV at the table. Opens this way every time. (This device only.)</label>
    <div class="winter-gift"><b>Winter gift from the GM</b><span>Everyone has unlocked Winter Wonderland and the Snowflake cursor. Try either below whenever you like.</span></div>
    <h3 style="margin-top:14px">🖱️ Cursor</h3><p class="small muted">Who follows your mouse around the site. (This device only; phones don't show it.)</p>
    <div class="themes">${cursorChoices().map((k) => [k, CURSORS[k]]).map(([k, n]) => `<button class="th ${k === cursorKind() ? 'sel' : ''}" data-cur="${k}"><span>${esc(n)}</span></button>`).join('')}</div>
    <h3 style="margin-top:14px">🎨 Theme</h3>
    <p class="small muted">${c ? `Everyone has Woodland Base and Winter Wonderland. ${esc(c.nickname)} also has their type’s theme. The GM can give out more as rewards.` : 'Woodland Base and Winter Wonderland are available to everyone. Pick a character to unlock your type’s theme.'}</p>
    <div class="themes">${unlocked(c).map((k) => `<button class="th ${k === cur ? 'sel' : ''}" data-th="${k}">${swatch(THEMES[k])}<span>${THEMES[k].icon} ${esc(THEMES[k].name)}</span></button>`).join('')}</div>
    ${gm ? `<details class="small" style="margin-top:14px"><summary><b>GM: give a theme or dice as a reward</b></summary>
      <div class="grid g2" style="margin-top:6px"><select id="gtwho">${party.map(([id, x]) => `<option value="${id}">${esc(x.nickname)}</option>`).join('')}</select>
      <select id="gtwhat">${Object.entries(THEMES).filter(([k]) => k !== 'woodland' && k !== 'winter').map(([k, t]) => `<option value="${k}">${t.icon} ${esc(t.name)}</option>`).join('')}</select></div>
      <button class="btn alt sm" id="gtgo" style="margin-top:6px">🎁 Give theme</button>
      <div class="grid g2" style="margin-top:10px"><select id="gdwho">${party.map(([id, x]) => `<option value="${id}">${esc(x.nickname)}</option>`).join('')}</select>
      <select id="gdwhat">${Object.entries(DICE_REWARDS).map(([k, n]) => `<option value="${k}">🎲 ${esc(n)}</option>`).join('')}</select></div>
      <button class="btn alt sm" id="gdgo" style="margin-top:6px">🎁 Give dice</button>
      <div class="grid g2" style="margin-top:10px"><select id="gcwho">${party.map(([id, x]) => `<option value="${id}">${esc(x.nickname)}</option>`).join('')}</select>
      <select id="gcwhat">${Object.entries(REWARD_CURSORS).map(([k, n]) => `<option value="${k}">🖱️ ${esc(n)}</option>`).join('')}</select></div>
      <button class="btn alt sm" id="gcgo" style="margin-top:6px">🎁 Give cursor</button></details>` : ''}`);
  // Switch Character: show the characters you can pick right here instead of leaving for the Home page.
  $('#setswitch', el).onclick = () => {
    const box = $('#setwho', el); if (!box.hidden) { box.hidden = true; return; }
    const p = Object.values(store.get('party') || {}).filter((x) => !x.guest || x.guest.controller === 'player');
    box.innerHTML = p.length ? p.map((x) => `<button class="th who ${x.id === meId() ? 'sel' : ''}" data-who="${x.id}">${portrait(x, 'sm')}<span><b>${esc(x.nickname)}</b><small>${esc(x.pokemon || '')}</small></span></button>`).join('')
      : '<p class="small muted">No characters at this table yet.</p>';
    box.hidden = false;
    $$('[data-who]', box).forEach((b) => b.onclick = () => { closeModal(); unlockChar(b.dataset.who, () => {
      const t = store.tableCode();
      try { localStorage.setItem('dc.me.' + t, b.dataset.who); localStorage.setItem('dc.joined.' + t, '1'); } catch { /* ignore */ }
      closeModal(); applyTheme();
      if (location.hash === '#/play') window.dispatchEvent(new Event('refreshpage')); else location.hash = '#/play';
      toast(`Now playing as ${(store.get('party') || {})[b.dataset.who]?.nickname || 'your character'}`);
    }); });
  };
  $('#setdice', el).onclick = () => skinPicker();
  $('#settour', el).onclick = () => openTour(c?.id);
  wireAppSection(el);
  $('#setsheetonly', el).onchange = (e) => { setSheetOnly(e.target.checked); window.dispatchEvent(new Event('refreshpage')); };
  $('#settv', el).onchange = (e) => { setTvMode(e.target.checked); closeModal(); location.hash = e.target.checked ? '#/tv' : '#/play'; };
  $$('[data-cur]', el).forEach((b) => b.onclick = () => { setCursorKind(b.dataset.cur); $$('[data-cur]', el).forEach((x) => x.classList.toggle('sel', x === b)); });
  $$('[data-th]', el).forEach((b) => b.onclick = () => { setTheme(b.dataset.th); $$('[data-th]', el).forEach((x) => x.classList.toggle('sel', x === b)); });
  const gd = $('#gdgo', el);
  if (gd) gd.onclick = () => {
    const id = $('#gdwho', el).value; const k = $('#gdwhat', el).value; const x = (store.get('party') || {})[id];
    if (!x) return;
    store.set(`party/${id}/dice`, [...new Set([...(x.dice || []), k])]);
    store.pushLimited('log', { t: Date.now(), text: `${x.nickname} earned ${DICE_REWARDS[k]}!` });
    giftNote(id, '🎲', `New dice: ${DICE_REWARDS[k]}`, k === 'custom' ? 'You can now make your own dice colours! Open ⚙️ Settings → Dice to try them.' : `The GM gave you ${DICE_REWARDS[k]}! Open ⚙️ Settings → Dice to switch to them.`);
    toast(`${x.nickname} can now use ${DICE_REWARDS[k]}`);
  };
  const gc = $('#gcgo', el);
  if (gc) gc.onclick = () => {
    const id = $('#gcwho', el).value; const k = $('#gcwhat', el).value; const x = (store.get('party') || {})[id];
    if (!x) return;
    store.set(`party/${id}/cursors`, [...new Set([...(x.cursors || []), k])]);
    store.pushLimited('log', { t: Date.now(), text: `${x.nickname} earned the ${REWARD_CURSORS[k]}!` });
    giftNote(id, '🖱️', `New cursor: ${REWARD_CURSORS[k]}`, `The GM gave you the ${REWARD_CURSORS[k]}! Open ⚙️ Settings → Cursor to use it (on a computer with a mouse).`);
    toast(`${x.nickname} can now use the ${REWARD_CURSORS[k]}`);
  };
  const g = $('#gtgo', el);
  if (g) g.onclick = () => {
    const id = $('#gtwho', el).value; const k = $('#gtwhat', el).value; const x = (store.get('party') || {})[id];
    if (!x) return;
    store.set(`party/${id}/themes`, [...new Set([...(x.themes || []), k])]);
    store.pushLimited('log', { t: Date.now(), text: `${x.nickname} earned the ${THEMES[k].name} theme!` });
    giftNote(id, THEMES[k].icon, `New theme: ${THEMES[k].name}`, `The GM gave you the ${THEMES[k].name} theme! Open ⚙️ Settings → Theme to put it on.`);
    toast(`${x.nickname} can now use ${THEMES[k].name}`);
  };
}
