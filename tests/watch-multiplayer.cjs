// Node 24: node --experimental-vm-modules tests/watch-multiplayer.cjs
const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'../js/watch.js'),'utf8');
const vm=require('node:vm'), assert=require('node:assert/strict');
const jobs=[], clients=[], state=new Map(), copy=structuredClone;
const wait=()=>new Promise(r=>setImmediate(r));
const key=url=>new URL(url).pathname.split('/').at(-1);
const put=(es,data,path='/')=>es.handlers.put?.({data:JSON.stringify({path,data})});
const getPath=(obj,p)=>p.split('/').reduce((v,k)=>v?.[k],obj);
function setPath(obj,p,val){const parts=p.split('/'),last=parts.pop();for(const k of parts)obj=obj[k]??={};if(val===null)delete obj[last];else obj[last]=copy(val)}
class E {
 constructor(tag='div'){this.tag=tag;this.isConnected=true;this.hidden=false;this.children=[];this.styles={};this.classList={add:()=>{}};this.style={};this.textContent='';this.innerHTML='';this.outerHTML='<div>Fixture board</div>'}
 prepend(x){x.isConnected=true;this.children.unshift(x)} append(x){this.children.push(x)} remove(){this.isConnected=false}
 replaceChildren(...x){this.children=x} cloneNode(){return new E(this.tag)} querySelector(){return null} querySelectorAll(){return []}
}
async function client(name,id,table='QA1'){
 const es=[], timers=new Map, intervals=new Map, events=new Map, els={};let n=0;
 const ss={table,subs:new Set(),tableCode(){return this.table},get(p){return getPath(state.get(this.table),p)},set(p,v){setPath(state.get(this.table),p,v);for(const c of clients.filter(x=>x.ss.table===this.table))for(const fn of c.ss.subs)fn()},subscribe(fn){this.subs.add(fn);return ()=>this.subs.delete(fn)}};
 const c=vm.createContext({console,URL,structuredClone,Date,Math,Map,Set,location:{hash:'#/games/fixture',href:'https://mock.invalid/campaign/#/games/fixture'},
  localStorage:{getItem:k=>k==='dc.me.'+ss.table?id:null},
  document:{createElement:t=>new E(t)},
  window:{addEventListener:(k,f)=>{events.set(k,f)},removeEventListener:(k,f)=>{if(events.get(k)===f)events.delete(k)}},
  setTimeout:f=>{timers.set(++n,f);return n},clearTimeout:k=>timers.delete(k),
  setInterval:f=>{intervals.set(++n,f);return n},clearInterval:k=>intervals.delete(k),
  EventSource:class{constructor(url){this.url=url;this.handlers={};es.push(this)}addEventListener(k,f){this.handlers[k]=f}close(){this.closed=true}},
  fetch:(url,opt)=>{assert.equal(new URL(url).hostname,'example.invalid');let resolve,reject;const p=new Promise((a,b)=>{resolve=a;reject=b});jobs.push({url,body:JSON.parse(opt.body),resolve,reject,status:'pending'});return p},
  __ss:ss,__els:els,__modal:()=>{let box=new E;box._view=new E;box._sub=new E;els.box=box;return box},__sel:(s,b)=>s==='#wsub'?b._sub:s==='#wview'?b._view:new E('img')
 });
 const m=new vm.SourceTextModule(src,{context:c});await m.link(spec=>new vm.SourceTextModule(spec.includes('config.js')?"export const CONFIG={firebaseDbUrl:'https://example.invalid'}":spec.includes('store.js')?"export const tableCode=()=>__ss.tableCode(),get=p=>__ss.get(p),set=(p,v)=>__ss.set(p,v),subscribe=f=>__ss.subscribe(f);":spec.includes('util.js')?"export const $=(sel,b)=>__sel(sel,b),esc=x=>String(x).replaceAll('<','&lt;'),num=x=>Number(x);":"export const modal=()=>__modal(),closeModal=()=>{};",{context:c}));await m.evaluate();
 let o={name,id,ss,c,es,events,timers,intervals,els,api:m.namespace,change(tbl){ss.table=tbl;for(const f of [...ss.subs])f()},tick(){const pair=timers.entries().next().value;if(pair){timers.delete(pair[0]);pair[1]()}},heartbeat(){for(const f of [...intervals.values()])f()},close(){els.box.isConnected=false;events.get('modalclosed')?.()}};clients.push(o);return o;
}
const pending=()=>jobs.filter(j=>j.status==='pending');
async function settle(j){assert(j&&j.status==='pending');j.status='done';for(const c of clients)for(const es of c.es)if(!es.closed&&es.url===j.url)put(es,j.body);j.resolve({ok:true});await wait()}
let passed=0,failed=0;const check=async(name,fn)=>{try{await fn();passed++;console.log('PASS',name)}catch(e){failed++;console.log('FAIL',name,e.message)}};
(async()=>{
 state.set('QA1',{party:{p:{nickname:'Player'},w:{nickname:'Watcher'}}});state.set('QA2',{party:{p:{nickname:'Other Player'},w:{nickname:'Other Watcher'}}});
 const a=await client('A','p'),b=await client('B','w');let stop,box;
 await check('watcher heartbeat and one stream; no request until viewer is present',async()=>{box=new E;stop=a.api.startBroadcast('game','Fixture',{el:new E,box});await wait();assert.equal(pending().length,0);b.api.openWatch('p');assert(state.get('QA1').watching.p.w);assert.equal(b.es[0].url,'https://example.invalid/tables/QA1-live/p.json');a.tick();await wait();assert.equal(pending().length,1);assert.equal(pending()[0].body.kind,'html')});
 await check('late frame cannot land after a game end or newer local run',async()=>{const first=pending()[0], oldRun=first.body.run;stop('Finished');assert.equal(state.get('QA1').playing.p,undefined);const newer=a.api.startBroadcast('game2','New',{el:new E,box:new E});await wait();assert.equal(pending().length,1);await settle(first);assert.equal(pending().length,1);const end=pending()[0];assert.equal(end.body.end,true);assert.equal(end.body.run,oldRun);await settle(end);assert.equal(pending().length,1);assert.notEqual(pending()[0].body.run,oldRun);assert.equal(pending()[0].body.g,'game2');await settle(pending()[0]);newer();await wait();if(pending().length)await settle(pending()[0]);});
 await check('table switch never clears or publishes current table using prior identity',async()=>{const old=a.api.startBroadcast('fixture','Old',{el:new E,box:new E});await wait();const before=jobs.length;state.get('QA2').playing={p:{g:'keep',run:'new'}};a.change('QA2');old();a.tick();await wait();assert.equal(state.get('QA2').playing.p.g,'keep');assert.equal(jobs.slice(before).filter(j=>j.url.includes('QA2')).length,0);a.change('QA1');while(pending().length)await settle(pending()[0]);});
 await check('watch closes cleanly on table switch; stale heartbeats and stream messages ignored',async()=>{state.get('QA2').watching={p:{w:'keep-new-table'}};const old=b.es[0];b.change('QA2');assert.equal(old.closed,true);assert.equal(b.intervals.size,0);b.heartbeat();assert.equal(state.get('QA2').watching.p.w,'keep-new-table');const before=b.els.box._sub.textContent;put(old,{t:Date.now(),name:'Old delayed',kind:'img',d:'bad'});assert.equal(b.els.box._sub.textContent,before);b.open=b.api.openWatch('p');b.close();assert.equal(b.es.at(-1).closed,true);assert.equal(state.get('QA2').watching.p.w,undefined);});
 await check('malformed SSE is ignored and invalid remote image is not inserted',async()=>{b.api.openWatch('p');const e=b.es.at(-1);assert.doesNotThrow(()=>e.handlers.put({data:'not-json'}));put(e,{t:Date.now(),name:'Example',kind:'img',d:'https://bad.invalid/tracker.png'});assert.equal(b.els.box._view.innerHTML,'');b.close()});
 console.log(JSON.stringify({passed,failed,transport:'mocked; example.invalid only'}));process.exitCode=failed?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
