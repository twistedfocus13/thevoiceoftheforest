// Character passwords (her ask): a simple word or number per character so nobody plays as someone else by an accidental tap.
// Character PINs are a convenience lock, not server-side access control. Keep the existing shared record format.
// An unlocked GM can open a character and explicitly reveal, change or remove its PIN.
import * as store from './store.js?v=6b0c6791';
import { $, esc, toast } from './util.js?v=6b0c6791';
import { modal, closeModal } from './ui.js?v=6b0c6791';

const norm = (s) => String(s ?? '').trim().toLowerCase();
const key = (id) => `dc.pinok.${store.tableCode()}.${id}`;
const validId = (id) => typeof id === 'string' && id.length > 0 && !id.includes('/') &&
  !['__proto__', 'constructor', 'prototype'].includes(id);
const character = (id) => {
  if (!validId(id)) return null;
  const party = store.get('party');
  return party && Object.prototype.hasOwnProperty.call(party, id) ? party[id] : null;
};
export const pinOf = (id) => {
  if (!validId(id)) return '';
  const value = store.get('pins/' + id);
  // Preserve the old number/string semantics without coercing unexpected shared objects.
  return typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value)) ? String(value || '') : '';
};
const known = (id) => { try { return norm(localStorage.getItem(key(id))) === norm(pinOf(id)); } catch { return false; } };
const remember = (id, p) => { try { localStorage.setItem(key(id), p); } catch { /* ignore */ } };
const nameOf = (id) => character(id)?.nickname || 'this character';

// may this device play as the character right now without asking?
export const charOpen = (id) => !id || (!!character(id) && (store.gmUnlocked() || (!!pinOf(id) && known(id))));

// run go() once this device may play as the character: asks for its password, or to pick one if it has none yet
export function unlockChar(id, go) {
  if (id && !character(id)) return;
  if (charOpen(id)) return go();
  if (!pinOf(id)) return setPin(id, go);
  const el = modal(`<h2>🔒 ${esc(nameOf(id))}</h2><p>Type ${esc(nameOf(id))}’s password to play as them.</p>
    <label class="f">Password<input id="pinin" type="password" autocomplete="off" autocapitalize="none" spellcheck="false"></label>
    <p class="small" id="pinbad" style="color:#b23a2a;font-weight:700" hidden>That’s not it. Ask your GM if you forgot it.</p>
    <button class="btn block" id="pingo" style="margin-top:8px">Unlock</button>`);
  const tryIt = () => {
    if (!character(id)) { closeModal(); toast('That character is no longer available.'); return; }
    const p = $('#pinin', el).value, current = pinOf(id);
    if (!current || norm(p) !== norm(current)) { $('#pinbad', el).hidden = false; $('#pinin', el).select(); return; }
    remember(id, current); closeModal(); go();
  };
  $('#pingo', el).onclick = tryIt;
  $('#pinin', el).onkeydown = (e) => { if (e.key === 'Enter') tryIt(); };
  setTimeout(() => $('#pinin', el)?.focus(), 50);
}

// pick (or, for the GM, change) a character's password
export function setPin(id, go, { later = false } = {}) {
  const mayEdit = () => !!character(id) && (!pinOf(id) || charOpen(id));
  if (!mayEdit()) return;
  const el = modal(`<h2>🔒 Protect ${esc(nameOf(id))}</h2><p>Pick a simple password for ${esc(nameOf(id))} (a word or a few numbers), so nobody plays as them by an accidental tap.
    A player device remembers the password it enters. The GM can reveal it on request.</p>
    <label class="f">New password<input id="pinnew" type="password" autocomplete="new-password" autocapitalize="none" spellcheck="false"></label>
    <p class="small muted">Not a bank vault: don’t reuse a real password.</p>
    <button class="btn block" id="pinsave" style="margin-top:8px">Save password</button>${later ? '<button class="btn alt block" id="pinlater" style="margin-top:8px">Later</button>' : ''}`);
  const save = () => {
    if (!mayEdit()) { closeModal(); toast('That character’s password changed. Open the character again.'); return; }
    const p = $('#pinnew', el).value.trim();
    if (p.length < 2) { toast('At least 2 letters or numbers'); return; }
    store.set('pins/' + id, p); if (!store.gmUnlocked()) remember(id, p); closeModal(); toast(`Password saved for ${nameOf(id)}`); go?.();
  };
  $('#pinsave', el).onclick = save;
  $('#pinnew', el).onkeydown = (e) => { if (e.key === 'Enter') save(); };
  const l = $('#pinlater', el); if (l) l.onclick = () => closeModal();
  setTimeout(() => $('#pinnew', el)?.focus(), 50);
}

// players already playing a character with no password yet get asked once per page load (after any other popup closes)
let nagged = false;
export function askForPin(meId, waited = false) {
  if (nagged || !meId || pinOf(meId) || !character(meId)) return;
  if (!waited) { setTimeout(() => askForPin(meId, true), 2500); return; }   // let the welcome popup open first
  if (document.querySelector('.sheet-bg')) { window.addEventListener('modalclosed', () => setTimeout(() => askForPin(meId, true), 300), { once: true }); return; }
  nagged = true; setPin(meId, null, { later: true });
}

// GM passwords are masked in routine markup and revealed briefly only on an intentional click.
export function gmPinsHTML() {
  if (!store.gmUnlocked()) return '';
  const p = Object.values(store.get('party') || {}).filter((c) => character(c?.id) && (!c.guest || c.guest.controller === 'player'));
  const cards = p.map((c) => {
    const has = !!pinOf(c.id), id = esc(c.id), name = esc(c.nickname);
    return `<div class="row nowrap" style="padding:6px 0;border-bottom:1px dashed var(--cream3)"><b class="grow">${name}</b>
      <span class="pill" data-pin-value>${has ? 'Set' : 'None yet'}</span>
      ${has ? `<button type="button" class="btn alt sm" aria-pressed="false" data-pinreveal="${id}">Reveal</button>` : ''}
      <button type="button" class="btn alt sm" data-pinset="${id}">${has ? 'Change' : 'Set'}</button>
      ${has ? `<button type="button" class="btn bad sm" data-pinclear="${id}">Remove</button>` : ''}</div>`;
  });
  return `<details class="gm-pins" style="margin-top:10px"><summary><b>🔒 Character passwords</b></summary>
    <p class="small muted">Players pick these the first time they play. You can open any character while the GM screen is unlocked.</p>
    ${cards.join('') || '<p class="small muted">No characters yet</p>'}</details>`;
}
export function bindGmPins(root) {
  let hideActive = () => {};
  const section = root.querySelector('.gm-pins');
  section?.addEventListener('toggle', () => { if (!section.open) hideActive(); });
  root.querySelectorAll('[data-pinreveal]').forEach((b) => b.onclick = () => {
    const view = b.closest('.row')?.querySelector('[data-pin-value]');
    if (!view) return;
    const open = b.getAttribute('aria-pressed') === 'true';
    hideActive();
    if (open || !store.gmUnlocked()) return;
    const pin = pinOf(b.dataset.pinreveal);
    if (!pin) return;
    view.textContent = pin;
    b.textContent = 'Hide'; b.setAttribute('aria-pressed', 'true');
    const expiry = setTimeout(() => hide(), 12000);
    function hide() {
      clearTimeout(expiry);
      document.removeEventListener('visibilitychange', hideWhenAway);
      view.textContent = 'Set'; b.textContent = 'Reveal'; b.setAttribute('aria-pressed', 'false');
      if (hideActive === hide) hideActive = () => {};
    }
    const hideWhenAway = () => { if (document.hidden || !b.isConnected || !store.gmUnlocked()) hide(); };
    document.addEventListener('visibilitychange', hideWhenAway);
    hideActive = hide;
  });
  root.querySelectorAll('[data-pinset]').forEach((b) => b.onclick = () => {
    hideActive();
    if (store.gmUnlocked()) setPin(b.dataset.pinset);
  });
  root.querySelectorAll('[data-pinclear]').forEach((b) => b.onclick = () => {
    hideActive();
    const id = b.dataset.pinclear;
    if (!store.gmUnlocked() || !character(id)) return;
    store.set('pins/' + id, null);
    toast(`Password removed for ${nameOf(id)}`);
  });
}
