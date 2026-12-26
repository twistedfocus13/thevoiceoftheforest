import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
// Evaluate the read-only widget templates against synthetic public values only.
const src=fs.readFileSync(new URL('../js/tv.js',import.meta.url),'utf8');
const start=src.indexOf('const publicParty ='),end=src.indexOf('function refreshWidgets',start);
assert.ok(start>=0&&end>start);
const data={party:{a:{id:'a',nickname:'Example',rank:'Beginner'},g:{id:'g',guest:true,nickname:'Guest'},h:{id:'h',hidden:true}},nursery:{a:{stage:0},g:{stage:1}},guild:{gp:30,money:70},vanguard:{gp:0,money:0},merchant:{brother:'Slash',slots:[{name:'Apple'},{name:'Sold',sold:true}]}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ctx=vm.createContext({store:{get:k=>data[k]},esc,num:x=>Number(x)||0,games:()=>[{name:'Dance',kind:'dance'},{name:'Hidden',kind:'dance',hidden:true},{name:'Wheel',kind:'wheel',group:'Gambling Games'}],shop:()=>[{name:'Apple',price:20},{name:'Sold',stock:0},{name:'Hidden',hidden:true}],DRILLS:[{name:'Boulder Push'}],sitePages:()=>[1,2],portrait:()=>'<img alt="" src="fixture.png">',hasBase:c=>c.rank==='Beginner',ranks:()=>[{gp:0,name:'Basic'},{gp:50,name:'Bronze'}],rankFor:()=>({gp:0,name:'Basic'}),topPatron:()=>null});
vm.runInContext(src.slice(start,end)+'\nthis.api={widgetInfo,widgetTile,guildContent};',ctx);
const {widgetInfo:info,widgetTile:tile,guildContent}=ctx.api;
assert.equal(info('characters').value,'1 character');assert.equal(info('nursery').value,'1 nursery friend');assert.equal(info('games').value,'1 activity');assert.equal(info('shop').value,'1 supply');assert.equal(info('bases').value,'1 base');assert.equal(info('merchant').lines[0],'Apple');assert.ok(!info('merchant').lines.includes('Sold'));
data.merchant.away=true;assert.equal(info('merchant').value,'Caravan away');assert.ok(!info('merchant').lines.includes('Apple'));
assert.ok(guildContent('guild').includes('width:60.0%'));assert.ok(guildContent('vault').includes('70 Poké'));
for(const k of ['characters','guild','vault','shop','merchant','games','nursery','gym','rules','bases']){const html=tile(k);assert.ok(!/\p{Extended_Pictographic}/u.test(html),k);assert.ok(html.includes("url('../assets/"),k);}
console.log('PASS: public-only counts, inventory filtering, caravan status, real rank/bank data, emoji-free widget templates and asset paths');
