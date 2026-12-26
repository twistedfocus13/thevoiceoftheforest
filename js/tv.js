// her ask 11-07: TV display mode for in-person sessions. A home screen of big flat tiles (Echo Show / Windows 8 feel)
// around the Friend Zone, and an overview panel that stays at the side on every page. Turned on in Settings, per device.
// This screen faces the whole table, so nothing here may show hidden missions or other GM-only data.
import * as store from './store.js?v=6b0c6791';
import { $, esc, num } from './util.js?v=6b0c6791';
import { tvMode, openSettings } from './theme.js?v=20261226-winter-art';
import { renderFriendZone, locations } from './friendzone.js?v=20261226-winter-art';
import { missionBy, GUILD_ICON, rankFor, shop } from './guild.js?v=20261226-winter-art';
import { renderMessHall, renderRoster, rosterAllowed, liveTeamFx, fxLeftHTML } from './play.js?v=20261226-winter-art';
import { renderNurseryParty } from './nursery.js?v=20261226-winter-art';
import { chatterLatestHTML } from './chatter.js?v=6b0c6791';
import { currentWeather, WEATHERS, wxFxHTML, wxIconHTML, showWeather } from './weather.js?v=6b0c6791';
import { sitePages } from './sitepages.js?v=6b0c6791';
import { openBase, hasBase } from './mybase.js?v=20261226-winter-art';
import { topPatron } from './vault.js?v=20261226-winter-art';
import { portrait, modal } from './ui.js?v=6b0c6791';
import { games } from './games.js?v=20261226-winter-art';
import { DRILLS } from './gym.js?v=20261226-winter-art';
import { ranks } from './rulebook.js?v=20261226-winter-art';
import { sideActionsHTML, bindSideActions } from './hotbar.js?v=20261226-winter-art';

// her ask 11-07: the Bases tile (in place of GM): every character's base as a door to knock on, like igloos on a map
function renderBases(main) {
  const p = Object.values(store.get('party') || {}).filter((c) => c && !c.guest).sort((a, b) => String(a.nickname).localeCompare(String(b.nickname)));
  main.innerHTML = `<div class="tv-page"><h1>🏡 Whose base shall we visit?</h1>
    <div class="tv-bases">${p.map((c) => `<button class="tv-base ${hasBase(c) ? '' : 'none'}" data-base="${esc(c.id)}">${portrait(c, 'sm')}<b>${esc(c.nickname)}</b><small>${hasBase(c) ? 'Visit their base' : 'No base yet'}</small></button>`).join('') || '<p class="muted">No characters yet.</p>'}</div></div>`;
  main.querySelectorAll('[data-base]').forEach((b) => b.onclick = () => openBase(b.dataset.base, { from: b }));
}
// her ask 11-07: the WHOLE TEAM effects show as buffs under the clock; hovering or tapping one shows its description and
// the once-each check boxes (tick who has used it), the same ones as on the Play page
const teamFx = () => liveTeamFx();
const buffsHTML = () => { const fx = teamFx();
  return fx.length ? `<div class="tv-buffs">${fx.map(([id, x]) => `<button type="button" class="tv-buff" data-buff="${esc(id)}" aria-label="${esc(x.name)}">${esc(x.name)}${fxLeftHTML(x)}</button>`).join('')}</div>` : ''; };
const buffBody = (id) => { const f = store.get('teamfx/' + id); if (!f) return '';
  const used = f.used || {}; const p = Object.values(store.get('party') || {}).filter((c) => c && !c.guest);
  return `<div class="tv-buff-name">${esc(f.name)}${f.exhaust ? ' <span class="pill">once each</span>' : ''}${fxLeftHTML(f)}</div>${f.text ? `<p class="small">${esc(f.text)}</p>` : '<p class="small muted">No description.</p>'}
    ${f.exhaust ? `<div class="tfx-used">${p.map((c) => `<label><input type="checkbox" data-tvfx="${esc(id)}" data-who="${esc(c.id)}" ${used[c.id] ? 'checked' : ''}> ${esc(c.nickname)}</label>`).join('')}</div>` : ''}`; };
const bindBuffBoxes = (el) => el.querySelectorAll('[data-tvfx]').forEach((b) => b.onchange = () => store.set(`teamfx/${b.dataset.tvfx}/used/${b.dataset.who}`, b.checked || null));
let buffPop = null; let buffHide = 0;
const hideBuff = () => { clearTimeout(buffHide); buffHide = setTimeout(() => { buffPop?.remove(); buffPop = null; }, 250); };
function showBuff(btn) {
  clearTimeout(buffHide); buffPop?.remove();
  buffPop = document.createElement('div'); buffPop.className = 'tv-buff-pop'; buffPop.dataset.buff = btn.dataset.buff; buffPop.innerHTML = buffBody(btn.dataset.buff);
  document.body.append(buffPop); bindBuffBoxes(buffPop);
  buffPop.onmouseenter = () => clearTimeout(buffHide); buffPop.onmouseleave = hideBuff;
  const r = btn.getBoundingClientRect(); const w = buffPop.offsetWidth; const h = buffPop.offsetHeight;
  buffPop.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
  buffPop.style.top = (r.bottom + 6 + h < innerHeight ? r.bottom + 6 : Math.max(8, r.top - h - 6)) + 'px';
}
function bindBuffs(side) {
  side.querySelectorAll('[data-buff]').forEach((b) => {
    b.onmouseenter = () => showBuff(b); b.onmouseleave = hideBuff;
    b.onclick = () => { buffPop?.remove(); buffPop = null; modal(`<h2>WHOLE TEAM effect</h2><div class="tv-buff-sheet">${buffBody(b.dataset.buff)}</div>`, (el) => bindBuffBoxes(el)); };
  });
  // the table changed while a buff's box was open: refresh its ticks
  if (buffPop) { const id = buffPop.dataset.buff; if (store.get('teamfx/' + id)) { buffPop.innerHTML = buffBody(id); bindBuffBoxes(buffPop); } else { buffPop.remove(); buffPop = null; } }
}

// Living dashboard cards use the established scene artwork and public game facts.
// The map itself remains the centerpiece, and every original route stays intact.
const publicParty = () => Object.values(store.get('party') || {}).filter(c=>c && !c.guest && !c.hidden);
const WIDGETS = {
  characters: { href:'#/tv/hall', name:'Characters', art:'assets/banners/messhall.jpg', hint:'Guild roster', wide:true },
  guild: { href:'#/guild', name:'Guild', art:'assets/banners/guilds.jpg', hint:'Rank progress' },
  vault: { href:'#/vault', name:'Vault', art:'assets/banners/items_treasure.jpg', hint:'Guild bank' },
  shop: { href:'#/shop', name:'Shop', art:'assets/banners/guild_shop_hd.jpg', hint:'Guild supplies' },
  merchant: { href:'#/merchant', name:'Merchant', art:'assets/merchant/caravan_table.jpg', hint:'Traveling caravan' },
  games: { href:'#/games', name:'Games', art:'assets/cards/dance.png', hint:'Activities & outings', wide:true },
  nursery: { href:'#/tv/nursery', name:'Nursery', art:'assets/friendzone/woodland_fernshade.jpg', hint:'Fernshade Camp' },
  gym: { href:'#/gym', name:'Gym', art:'assets/friendzone/woodland_trail.jpg', hint:'Training grounds' },
  rules: { href:'#/rules', name:'Rulebook', art:'assets/friendzone/woodland_guild_inside.jpg', hint:'Field guide' },
  bases: { href:'#/tv/bases', name:'Bases', art:'assets/friendzone/woodland_mossy.jpg', hint:'Home & friends' },
};
const LEFT = ['characters','guild','vault','shop','merchant'];
const RIGHT = ['games','nursery','gym','rules','bases'];
const plural = (n,one,many=one+'s') => `${n} ${n===1?one:many}`;
const widgetInfo = key => {
  const party=publicParty();
  if(key==='characters') return {value:plural(party.length,'character'), lines:party.map(c=>c.nickname || c.pokemon || 'Explorer'), extra:party.slice(0,5).map(c=>portrait(c,'sm')).join('')};
  if(key==='games') {const list=games().filter(g=>g && !g.hidden && g.group!=='Gambling Games' && g.kind);return {value:plural(list.length,'activity','activities'),lines:list.filter(g=>g.name).map(g=>g.name),extra:['wagon','beach','dance','shelter'].map(n=>`<img alt="" src="assets/cards/${n}.png">`).join('')};}
  if(key==='nursery') { const ids=new Set(party.map(c=>c.id)); const list=Object.entries(store.get('nursery')||{}).filter(([id,b])=>ids.has(id)&&b&&!b.recruited);const eggs=list.filter(([,b])=>Number(b.stage)===0).length;return {value:plural(list.length,'nursery friend'),lines:[`${plural(eggs,'egg')} waiting to hatch`,`${plural(list.length-eggs,'hatched buddy','hatched buddies')}`],extra:'<img class="tv-buddy" src="assets/nursery/egg.png" alt="">'};}
  if(key==='gym') {return {value:plural(DRILLS.length,'drill'),lines:[String(store.get('gym/coach')||'Coach Hariyama'),...DRILLS.map(d=>d.name)],extra:'<img class="tv-buddy" src="assets/portraits/hariyama.png" alt="">'};}
  if(key==='shop') {const stock=shop().filter(s=>s && s.stock!==0&&!s.hidden);return {value:plural(stock.length,'supply','supplies'),lines:stock.map(s=>`${s.name} · ${num(s.price)} Poké`)};}
  if(key==='merchant') {const m=store.get('merchant')||{};const brother=String(m.brother||'Slash');if(m.away||m.bros?.[brother]?.gone)return {value:'Caravan away',lines:['Visit when the merchant returns']};const slots=Array.isArray(m.slots)?m.slots.filter(s=>s&&!s.sold&&s.name):[];return {value:brother,lines:slots.length?slots.map(s=>String(s.name)):['Browse today’s wares']};}
  if(key==='rules') return {value:plural(sitePages().length,'guide page'),lines:['How to play','Guild ranks and missions','Items and field mechanics'],extra:'<svg class="tv-book-art" viewBox="0 0 40 28" aria-hidden="true"><path d="M2 3c7-2 12-1 18 4 6-5 11-6 18-4v22c-7-2-12 0-18 3-6-3-11-5-18-3z" fill="#e8ce98" stroke="#80613d" stroke-width="2"/><path d="M20 7v20M6 9l9 2M6 14l9 2M25 11l9-2M25 16l9-2" stroke="#a48558" stroke-width="1.5" fill="none"/></svg>'};
  if(key==='bases') {const list=party.filter(hasBase);return {value:plural(list.length,'base'),lines:list.map(c=>`${c.nickname||c.pokemon||'Explorer'}’s base`)};}
  return {value:'',lines:[]};
};
const rankMini = k => { const g=store.get(k==='vanguard'?'vanguard':'guild')||{}, gp=num(g.gp),r=rankFor(gp);const next=ranks().find(x=>x.gp!=null&&x.gp>gp);const ratio=next?Math.max(0,Math.min(100,100*(gp-(r?.gp||0))/Math.max(1,next.gp-(r?.gp||0)))):100;
  return `<a class="tv-mini tv-rank-mini" href="#/guild"><span class="tv-guild-name ${k}">${k==='vanguard'?'Vanguard':'Woodland'}</span><b>${gp} GP</b><small>${esc(r?.name||'')}</small><span class="tv-rank-track" aria-label="${next?`${Math.round(ratio)} percent to next rank`:'Highest rank'}"><i style="width:${ratio.toFixed(1)}%"></i></span></a>`;};
const bankMini = k => {const g=store.get(k==='vanguard'?'vanguard':'guild')||{};return `<a class="tv-mini" href="#/vault/${k}"><span class="tv-guild-name ${k}">${k==='vanguard'?'Vanguard':'Woodland'}</span><b>${num(g.money).toLocaleString()} Poké</b><small>Bank</small></a>`;};
const guildContent=key=>['woodland','vanguard'].map(key==='guild'?rankMini:bankMini).join('');
const patronText=()=>{const p=topPatron();return p?`Top patron: ${p.name} · ${num(p.best).toLocaleString()} Poké`:'No patron yet';};
let widgetPhase=0;
const widgetTile=key=>{const w=WIDGETS[key],art=`--widget-art:url('../${w.art}')`;
 if(key==='guild'||key==='vault')return `<section class="tv-tile tv-widget tv-widget-stack tv-guild" data-widget="${key}" style="${art}"><a class="tv-gmain tv-widget-head" href="${w.href}"><span class="tv-widget-kicker">${w.hint}</span><b class="tv-lb">${w.name}</b></a><div class="tv-minis" data-widget-minis="${key}">${guildContent(key)}</div>${key==='vault'?`<small class="tv-widget-patron">${esc(patronText())}</small>`:''}</section>`;
 const d=widgetInfo(key);return `<a class="tv-tile tv-widget${w.wide?' wide':''}" data-widget="${key}" style="${art}" href="${w.href}"><span class="tv-widget-kicker">${w.hint}</span><b class="tv-lb">${w.name}</b>${['characters','games','nursery','gym','rules'].includes(key)?`<span class="tv-widget-art" aria-hidden="true">${d.extra||''}</span>`:''}<span class="tv-widget-value">${esc(d.value)}</span><small class="tv-widget-detail">${esc(d.lines[widgetPhase%Math.max(1,d.lines.length)]||'Explore')}</small></a>`;};
function refreshWidgets(advance=false){const root=document.querySelector('.tv-home');if(!root||document.hidden)return;if(advance)widgetPhase++;
 for(const el of root.querySelectorAll('[data-widget]')){const key=el.dataset.widget;if(!WIDGETS[key])continue;
   if(key==='guild'||key==='vault'){const m=el.querySelector('[data-widget-minis]');const html=guildContent(key);if(m&&m.dataset.rendered!==html&&!m.contains(document.activeElement)){m.innerHTML=html;m.dataset.rendered=html;}const patron=el.querySelector('.tv-widget-patron');if(patron)patron.textContent=patronText();continue;}
   const d=widgetInfo(key),value=el.querySelector('.tv-widget-value'),detail=el.querySelector('.tv-widget-detail'),art=el.querySelector('.tv-widget-art');
   if(value&&value.textContent!==d.value)value.textContent=d.value;
   const text=d.lines[widgetPhase%Math.max(1,d.lines.length)]||'Explore';if(detail&&detail.textContent!==text){detail.textContent=text;detail.classList.remove('changed');void detail.offsetWidth;detail.classList.add('changed');}
   if(art&&art.dataset.html!==(d.extra||'')){art.innerHTML=d.extra||'';art.dataset.html=d.extra||'';}
 }
}
// Only rotate truthful information while the dashboard is visible; no polling or writes.
setInterval(()=>refreshWidgets(!matchMedia('(prefers-reduced-motion: reduce)').matches),6500);
const smallIcon=(name)=>name==='settings'?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16M8 5v4m8 1v4m-6 1v4"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10"/><circle cx="12" cy="6.5" r="1"/></svg>';

// the Friend Zone for the story so far. Woodland Base is the only one built; its chapter trails open as the chapter goes up.
const currentZone = () => locations()[0];
let shownChapter = null;
// her ask 11-07: the chapter bar opens that chapter's story page (the Story overview if the chapter has no page yet)
const chapterLink = (n) => { const p = sitePages().find((x) => x.key.includes(`_chapter-${n}-`)); return `#/rules/site/${p ? p.key : 'story-guild-rank-progression'}`; };

// TV-only pages (her ask 11-07): everyone at once instead of one player's view
export const tvHome = () => /^#?\/?(tv\/?)?$/.test(location.hash);
export function renderTV(main, rest = []) {
  // her ask 11-08: Nimbi or the GM get every PC + NPC sheet here; everyone else the Mess Hall
  if (rest[0] === 'hall') { document.body.toggleAttribute('data-tvhome', false); if (rosterAllowed() && rest[1] !== 'seats') renderRoster(main); else renderMessHall(main); return; }
  if (rest[0] === 'nursery') { document.body.toggleAttribute('data-tvhome', false); renderNurseryParty(main); return; }
  if (rest[0] === 'bases') { document.body.toggleAttribute('data-tvhome', false); renderBases(main); return; }
  shownChapter = store.get('guild')?.chapter ?? null;
  const zone = currentZone();
  // the TV layout must be in place before the Friend Zone measures its box (her report 11-07: it came out too big and scrolled)
  document.body.toggleAttribute('data-tv', true); document.body.toggleAttribute('data-tvhome', true);
  main.innerHTML = `<div class="tv-home">
    <div class="tv-col">${LEFT.map(widgetTile).join('')}</div>
    <div class="tv-mid">
      <a class="tv-tile tvbar tv-chapter-widget" style="--widget-art:url(../assets/banners/guilds.jpg)" href="${chapterLink(shownChapter)}"><span class="tv-widget-kicker">Current chapter</span><span class="tv-lb">${esc(zone?.name || 'Friend Zone')} · Chapter ${esc(shownChapter ?? '—')}</span></a>
      <div class="tv-fz" id="tvfz"></div>
      <div class="tv-pair"><a class="tv-tile tvbar tv-tool-widget" href="#/gm">${smallIcon('gm')}<span class="tv-lb">GM tools</span></a><button type="button" class="tv-tile tvbar tv-tool-widget" id="tvset">${smallIcon('settings')}<span class="tv-lb">Settings</span></button></div>
    </div>
    <div class="tv-col">${RIGHT.map(widgetTile).join('')}</div>
  </div>`;
  $('#tvset', main).onclick = openSettings;
  if (zone) requestAnimationFrame(() => { const box = $('#tvfz', main); if (box) renderFriendZone(box, [zone.id]); });
}
// the window changed size (TV resolution, browser zoom, full screen): redraw so the Friend Zone fits again
let resizeTimer = 0;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { const main = $('#main'); if (document.body.hasAttribute('data-tvhome') && main && !document.querySelector('.sheet-bg')) renderTV(main); }, 400); });

// her ask 11-07: the side panel uses the site's own widgets (the weather fortune card, the guild windows, the missions tracker)
function sideHTML() {
  const g = store.get('guild') || {};
  const missions = Object.values(store.get('missions') || {}).filter((m) => m && !m.hidden);
  const open = missions.filter((m) => (m.status || 'open') === 'open');
  const taken = missions.filter((m) => m.status === 'taken');
  const done = missions.filter((m) => m.status === 'done');
  const cw = currentWeather(); const w = WEATHERS[cw.key] || {};
  const live = !!store.get('session/live');
  const row = (m, tag) => `<a class="trk tv-trk" href="#/guild">${m.art ? `<img src="${esc(m.art)}" alt="" loading="lazy">` : '<span class="trk-noart"></span>'}<span class="grow"><b>${esc(m.title || '')}</b><span class="small">${esc(m.rank || '')} Rank · ${tag}</span></span></a>`;
  return `<div class="tv-card now"><div class="tv-side-kicker">Woodland · field journal</div><div class="tv-clock" id="tvclock">${clock()}</div><div class="tv-sub" id="tvdate">${day()}</div><div class="tv-sub">Session ${esc(store.get('session/n') ?? '—')} · <span class="tv-session-state ${live?'on':''}">${live?'Live':'Not live'}</span></div>${buffsHTML()}</div>
    <a class="tv-tile tvbar home" href="#/tv"><span class="tv-side-kicker">Return to camp</span><span class="tv-lb">Home</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5 16 12 9 19"/></svg></a>
    ${sideActionsHTML().replace('📋 Chores','Chores').replace('👥 Friends','Friends').replace('📬 Mail','Mail').replace('📪 Mail','Mail')}
    <button type="button" class="wxcard fortune tv-wx" id="tvwx">${wxFxHTML(cw.key)}<div class="ft-top">✦ What’s the Weather? ✦</div>
      <div class="ft-orb" aria-hidden="true">${wxIconHTML(cw.key)}</div><div class="ft-name">${esc(w.name || '')}</div>
      <div class="ft-say">Today’s sky roll: ${esc(cw.daily?.roll ?? '—')}</div></button>
    <div class="card coffers tv-coffers"><span class="tv-side-kicker">Shared guild treasury</span><b class="tv-coffer-value">${num(g.coffers).toLocaleString()} <small>Poké</small></b></div>
    <div class="tv-chatter">${chatterLatestHTML(3) || '<div class="card gboard"><h3>Around the Guild</h3><p class="small muted">All quiet for now.</p></div>'}</div>
    <div class="tracker tv-tracker"><span class="tv-side-kicker">Quest board</span><h2>Missions</h2>
      <div class="trk-tally"><span class="trk-by tv-chip">Available: <b>${open.length}</b></span><span class="trk-by tv-chip">In progress: <b>${taken.length}</b></span>${['woodland', 'vanguard'].map((k) => `<span class="trk-by by-${k}">${k === 'vanguard' ? 'Vanguard' : 'Woodland'} done: <b>${done.filter((m) => missionBy(m) === k).length}</b></span>`).join('')}</div>
      ${[...taken.map((m) => row(m, 'in progress')), ...open.map((m) => row(m, 'available'))].slice(0, 6).join('') || '<p class="small muted">No missions on the board.</p>'}
      ${open.length + taken.length > 6 ? `<p class="small muted">and ${open.length + taken.length - 6} more on the Guild page</p>` : ''}</div>`;
}
const clock = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const day = () => new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });

// called whenever the table changes or the page changes
export function updateTvSide(page) {
  document.body.toggleAttribute('data-tvhome', tvMode() && page === 'tv' && tvHome());
  let side = document.getElementById('tvside');
  if (!tvMode()) { side?.remove(); document.getElementById('tvsidetab')?.remove(); document.getElementById('tvsidescrim')?.remove(); document.body.removeAttribute('data-sideopen'); return; }
  if (!side) { side = document.createElement('aside'); side.id = 'tvside'; document.body.append(side); }
  side.innerHTML = sideHTML(); bindBuffs(side);
  // her ask 11-09 "when we hit the home button automatically close the panel" (also after picking a chore to go do)
  const closeSide = () => { document.body.removeAttribute('data-sideopen'); const t = document.getElementById('tvsidetab'); if (t) t.textContent = '◀'; };
  bindSideActions(side, closeSide);
  const home = side.querySelector('.home'); if (home) home.addEventListener('click', closeSide);
  // her ask 11-08 "make the side bar on mobile collapsible left to right instead of the bottom": on phones the sidebar is a
  // drawer that slides in from the left; a pull tab on the left edge opens/closes it, tapping outside closes it.
  let tab = document.getElementById('tvsidetab');
  if (!tab) {
    tab = document.createElement('button'); tab.id = 'tvsidetab'; tab.type = 'button'; tab.setAttribute('aria-label', 'Open or close the sidebar');
    const scrim = document.createElement('div'); scrim.id = 'tvsidescrim';
    const setOpen = (o) => { document.body.toggleAttribute('data-sideopen', o); tab.textContent = o ? '▶' : '◀'; };   // drawer is on the right now (her ask 11-08)
    tab.onclick = () => setOpen(!document.body.hasAttribute('data-sideopen'));
    scrim.onclick = () => setOpen(false);
    document.body.append(scrim, tab); setOpen(false);
  }
  const wx = document.getElementById('tvwx'); if (wx) wx.onclick = showWeather;
  // the chapter went up while this screen was showing: redraw so the newly opened trail shows
  const main = $('#main');
  if (page === 'tv' && tvHome() && (store.get('guild')?.chapter ?? null) !== shownChapter && !document.querySelector('.sheet-bg')) renderTV(main);
  else if(page==='tv'&&tvHome()) refreshWidgets();
}
setInterval(() => { const c = document.getElementById('tvclock'); if (c) { c.textContent = clock(); document.getElementById('tvdate').textContent = day(); } }, 15000);
