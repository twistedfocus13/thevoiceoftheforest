// Node 24: node --experimental-vm-modules tests/multiplayer-store.cjs
const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'../js/store.js'),'utf8');
const vm=require('node:vm'), assert=require('node:assert/strict');
const jobs=[], clients=[], db=new Map(), clone=x=>structuredClone(x);
const set=(obj,p,v)=>{if(!p.length)return v==null?null:clone(v);let o=obj&&typeof obj==='object'?{...obj}:{};let x=set(o[p[0]],p.slice(1),v);if(x==null)delete o[p[0]];else o[p[0]]=x;return o};
const path=url=>new URL(url).pathname.replace(/^\/tables\//,'').replace(/\.json$/,'').split('/');
const ev=(es,type,payload)=>es.handlers[type]?.({data:JSON.stringify(payload)});
const emit=(tbl,type,p,data)=>clients.flatMap(c=>c.events).filter(es=>!es.closed&&path(es.url)[0]===tbl).forEach(es=>ev(es,type,{path:'/'+p.join('/'),data}));
const turn=()=>new Promise(r=>setImmediate(r));
async function client(name){
  const events=[],mem=new Map(), timers=new Map();let t=0;
  const c=vm.createContext({console,TextEncoder,TextDecoder,crypto,structuredClone,atob,btoa,URL,Map,Set,
    localStorage:{getItem:k=>mem.get(k)||null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)},
    window:{},document:{hidden:false,addEventListener(){}},addEventListener(){},
    setTimeout:f=>{timers.set(++t,f);return t},clearTimeout:k=>timers.delete(k),
    EventSource:class{constructor(url){this.url=url;this.handlers={};events.push(this)}addEventListener(k,f){this.handlers[k]=f}close(){this.closed=true}},
    fetch:(url,opt)=>{assert.equal(new URL(url).hostname,'example.invalid');let resolve,reject;let promise=new Promise((a,b)=>{resolve=a;reject=b});jobs.push({client:name,url,opt,resolve,reject,state:'pending'});return promise}
  });
  const module=new vm.SourceTextModule(src,{context:c});
  await module.link(spec=>new vm.SourceTextModule(spec.includes('config.js')?"export const CONFIG={firebaseDbUrl:'https://example.invalid'}":"export const uid=()=> '"+name+"-'+Math.random().toString(36).slice(2);",{context:c}));await module.evaluate();
  let o={name,mem,events,timers,ns:module.namespace};clients.push(o);return o
}
async function flush(j,ok=true,status=503){assert(j&&j.state==='pending','pending job needed');j.state='done';const [tbl,...p]=path(j.url);db.set(tbl,db.get(tbl)||{});const val=JSON.parse(j.opt.body);
if(ok){let root=db.get(tbl);if(j.opt.method==='PATCH'){for(const[k,v]of Object.entries(val))root=set(root,[...p,...k.split('/')],v)}else root=set(root,p,val);db.set(tbl,root);emit(tbl,j.opt.method==='PATCH'?'patch':'put',p,val);j.resolve({ok:true,status:200})}
else if(status===0)j.reject(Error('weak connection'));else j.resolve({ok:false,status});await turn()}
async function open(c,name){await c.ns.open(name);let es=c.events.at(-1);ev(es,'put',{path:'/',data:db.get(name)||{}});es.onopen();await turn()}
const pending=(name,table,method)=>jobs.filter(x=>x.state==='pending'&&(!name||x.client===name)&&(!table||path(x.url)[0]===table)&&(!method||x.opt.method===method));
async function drain(){for(let i=0;i<100&&pending().length;i++)await flush(pending()[0]);assert.equal(pending().length,0)}
let passes=0,failures=0;async function test(name,run){try{await run();console.log('PASS',name);passes++}catch(e){console.log('FAIL',name,e.message);failures++}}
(async()=>{
  db.set('QA1',{party:{a:{nickname:'Fixture',hp:10,status:[]}}});let a=await client('A'),b=await client('B');await open(a,'QA1');await open(b,'QA1');
  await test('same device rapid updates serialize and newest value remains on both clients',async()=>{
    a.ns.update('party/a',x=>({...x,hp:9}));a.ns.update('party/a',x=>({...x,hp:8}));await turn();
    assert.equal(pending('A','QA1','PATCH').length,1);await flush(pending('A','QA1','PATCH')[0]);
    assert.equal(a.ns.get('party/a/hp'),8,'old echo rolled back newer pending edit');
    await drain();assert.equal(db.get('QA1').party.a.hp,8);assert.equal(b.ns.get('party/a/hp'),8)
  });
  await test('two devices edit disjoint fields safely',async()=>{
    a.ns.update('party/a',x=>({...x,hp:7}));b.ns.update('party/a',x=>({...x,status:['fixture']}));await turn();await flush(pending('B','QA1','PATCH')[0]);await flush(pending('A','QA1','PATCH')[0]);await drain();
    assert.deepEqual(db.get('QA1').party.a,{nickname:'Fixture',hp:7,status:['fixture']});assert.equal(a.ns.get('party/a/hp'),7);assert.equal(b.ns.get('party/a/status')[0],'fixture');
  });
  await test('weak signal failure retries old write before newer accepted changes, reconnect overlays pending',async()=>{
    a.ns.update('party/a',x=>({...x,hp:6}));await turn();await flush(pending('A','QA1','PATCH')[0],false,0);assert.match(a.ns.status.error,/Saving/);
    a.ns.update('party/a',x=>({...x,hp:5}));await turn();assert.equal(pending('A','QA1').length,0);ev(a.events.at(-1),'put',{path:'/',data:db.get('QA1')});assert.equal(a.ns.get('party/a/hp'),5);a.events.at(-1).onopen();await turn();await drain();assert.equal(b.ns.get('party/a/hp'),5);assert.equal(a.ns.status.error,'');
  });
  await test('overlapping ancestor and child writes retain accepted sequence',async()=>{a.ns.set('party/a',{nickname:'Fixture',hp:4,status:['fixture']});a.ns.set('party/a/hp',3);await turn();assert.equal(pending('A','QA1').length,1);await drain();assert.equal(b.ns.get('party/a/hp'),3)});
  await test('two devices append logs without replacing each other',async()=>{a.ns.pushLimited('log',{text:'A'});b.ns.pushLimited('log',{text:'B'});await turn();await flush(pending('B','QA1')[0]);await flush(pending('A','QA1')[0]);await drain();assert.deepEqual(Object.values(db.get('QA1').log).map(x=>x.text).sort(),['A','B']);assert.equal(Object.keys(a.ns.get('log')).length,2);assert.equal(Object.keys(b.ns.get('log')).length,2)});
  await test('old table retries isolated after switching while new table saves proceed',async()=>{
    a.ns.update('party/a',x=>({...x,hp:2}));await turn();await flush(pending('A','QA1','PATCH')[0],false,0);a.ns.update('party/a',x=>({...x,hp:1}));db.set('QA2',{party:{a:{nickname:'Other',hp:99}}});await open(a,'QA2');a.ns.set('party/a/hp',98);await turn();await drain();assert.equal(a.ns.get('party/a/hp'),98);assert.equal(db.get('QA1').party.a.hp,1);assert.equal(db.get('QA2').party.a.hp,98);assert.equal(a.ns.status.error,'');
  });
  await test('permission error remains visible despite metadata timestamp success',async()=>{a.ns.set('party/a/hp',97);await turn();await flush(pending('A','QA2')[0],false,403);await drain();assert.match(a.ns.status.error,/would not take/);a.ns.set('party/a/status',['unrelated']);await turn();await drain();assert.match(a.ns.status.error,/would not take/,'unrelated save cleared denial');a.ns.set('party/a/hp',96);await turn();await drain();assert.equal(a.ns.status.error,'');assert.equal(db.get('QA2').party.a.hp,96)});
  console.log(JSON.stringify({passes,failures,transport:'mocked; example.invalid only',clients:2}));process.exitCode=failures?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
