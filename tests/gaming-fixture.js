(() => {
 if(!['127.0.0.1','localhost','[::1]'].includes(location.hostname))throw Error('Local isolated QA only');
 const p = new URLSearchParams(location.search), code = p.get('t') || 'QA-ONLY';
 const c = {id:'a',nickname:'Example Explorer',pokemon:'Pikachu',type1:'Electric',hp:5,baseHp:5,Vitality:2,will:4,willCur:3,rank:'Beginner',moves:['Tackle','Growl'],Strength:2,Dexterity:2,Insight:2,Brawl:1,Evasion:1,status:[],poke:100,friends:['b']};
 const b = {...c,id:'b',nickname:'Example Companion',pokemon:'Eevee',type1:'Normal',friends:['a']};
 const seed = {seeded:1,party:{a:c,b},pins:{a:'fixture-only',b:'fixture-only'},guild:{name:'QA Guild',team:'QA Team',coffers:100,gp:30,rankIdx:1,chapter:1},missions:{m:{rank:'E',title:'Example mission',status:'taken',details:'Synthetic test only',client:'QA Guild'}},session:{n:1,active:false,mission:'m'},tourSeen:{a:1},bag:{item1:{name:'Oran Berry',qty:1,owner:'a'}}};
 if(!localStorage.getItem('dc.table.'+code)) localStorage.setItem('dc.table.'+code,JSON.stringify(seed));
 localStorage.setItem('dc.me.'+code,'a');localStorage.setItem('dc.joined.'+code,'1');localStorage.setItem('dc.pinok.'+code+'.a','fixture-only');
 window.qaErrors=[];
 window.addEventListener('error', e => { if(e.message)qaErrors.push(e.message); }); 
 window.addEventListener('unhandledrejection', e => qaErrors.push(String(e.reason)));
 // No sound playback required for QA, and no service worker or shared database.
})();
(()=>{const p=new URLSearchParams(location.search),code=p.get('t'),key='dc.table.'+code;let seed=JSON.parse(localStorage.getItem(key));if(!seed.qaGaming){seed.qaGaming=true;seed.party.a.moves.push('Metronome');seed.party.a.poke=500;seed.party.a.prefs={theme:'winter'};seed.nursery={a:{sp:'pichu',stage:1,name:'Snowy',grown:0,bond:25,stats:{feed:70,play:70,clean:70},day:{}},b:{sp:'togepi',stage:0,grown:0,stats:{warm:60},day:{}}};localStorage.setItem(key,JSON.stringify(seed))}localStorage.setItem('dc.music','off');window.confirm=()=>true;})();
