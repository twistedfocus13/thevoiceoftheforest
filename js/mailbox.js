// Pelipper Post: a little mailbox above each player's name. Once a day every character gets one letter with a
// small solo mission; they roll for it and can earn an item, Poké, a recruit chance or a new place to explore.
// Letters are GM-editable (content/mail). Recruits and new places go on the GM checklist for the GM to play out.
import * as store from './store.js?v=6b0c6791';
import { $, $$, esc, toast, num, pool, uid } from './util.js?v=6b0c6791';
import { modal, closeModal } from './ui.js?v=6b0c6791';
import { merged, editContent } from './content-store.js?v=6b0c6791';
import { logRoll, statVal } from './play.js?v=20261226-winter-art';
import { dailyRoll, hash } from './weather.js?v=6b0c6791';
import { gameSay, gmTodo } from './chatter.js?v=6b0c6791';
import { markWinner } from './sparkle.js?v=6b0c6791';
import { sendFx, unpackFx } from './letterfx.js?v=6b0c6791';

const KINDS = { item: ['🎁', 'Item'], poke: ['💰', 'Poké'], recruit: ['🤝', 'Recruit chance'], place: ['🧭', 'New place'] };
export const MAIL_SCHEMA = [['title', 'Title'], ['from', 'From'], ['text', 'Letter', 'area'], ['attr', 'Roll: attribute (e.g. Insight)'], ['skill', 'Roll: skill (e.g. Alert)'],
  ['need', 'Successes needed', 'number'], ['kind', 'Reward kind', 'select:item|poke|recruit|place'], ['reward', 'Reward (item name ×qty, Poké amount, Pokémon, or place)'], ['fail', 'If it goes wrong (optional)', 'area']];

const LETTERS = [
  { id: 'lost-scarf', title: 'A Scarf in the Wind', from: 'Azurill', attr: 'Insight', skill: 'Alert', need: 1, kind: 'item', reward: 'Oran Berry ×2',
    text: 'My favourite scarf blew away somewhere around Acorn Grove! Could you look for it? I’ll share my berries with you!' },
  { id: 'berry-run', title: 'Berry Delivery', from: 'Kecleon Shop', attr: 'Dexterity', skill: 'Athletic', need: 1, kind: 'poke', reward: '150',
    text: 'A crate of berries needs to get from the gate to the Miltankshack before they spoil. Quick feet, please!' },
  { id: 'echo-noise', title: 'Humming Under the Roots', from: 'Whismur', attr: 'Insight', skill: 'Nature', need: 2, kind: 'place', reward: 'A hollow under the great tree’s roots at Acorn Grove',
    text: 'Something keeps humming under the big tree roots at Acorn Grove at night. I’m too scared to look. Will you find out what it is?' },
  { id: 'shy-visitor', title: 'A Shy Visitor', from: 'Chansey', attr: 'Cute', skill: 'Allure', need: 2, kind: 'recruit', reward: 'Pichu',
    text: 'A little Pichu keeps peeking into the infirmary but runs off whenever anyone says hello. Maybe you can make friends?' },
  { id: 'tide-shells', title: 'Pretty Pebbles', from: 'Shellos', attr: 'Dexterity', skill: 'Nature', need: 1, kind: 'item', reward: 'Pecha Berry',
    text: 'The stream by Fernshade Camp is low today! Help me gather shiny pebbles before it fills back up?' },
  { id: 'stuck-cart', title: 'Stuck Cart', from: 'Bidoof', attr: 'Strength', skill: 'Athletic', need: 2, kind: 'poke', reward: '250',
    text: 'Golly, my cart’s wheel is stuck in the mud right outside the Woodland Base gate. Could you give it a big push, yup yup?' },
  { id: 'falls-path', title: 'The Old Lookout', from: 'Old Torkoal', attr: 'Insight', skill: 'Stealth', need: 2, kind: 'place', reward: 'An old lookout hidden above Woodland Base',
    text: 'When I was young there was a lookout up in the trees above Woodland Base. My eyes are too smoky to find it now. Is it still there?' },
  { id: 'lost-egg', title: 'The Lost Egg', from: 'Happiny', attr: 'Vitality', skill: 'Alert', need: 1, kind: 'item', reward: 'Reviver Seed',
    text: 'I was looking after a round white stone in Fernshade Camp and now it’s gone! Please help me find it. It’s very important (it might be an egg)!' },
  { id: 'cliff-song', title: 'A Song at Dusk', from: 'Jigglypuff', attr: 'Cool', skill: 'Perform', need: 2, kind: 'recruit', reward: 'Swablu',
    text: 'A Swablu sings on the mess hall roof every evening, all alone. I think it wants someone to sing back!' },
  { id: 'mail-mixup', title: 'Mail Mix-up', from: 'Pelipper Post', attr: 'Clever', skill: 'Etiquette', need: 1, kind: 'poke', reward: '100',
    text: 'Oh dear, a whole bag of letters got muddled in the rain. Could you help sort them back to the right homes around Woodland Base?' },
  { id: 'ruins-glow', title: 'A Glow in the Ferns', from: 'Natu', attr: 'Special', skill: 'Channel', need: 2, kind: 'place', reward: 'A glowing clearing hidden past Fernshade Camp',
    text: 'I saw a light flicker deep in the ferns past Fernshade Camp, where there was only shade before. The future feels… curious.' },
  { id: 'bully-trouble', title: 'Trouble at the Pond', from: 'Lotad', attr: 'Tough', skill: 'Intimidate', need: 1, kind: 'item', reward: 'Apple ×2',
    text: 'Some big Pokémon keep splashing us out of the little pond behind storage. Could you ask them nicely (or not so nicely) to stop?' },
];
export const letters = () => merged('mail', LETTERS);

const meId = () => { try { return localStorage.getItem('dc.me.' + store.tableCode()) || ''; } catch { return ''; } };
const today = () => dailyRoll().day;
const slot = (id) => store.get('mail/' + id) || {};
// everyone gets their own letter each day; the same on every device at the table
export function letterFor(c, day = today()) {
  const all = letters().filter((l) => l.title); if (!all.length) return null;
  return all[Math.floor(hash(`${store.tableCode()}|mail|${day}|${c.id}`) * all.length)];
}
// gift notes (her ask 10-27): when the GM gives a theme or dice, a note lands in that player's mailbox (giftmail/<id>/<note>)
export function giftNote(id, icon, title, text, extra = {}) { store.set(`giftmail/${id}/${uid()}`, { t: Date.now(), icon, title, text, ...(extra.attach ? { attach: extra.attach } : {}) }); }
// her ask 11-01: a gift waits in its envelope (attach = { poke } or { item, qty }) until the player opens their mail
const attachText = (a) => (a.poke ? `${num(a.poke).toLocaleString()} Poké` : `${num(a.qty) > 1 ? num(a.qty) + '× ' : ''}${a.item}`);
function claim(c, k) {
  const n = store.get(`giftmail/${c.id}/${k}`); if (!n || !n.attach || n.claimed) return null;
  store.set(`giftmail/${c.id}/${k}/claimed`, Date.now()); const a = n.attach;
  if (a.poke) store.update('party/' + c.id, (x) => ({ ...x, poke: num(x?.poke) + num(a.poke) }));
  else if (a.item) {
    const same = Object.entries(store.get('bag') || {}).find(([, x]) => x && x.owner === c.id && String(x.name).toLowerCase() === String(a.item).toLowerCase());
    if (same) store.set(`bag/${same[0]}/qty`, num(same[1].qty) + Math.max(1, num(a.qty))); else store.set('bag/' + uid(), { name: a.item, qty: Math.max(1, num(a.qty)), owner: c.id });
  }
  return { ...a, from: (n.title.match(/from (.+)$/) || [])[1] || '' };
}
async function unpackAll(c, box) {
  const todo = giftsOf(c).filter(([, n]) => n.attach && !n.claimed).reverse();
  for (const [k] of todo) {
    const a = claim(c, k); if (!a) continue;
    await unpackFx(a.from, attachText(a), a.poke ? 'poke' : a.item);
    const row = box.querySelector(`[data-note="${k}"] .gn-att`); if (row) row.textContent = `✔ ${attachText(a)} went into your bag`;
  }
}
const giftsOf = (c) => Object.entries(store.get('giftmail/' + c.id) || {}).filter(([, n]) => n && n.title).sort((a, b) => num(b[1].t) - num(a[1].t));
const unreadGifts = (c) => giftsOf(c).filter(([, n]) => !n.read);
export const mailWaiting = (c) => !!c && ((!!letterFor(c) && slot(c.id).day !== today()) || unreadGifts(c).length > 0);

const rewardText = (l) => l.kind === 'poke' ? `${num(l.reward).toLocaleString()} Poké` : l.kind === 'recruit' ? `A chance to recruit ${l.reward}` : l.reward;
const letterHTML = (l) => `<div class="mail-letter"><div class="mail-from">✉️ From <b>${esc(l.from || 'Someone')}</b></div>
  <h3>${esc(l.title)}</h3><p>${esc(l.text)}</p>
  <div class="mail-meta"><span class="pill">🎲 ${esc(l.attr || 'Insight')} + ${esc(l.skill || 'Alert')} · need ${num(l.need) || 1}</span><span class="pill">${KINDS[l.kind]?.[0] || '🎁'} ${esc(rewardText(l))}</span></div></div>`;

function giveReward(c, l) {
  if (l.kind === 'poke') { store.update('party/' + c.id, (x) => ({ ...x, poke: num(x?.poke) + num(l.reward) })); return; }
  if (l.kind === 'item') {
    const m = String(l.reward).match(/^(.*?)\s*[×x]\s*(\d+)$/); const name = (m ? m[1] : l.reward).trim(); const q = m ? num(m[2]) : 1;
    const same = Object.entries(store.get('bag') || {}).find(([, b]) => b.name.toLowerCase() === name.toLowerCase() && b.owner === c.id);
    if (same) store.set(`bag/${same[0]}/qty`, num(same[1].qty) + q); else store.set('bag/' + uid(), { name, qty: q, owner: c.id });
    return;
  }
  gmTodo(l.kind === 'recruit' ? `${c.nickname} earned a chance to recruit ${l.reward} (mail: “${l.title}”)` : `${c.nickname} discovered a new place: ${l.reward} (mail: “${l.title}”)`, 'mail');
}

function go(c, l, box) {
  if (slot(c.id).day === today()) return;
  const dice = Math.max(1, statVal(c, l.attr || 'Insight') + statVal(c, l.skill || 'Alert'));
  const r = pool(dice); const need = num(l.need) || 1; const ok = r.succ >= need;
  store.set('mail/' + c.id, { day: today(), id: l.id, res: ok ? 'win' : 'lose', t: Date.now(), dice: r.dice, succ: r.succ });
  logRoll(c.nickname, `Mail — ${l.title} (${l.attr} + ${l.skill})`, r.dice, `${r.succ}/${need} success${need === 1 ? '' : 'es'} · ${ok ? rewardText(l) : 'not this time'}`);
  if (ok) {
    giveReward(c, l); markWinner(c.id, 'mail');
    store.pushLimited('log', { t: Date.now(), text: `${c.nickname} finished a mail mission: ${l.title} (${rewardText(l)}).` });
    gameSay('Pelipper', 'do', `drops off a thank-you note from ${l.from}: ${c.nickname} finished “${l.title}”!`, 'mail', c.nickname);
  }
  playMission(box, l, r.dice, need, ok);
}

// Her ask 11-19 "make this more dynamic": the mission plays out instead of jumping straight to the result.
// Pelipper swoops past, the dice tumble in one at a time (4+ = a success, glows gold), the meter fills toward
// "need", then a stamp slams on the letter (win: reward burst; lose: a gentle shake + a thank-you note drifts up).
const stampHTML = (res) => `<div class="mail-stamp mr-${res}">${res === 'win' ? 'DONE!' : 'TRY AGAIN TOMORROW'}</div>`;
const diceHTML = (dice, need, shown = dice.length) => {
  const succ = dice.slice(0, shown).filter((d) => d >= 4).length;
  return `<div class="mail-dice">${dice.map((d, i) => `<span class="mdie ${d >= 4 ? 'hit' : d === 1 ? 'one' : ''} ${i < shown ? 'in' : ''}">${d}</span>`).join('')}</div>
    <div class="mail-meter"><span class="mm-fill" style="width:${Math.min(100, (succ / need) * 100)}%"></span><span class="mm-text">${succ} / ${need} success${need === 1 ? '' : 'es'}</span></div>`;
};

function playMission(box, l, dice, need, ok) {
  const act = $('.mail-act', box); const letter = $('.mail-letter', box);
  const finish = () => {
    if (!act.isConnected) return;
    act.innerHTML = diceHTML(dice, need) + resultHTML(l, ok ? 'win' : 'lose', true);
    if (letter) { letter.insertAdjacentHTML('beforeend', stampHTML(ok ? 'win' : 'lose')); letter.classList.add(ok ? 'mail-won' : 'mail-lost'); }
    if (ok) rewardBurst(act, KINDS[l.kind]?.[0] || '🎁');
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
  act.innerHTML = `<div class="mail-fly"><span>🐦</span></div><p class="small muted mail-wait">Pelipper is on the way…</p>${diceHTML(dice, need, 0)}`;
  const step = Math.max(160, Math.min(380, 2200 / dice.length));
  dice.forEach((_, i) => setTimeout(() => {
    if (!act.isConnected) return;
    const meter = act.querySelector('.mail-meter'); const dieRow = act.querySelector('.mail-dice');
    const fresh = document.createElement('div'); fresh.innerHTML = diceHTML(dice, need, i + 1);
    dieRow.children[i].replaceWith(fresh.querySelector('.mail-dice').children[i]);
    meter.replaceWith(fresh.querySelector('.mail-meter'));
    if (dice[i] >= 4) { const m = act.querySelector('.mail-meter'); m.classList.add('bump'); if (dice.slice(0, i + 1).filter((d) => d >= 4).length >= need) m.classList.add('full'); }
  }, 900 + i * step));
  setTimeout(finish, 900 + dice.length * step + 450);
}

function rewardBurst(anchor, icon) {
  const r = anchor.getBoundingClientRect(); const layer = document.createElement('div'); layer.className = 'mburst';
  const set = [icon, '✨', '⭐', icon, '💌'];
  for (let i = 0; i < 36; i++) {
    const p = document.createElement('span'); const ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5; const dist = 60 + Math.random() * 180;
    p.textContent = set[i % set.length];
    p.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + 30}px;--dx:${Math.cos(ang) * dist}px;--dy:${Math.sin(ang) * dist}px;--fall:${160 + Math.random() * 160}px;--rot:${(Math.random() - 0.5) * 700}deg;--s:${0.8 + Math.random() * 0.9};animation-delay:${Math.random() * 0.2}s;animation-duration:${1.6 + Math.random() * 0.9}s`;
    layer.appendChild(p);
  }
  document.body.appendChild(layer); setTimeout(() => layer.remove(), 3200);
}

const resultHTML = (l, res, anim = false) => `<div class="mail-res mr-${res} ${anim ? 'anim' : ''}">${res === 'win'
  ? `<div class="big">Mission done! ${KINDS[l.kind]?.[0] || '🎁'}</div><p>${l.kind === 'item' ? `${esc(l.reward)} went into your bag.` : l.kind === 'poke' ? `+${num(l.reward).toLocaleString()} Poké!` : l.kind === 'recruit' ? `You made friends with ${esc(l.reward)}! Your GM will play out the recruiting.` : `You found <b>${esc(l.reward)}</b>! Your GM will tell you what’s there.`}</p><p class="small muted">New mail arrives tomorrow.</p>`
  : `<div class="big">Not this time…</div><p>${esc(l.fail || 'It didn’t work out today, but they thank you for trying.')}</p>${anim ? `<div class="mail-thanks">💌</div>` : ''}<p class="small muted">New mail arrives tomorrow.</p>`}</div>`;

export function openMailbox(c) {
  if (!c) return;
  const l = letterFor(c); const s = slot(c.id); const done = s.day === today();
  const gm = store.gmUnlocked();
  const gifts = giftsOf(c).slice(0, 40); const fresh = new Set(unreadGifts(c).map(([k]) => k));
  const box = modal(`<h2>📬 Pelipper Post</h2>
    <div class="mail-tools"><button class="btn sm" id="mailnew">✏️ New mail</button>${gifts.length ? `<button class="btn alt sm" id="maildelall">🗑️ Delete all read</button>` : ''}</div>
    ${gifts.length ? `<div class="gift-notes">${gifts.map(([k, n]) => `<div class="gift-note ${fresh.has(k) ? 'new' : ''}" data-note="${esc(k)}"><span class="gn-icon">${esc(n.icon || '🎁')}</span><span class="grow"><b>${esc(n.title)}</b>${fresh.has(k) ? ' <span class="pill">New!</span>' : ''}<br><span class="small gn-text">${esc(n.text)}</span>${n.attach ? `<br><span class="small gn-att">${n.claimed ? `✔ ${esc(attachText(n.attach))} went into your bag` : `📎 ${esc(attachText(n.attach))} inside the envelope`}</span>` : ''}${n.fromId && n.fromId !== c.id && store.get('party/' + n.fromId) ? `<br><button class="btn alt sm gn-reply" data-reply="${esc(n.fromId)}">↩️ Reply</button>` : ''}</span><button class="gn-del" data-del="${esc(k)}" title="Delete this mail" aria-label="Delete this mail">🗑️</button></div>`).join('')}</div>` : ''}<p class="small muted">One letter a day for ${esc(c.nickname)}. Help out and earn a reward!</p>
    ${l ? (done ? letterHTML(l).replace(/<\/div>$/, `${stampHTML(s.res)}</div>`).replace('class="mail-letter"', `class="mail-letter ${s.res === 'win' ? 'mail-won' : 'mail-lost'} still"`) : letterHTML(l)) : '<p class="muted">No mail today.</p>'}
    <div class="mail-act result">${!l ? '' : done ? (Array.isArray(s.dice) && s.dice.length ? diceHTML(s.dice, num((letters().find((x) => x.id === s.id) || l).need) || 1) : '') + resultHTML(letters().find((x) => x.id === s.id) || l, s.res) : '<button class="btn block" id="mailgo">Take the mission 🎲</button>'}</div>
    ${gm ? `<h3 style="margin-top:16px">Letters (GM)</h3><ul class="mail-list">${letters().map((x) => `<li><span class="grow">${KINDS[x.kind]?.[0] || '🎁'} ${esc(x.title || '(untitled)')}</span><button class="btn alt sm" data-mailed="${esc(x.id)}">Edit</button></li>`).join('')}</ul>
      <button class="btn alt" id="mailadd">Add a letter</button>${done ? ' <button class="btn alt" id="mailreset">Let them try again today</button>' : ''}` : ''}`);
  box.classList.add('mail-sheet');
  fresh.forEach((k) => store.set(`giftmail/${c.id}/${k}/read`, true));
  setTimeout(() => unpackAll(c, box), 400);
  const g = $('#mailgo', box); if (g) g.onclick = () => { g.disabled = true; go(c, l, box); };
  $('#mailnew', box).onclick = () => writeMail(c);
  $$('[data-reply]', box).forEach((b) => b.onclick = () => writeMail(c, b.dataset.reply));
  $$('[data-del]', box).forEach((b) => b.onclick = () => {
    store.set(`giftmail/${c.id}/${b.dataset.del}`, null);
    const row = b.closest('.gift-note'); row.classList.add('gone'); setTimeout(() => row.remove(), 250);
  });
  const da = $('#maildelall', box);
  if (da) da.onclick = () => {
    const read = giftsOf(c).filter(([k, n]) => n.read || fresh.has(k));
    if (!read.length) return toast('Nothing to delete.');
    if (!confirm(`Delete ${read.length} read mail${read.length === 1 ? '' : 's'}?`)) return;
    read.forEach(([k]) => store.set(`giftmail/${c.id}/${k}`, null));
    $$('.gift-note', box).forEach((r) => r.remove()); toast('Mailbox cleaned up!');
  };
  $$('[data-mailed]', box).forEach((b) => b.onclick = () => editContent('mail', MAIL_SCHEMA, letters().find((x) => x.id === b.dataset.mailed), { title: 'Edit letter' }));
  const a = $('#mailadd', box); if (a) a.onclick = () => editContent('mail', MAIL_SCHEMA, null, { title: 'New letter' });
  const rs = $('#mailreset', box); if (rs) rs.onclick = () => { store.set('mail/' + c.id, null); closeModal(); toast('Mail reset for today'); };
}

// New mail (her ask 10-29): write a letter to another character (or everyone). It lands in their Pelipper Post like a
// gift note, flies into their mailbox, and can be replied to.
export function writeMail(c, toId = '') {
  const party = store.get('party') || {};
  const others = Object.values(party).filter((x) => x.id !== c.id && (!x.guest || x.guest.controller === 'player')).sort((a, b) => String(a.nickname).localeCompare(b.nickname));
  const box = modal(`<h2>✏️ New mail</h2><p class="small muted">Pelipper will fly it straight to their mailbox.</p>
    <label class="f">To<select id="mwto">${others.map((x) => `<option value="${esc(x.id)}" ${x.id === toId ? 'selected' : ''}>${esc(x.nickname)}</option>`).join('')}<option value="*">📢 Everyone at the table</option></select></label>
    <label class="f">Subject (optional)<input id="mwsub" maxlength="60" placeholder="Hello!"></label>
    <label class="f">Letter<textarea id="mwtext" rows="6" maxlength="1000" placeholder="Write your letter…"></textarea></label>
    <button class="btn block" id="mwsend" style="margin-top:10px">📮 Send with Pelipper</button>`);
  $('#mwsend', box).onclick = () => {
    const to = $('#mwto', box).value; const sub = $('#mwsub', box).value.trim(); const text = $('#mwtext', box).value.trim();
    if (!text) return toast('Write something first!');
    const ids = to === '*' ? others.map((x) => x.id) : [to];
    for (const id of ids) store.set(`giftmail/${id}/${uid()}`, { t: Date.now(), icon: '✉️', title: `${sub ? sub + ' · ' : ''}A letter from ${c.nickname}`, text, fromId: c.id });
    closeModal();
    sendFx(to === '*' ? 'everyone' : party[to]?.nickname || 'them', sub || 'A letter', text.length > 120 ? text.slice(0, 117) + '…' : text);
  };
}

export const openMyMailbox = () => openMailbox((store.get('party') || {})[meId()]);
