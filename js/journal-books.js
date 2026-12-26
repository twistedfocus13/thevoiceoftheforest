// Presentation-only field journals. Reuse original live item/transaction DOM nodes;
// do not touch inventory, prices, saved data, or any Buy/Sell callbacks.
const section = document.querySelector('#main');
const prefs = new Map();
const active = new Map();
let routeKey = '';
let nextId = 0;
const getState = key => {
  if (!prefs.has(key)) prefs.set(key, {tab:'All',page:0});
  return prefs.get(key);
};
const button = (label, cls) => {
  const b = document.createElement('button'); b.type='button'; b.className=cls; b.textContent=label; return b;
};
const nameOf = li => li.querySelector('.grow')?.textContent?.trim() || li.textContent.trim();
const kindOf = name => /\bseeds?\b/i.test(name) ? 'Seeds' : /\borbs?\b/i.test(name) ? 'Orbs' : /\b(?:berries|berry|apples?|food|bread|gummies|gummi|juice|cake|biscuit)\b/i.test(name) ? 'Food' : 'Gear';
const bookNav = (label) => {
  const nav=document.createElement('nav'); nav.className='journal-book-nav'; nav.setAttribute('aria-label',label+' pages');
  const prev=button('‹ Previous','btn alt journal-turn'),next=button('Next ›','btn alt journal-turn');
  const count=document.createElement('span'); count.className='journal-book-count';count.setAttribute('aria-live','polite');
  nav.append(prev,count,next); return {nav,prev,next,count};
};
const showRows=(rows,visible)=>{const shown=new Set(visible);rows.forEach(row=>row.hidden=!shown.has(row));};
function pageControls(nav,state,rows,size,render){
  const max=Math.max(1,Math.ceil(rows.length/size));state.page=Math.min(Math.max(0,state.page),max-1);
  nav.count.textContent='Page '+(state.page+1)+' of '+max+' · '+rows.length+(nav.nav.closest('.journal-history')?' entries':' items');
  nav.prev.disabled=state.page===0;nav.next.disabled=state.page>=max-1;
  nav.prev.onclick=()=>{state.page--;render();};nav.next.onclick=()=>{state.page++;render();};
  return rows.slice(state.page*size,(state.page+1)*size);
}
function mountStock(main){
  const lists=[...main.querySelectorAll(':scope > .card > .shop-grid')];
  if(lists.length!==2||!main.querySelector('#shopsell'))return;
  const [regular,treasures]=lists,card=regular.parentElement,oldTreasureCard=treasures.parentElement,oldTreasureHeading=oldTreasureCard.previousElementSibling;
  if(card.dataset.journalBook)return;
  const state=getState('stock');
  const regularRows=[...regular.children].filter(x=>x.matches('li'));
  const treasureRows=[...treasures.children].filter(x=>x.matches('li'));
  const available=['All',...['Food','Seeds','Orbs','Gear'].filter(k=>regularRows.some(r=>kindOf(nameOf(r))===k)),'Treasures'];
  if(!available.includes(state.tab)){state.tab='All';state.page=0;}
  card.dataset.journalBook='stock';card.classList.add('journal-book','journal-stock');
  const id='stock-book-'+(++nextId);
  regular.id=id;treasures.id=id+'-treasures';
  const group=document.createElement('div');group.className='journal-book-tabs';group.setAttribute('role','group');group.setAttribute('aria-label','Shop item types');
  const tabs=available.map(name=>{const b=button(name,'journal-book-tab');b.dataset.bookTab=name;b.setAttribute('aria-controls',name==='Treasures'?treasures.id:regular.id);group.append(b);return b;});
  const label=document.createElement('div');label.className='journal-book-label';
  const note=oldTreasureCard.querySelector('p'); if(note)note.classList.add('journal-treasure-note');
  card.prepend(group,label);
  if(note)card.append(note);
  card.append(treasures);
  const nav=bookNav('Stock book');card.append(nav.nav);
  oldTreasureCard.hidden=true;oldTreasureHeading.hidden=true;
  const status=()=>{
    const cols=card.clientWidth>=465?2:1;
    const rows=innerHeight<650?2:innerHeight<800?3:4;
    return {cols,size:cols*rows};
  };
  let lastSize=0;
  const render=()=>{
    if(!card.isConnected)return;
    const {cols,size}=status();
    if(size!==lastSize&&lastSize>0)state.page=Math.floor(state.page*lastSize/size);
    lastSize=size;card.style.setProperty('--book-cols',cols);card.dataset.spread=String(cols===2);
    const isTreasure=state.tab==='Treasures';
    const rows=isTreasure?treasureRows:state.tab==='All'?regularRows:regularRows.filter(r=>kindOf(nameOf(r))===state.tab);
    tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.bookTab===state.tab)));
    label.textContent=isTreasure?'Today’s treasures':state.tab==='All'?'Everyday supplies':state.tab;
    regular.hidden=isTreasure;treasures.hidden=!isTreasure;if(note)note.hidden=!isTreasure;
    const slice=pageControls(nav,state,rows,size,render);
    showRows(regularRows,isTreasure?[]:slice);showRows(treasureRows,isTreasure?slice:[]);
  };
  tabs.forEach(b=>b.onclick=()=>{if(state.tab!==b.dataset.bookTab){state.tab=b.dataset.bookTab;state.page=0;}render();});
  active.set(card,render);render();
}
function mountHistory(main){
  const card=main.querySelector('.shopchat');if(!card||card.dataset.journalBook)return;
  const rows=[...card.querySelectorAll(':scope > .sc-line')];
  if(rows.length===0)return;
  const state=getState('history');
  card.dataset.journalBook='history';card.classList.add('journal-book','journal-history');
  const nav=bookNav('Purchase history');card.append(nav.nav);
  let oldSize=0;
  const render=()=>{if(!card.isConnected)return;const size=innerHeight<650?2:innerHeight<840?3:4;
    if(oldSize>0&&oldSize!==size)state.page=Math.floor(state.page*oldSize/size);oldSize=size;
    showRows(rows,pageControls(nav,state,rows,size,render));};
  active.set(card,render);render();
}
function mount(){
  const key=location.search+'#'+location.hash.split('/')[1];
  if(routeKey!==key){prefs.clear();active.clear();routeKey=key;}
  for(const card of active.keys())if(!card.isConnected)active.delete(card);
  if(!section)return;
  // Existing renderer replaces the direct #main children on a stock update.
  // Observe only those children, never the DOM edits made by this enhancement.
  mountStock(section);
  if(section.querySelector('#shopsell')||section.querySelector('.merch-page'))mountHistory(section);
}
if(section){
  new MutationObserver(mount).observe(section,{childList:true});
  window.addEventListener('resize',()=>requestAnimationFrame(()=>active.forEach(fn=>fn())),{passive:true});
  mount();
}
