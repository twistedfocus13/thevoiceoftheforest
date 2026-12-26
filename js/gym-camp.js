
const KIND={boulder:'rock',agility:'logs',waterfall:'falls',targets:'targets',meditation:'meditate',contest:'stage'};
function warmGround(c){const q=c.getContext('2d'),im=q.getImageData(0,0,W,H),d=im.data;for(let i=0;i<d.length;i+=4){if(d[i+3]===0)continue;let [r,g,b]=[d[i],d[i+1],d[i+2]];if(b>=r&&g>=r&&r>145&&g>164){const l=(r+g+b)/3;d[i]=Math.max(0,l*.75-15);d[i+1]=Math.min(255,l*.95+2);d[i+2]=Math.max(0,l*.59-4)}else if(g>=r&&b>=r&&r>120&&g>140){d[i]=r*.8;d[i+1]=g*.95;d[i+2]=b*.73}}q.putImageData(im,0,0)}
function indoorGround(kind){box(0,0,W,H,'#725d57');poly([[0,0],[360,0],[360,72],[330,89],[30,89],[0,72]],'#635659');for(let n=0;n<12;n++){let x=n*32;box(x,4,25,65,n%2?'#786568':'#8c7370');box(x+2,7,20,3,'#a58c7e');box(x+2,64,20,5,'#554e51')}
 poly([[0,73],[60,58],[289,58],[360,78],[360,200],[0,200]],'#b3997d');poly([[0,95],[58,78],[286,78],[360,95],[360,200],[0,200]],'#c0a387');
 for(let y=97;y<200;y+=10){line(0,y,360,y-8,'#aa8d73');for(let x=(y%20?0:19);x<360;x+=39)line(x,y-Math.round(x/45),x+4,y+9-Math.round(x/45),'#9a806b')}
 if(kind==='logs'){poly([[116,83],[129,58],[150,50],[220,49],[243,58],[253,83],[253,108],[116,108]],'#463f47','#332f39');poly([[128,85],[142,65],[157,61],[214,61],[228,66],[241,85],[241,108],[128,108]],'#7f6e65')}
 for(let x of [36,324]){box(x-5,51,12,25,'#544744');box(x-7,76,16,3,'#a07a52');decor(x,56,'fire');for(let j=0;j<4;j++)box(x-14+j*8,57,2,1,'#e3be79')}
 fence(18,126,3);fence(279,122,3);
}
let loaded;function assets(){return loaded||=(Promise.all(Object.entries(paths).map(([key,src])=>load(key,src).catch(()=>{}))))}
const actorCache=new Map();let indexPromise;
function fetchImage(src){return new Promise((ok)=>{const i=new Image;i.crossOrigin='anonymous';i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=src})}
function limit(p,ms=3000){return Promise.race([p,new Promise(r=>setTimeout(()=>r(null),ms))])}
function actorFor(name,shiny=false,element=''){
 const n=String(name||'Explorer').trim(),key=n.toLowerCase()+'|'+shiny;
 if(actorCache.has(key))return actorCache.get(key).then(a=>({...a,element}));
 const task=(async()=>{
  await assets();const token=n.toLowerCase().replace(/[^a-z0-9]/g,'');const local={pikachu:'pika',pichu:'pichu',diglett:'diglett'}[token];
  if(local&&!shiny&&img[local])return {name:n,image:img[local],spec:localFrames[local]};
  const portrait=await limit(fetchImage('assets/portraits/'+token+'.png'),600);
  try{
   const data=await limit(indexPromise||=(fetch('data/index.json').then(r=>r.ok?r.json():[]).catch(()=>[])),1300);
   const direct=(data||[]).find(e=>e.kind==='Species'&&(e.name?.toLowerCase()===n.toLowerCase()||n.toLowerCase().endsWith(' '+(e.name||'').toLowerCase())));
   let dex=String(direct?.aka||'').match(/#(\d+)/)?.[1];if(!dex)return {name:n,portrait};
   dex=dex.padStart(4,'0');const root='https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite/';
   const read=async d=>{const url=root+d+'/';const raw=await limit(fetch(url+'AnimData.xml').then(r=>r.ok?r.text():'').catch(()=>''),2000);
      if(!raw)return null;const doc=new DOMParser().parseFromString(raw,'text/xml');const anim=[...doc.querySelectorAll('Anim')].find(a=>a.querySelector('Name')?.textContent==='Walk');
      if(!anim)return null;const w=Number(anim.querySelector('FrameWidth')?.textContent),h=Number(anim.querySelector('FrameHeight')?.textContent);if(!w||!h||w>256||h>256)return null;
      const image=await limit(fetchImage(url+'Walk-Anim.png'),2500);if(!image)return null;
      const frames=Math.floor(image.width/w),rows=Math.floor(image.height/h);if(!frames||!rows||frames>64||rows>8)return null;
      const dur=[...anim.querySelectorAll('Duration')].map(e=>+e.textContent);const durs=dur.length===frames?dur:null;
      let foot=h;try{const tmp=document.createElement('canvas');tmp.width=w*frames;tmp.height=h;const q=tmp.getContext('2d',{willReadFrequently:true});q.drawImage(image,0,0);const pix=q.getImageData(0,0,tmp.width,h).data;outer:for(let y=h-1;y>=0;y--)for(let x=0;x<tmp.width;x++)if(pix[(y*tmp.width+x)*4+3]>40){foot=y+1;break outer}}catch{}
      return {name:n,image,spec:{frames,rows,w,h,foot,durs},portrait};
    };
   return (shiny?await read(dex+'/0000/0001'):null)||await read(dex)||{name:n,portrait};
  }catch{return {name:n,portrait}}
 })();
 actorCache.set(key,task);return task.then(a=>({...a,element}));
}
export function resultTier(succ){return succ>1?3:succ===1?1:0}
export async function mountGymCards(main,options={}){await assets();if(!main.isConnected)return;for(const canvas of main.querySelectorAll('canvas[data-gym-scene]')){let kind=KIND[canvas.dataset.gymScene];if(kind)draw(canvas,kind,0,false,1,{winter:options.winter,indoor:canvas.dataset.indoor==='1'})}}
export async function mountGymResult(el,{drill,c,partners=[],succ,winter=true}){
 const canvas=el.querySelector('canvas[data-gym-result]');if(!canvas)return;
 const kind=KIND[drill.id];if(!kind)return;
 const state=el.querySelector('[data-gym-phase]'),replay=el.querySelector('[data-gym-replay]');
 await assets();if(!canvas.isConnected)return;
 const opts={winter,indoor:!!drill.indoor,actors:{player:{name:c.pokemon||c.nickname,element:c.type1},pals:[]}};
 draw(canvas,kind,0,false,resultTier(succ),opts);
 const [player,pals]=await Promise.all([limit(actorFor(c.pokemon||c.nickname,!!c.shiny,c.type1),3300),Promise.all(partners.slice(0,3).map(n=>limit(actorFor(n),3300)))]);
 if(!canvas.isConnected)return;
 if(player)opts.actors.player=player;opts.actors.pals=pals.filter(Boolean);
 const outcome=resultTier(succ);
 let token=0;
 const text=(v)=>{if(state.textContent!==v)state.textContent=v};
 const finish=()=>{draw(canvas,kind,3550,true,outcome,opts);state.textContent=succ===0?'Attempt unsuccessful':succ===1?'Success':succ+' successes';replay.disabled=false;el.dataset.gymAnimation='complete'};
 const play=()=>{const run=++token;replay.disabled=true;el.dataset.gymAnimation='playing';if(matchMedia('(prefers-reduced-motion: reduce)').matches){finish();return}let elapsed=0,last;
 const tick=now=>{if(!canvas.isConnected||run!==token)return;if(document.hidden){last=undefined;requestAnimationFrame(tick);return}if(last!==undefined)elapsed+=Math.min(100,now-last);last=now;const t=Math.min(elapsed,3550);draw(canvas,kind,t,true,outcome,opts);text(t<950?'Getting into position…':t<2700?'Training…':succ===0?'Keep practicing':succ===1?'Success!':'Extra successes!');if(t<3550)requestAnimationFrame(tick);else finish()};requestAnimationFrame(tick)};
 replay.addEventListener('click',play);play();
}

const img={};const paths={pika:'assets/gym/pikachu-walk.png',pichu:'assets/gym/pichu-walk.png',diglett:'assets/gym/diglett-walk.png',tent:'assets/base/tent.png',fire:'assets/base/campfire.png',hay:'assets/base/hay_bale.png',rock:'assets/items/gravelerock.png'};
function load(k,src){return new Promise((ok,fail)=>{const i=new Image;i.onload=()=>{img[k]=i;ok()};i.onerror=fail;i.src=src})}
let g;const W=360,H=200;
function poly(points,c,stroke=null){g.beginPath();g.moveTo(...points[0]);points.slice(1).forEach(p=>g.lineTo(...p));g.closePath();g.fillStyle=c;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=1;g.stroke()}}
function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)}
function oval(x,y,rx,ry,c){g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill()}
function line(x,y,X,Y,c,w=1){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x+.5,y+.5);g.lineTo(X+.5,Y+.5);g.stroke()}
let seed=1;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
function pine(x,y,s=1){g.save();g.translate(Math.round(x),Math.round(y));g.scale(s,s);oval(3,1,16,5,'#829eae');box(-2,-15,6,16,'#695346');box(-1,-12,2,12,'#9a795b');for(let i=0;i<3;i++){let z=-18-i*11,w=17-i*4;poly([[0,z-23],[-w+3,z-4],[-w,z-1],[-w+3,z+3],[-7,z+1],[-5,z+5],[2,z+2],[6,z+4],[w,z+1],[w-1,z-3]],'#305755','#264a50');poly([[0,z-22],[-w+5,z-5],[-w+2,z],[-w+7,z+1],[-5,z-2],[-1,z+2],[4,z-1],[w-4,z+1],[w-7,z-6]],'#e9f5f7');poly([[0,z-22],[-w+7,z-5],[-5,z-3],[-1,z-7],[6,z-4],[w-7,z-6]],'#fcfeef');box(w-5,z-1,3,2,'#7ba6ac');box(-w+5,z+2,4,2,'#628a92');box(-w+6,z-4,3,1,'#d0e4e7');box(-4,z-10,2,1,'#b5d1d6');box(3,z-6,3,1,'#d0e4e7');box(w-8,z-1,2,1,'#b6d7d9');box(-6,z+2,2,1,'#3b6260')}g.restore()}
function snowrock(x,y,s=1,cap=true){g.save();g.translate(x,y);g.scale(s,s);oval(2,2,19,6,'#8ba5b3');poly([[-17,-5],[-18,-14],[-9,-23],[5,-25],[16,-17],[19,-6],[11,0],[-9,1]],'#6a7d87','#425a69');poly([[-16,-15],[-9,-23],[5,-25],[14,-17],[8,-11],[-5,-8]],'#9aabb1');poly([[8,-11],[14,-17],[19,-6],[11,0]],'#536777');poly([[-15,-12],[-5,-8],[8,-11],[11,0],[-9,1]],'#8197a0');line(-13,-5,-7,-3,'#b9c9cd');line(4,-6,8,-2,'#5a707c');if(cap){poly([[-17,-14],[-9,-24],[5,-25],[15,-18],[15,-14],[8,-14],[4,-10],[-3,-13],[-9,-10],[-16,-12]],'#e7f6f8');poly([[-13,-17],[-7,-23],[4,-24],[12,-18],[5,-18],[-3,-16],[-8,-17]],'#fffef1')}g.restore()}
function stump(x,y){oval(x+2,y+2,10,4,'#92acb8');box(x-7,y-11,14,12,'#805d48');box(x+3,y-10,4,11,'#614638');oval(x,y-11,8,4,'#c6a379');oval(x,y-11,5,2,'#ddb987');box(x-2,y-10,3,1,'#997151');box(x-6,y-4,1,4,'#b48d63')}
function plank(x,y,w=30){poly([[x,y],[x+w,y-7],[x+w+6,y-3],[x+6,y+4]],'#c39a68','#674e3c');poly([[x+6,y+4],[x+w+6,y-3],[x+w+6,y+1],[x+6,y+8]],'#886444');line(x+10,y+4,x+w+2,y-1,'#e3bf85')}
function fence(x,y,n){for(let i=0;i<n;i++){const a=x+i*17,b=y-Math.round(i*6/2);if(i<n-1){line(a,b-7,a+17,b-10,'#6c5846',4);line(a,b-9,a+17,b-12,'#d3b78a',2);line(a,b-3,a+17,b-6,'#9c7854',2)}box(a,b-12,4,14,'#725239');box(a,b-13,3,2,'#f4fafa');box(a,b-10,1,11,'#c89f71')}}
function target(x,y,hit=false){oval(x+1,y+1,11,4,'#8ca8b6');box(x-2,y-25,4,24,'#7f5b46');oval(x,y-25,12,13,'#5d4742');oval(x,y-25,10,11,'#e6cba0');oval(x,y-25,7,8,'#ad655a');oval(x,y-25,4,5,'#f3e1c2');oval(x,y-25,2,2,hit?'#ffe289':'#ad655a');box(x-8,y-37,8,2,'#f3f9f7');if(hit){box(x-1,y-31,2,12,'#f9e7a4');box(x-6,y-26,12,2,'#ffedb6')}}
function decor(x,y,key){if(img[key]){const i=img[key];g.drawImage(i,Math.round(x-i.width/2),Math.round(y-i.height))}}
/* Actual player sprite metadata, with a neutral labelled fallback rather than impersonating another species. */
let actors=null;let indoors=false;let winter=true;
const localFrames={pika:{frames:4,w:32,h:40,rows:8,foot:26},pichu:{frames:8,w:32,h:48,rows:8,foot:30},diglett:{frames:3,w:40,h:40,rows:8,foot:26}};
function sprite(x,y,t=0,row=2,moving=false,key='pika'){
 const choice=actors?(key==='pika'?actors.player:key==='pichu'?actors.pals[0]:actors.pals[1]):null;
 if(actors&&key!=='pika'&&!choice&&key!=='diglett')return;
 const a=choice?.image||(!actors||key==='diglett'&&!choice?img[key]:null);
 const spec=choice?.spec||localFrames[key];
 const scale=spec?Math.min(1,48/spec.w,48/spec.h):1;
 oval(x,y+1,Math.round(7*scale),2,'#a3afad');
 if(!a||!spec){if(choice?.portrait){g.drawImage(choice.portrait,Math.round(x-8),Math.round(y-17),16,16)}else{box(x-7,y-13,14,12,'#425e70');box(x-6,y-14,12,1,'#b7d4d6');g.font='8px monospace';g.textAlign='center';g.fillStyle='#fff4d1';g.fillText((choice?.name||'?').slice(0,1).toUpperCase(),x,y-4)}return}
 let fr=moving?Math.floor(t/125)%spec.frames:0;
 if(moving&&spec.durs?.length){const cycle=spec.durs.reduce((a,b)=>a+b,0);let p=(t*60/1000)%cycle;fr=spec.durs.findIndex(d=>(p-=d)<0);if(fr<0)fr=0}
 const rr=Math.min(spec.rows-1,Math.floor(row*spec.rows/8));
 g.drawImage(a,fr*spec.w,rr*spec.h,spec.w,spec.h,Math.round(x-spec.w*scale/2),Math.round(y-spec.foot*scale),Math.round(spec.w*scale),Math.round(spec.h*scale))
}
/* A low-resolution raster tileset. All silhouettes, shading ramps and surface
   patterns are authored here; scene compositions have independent coordinates. */
const pineCache=new Map();
function pixelPine(variant,snow=true){
 const key=variant+':'+snow;if(pineCache.has(key))return pineCache.get(key);
 const can=document.createElement('canvas');can.width=44;can.height=66;const ctx=can.getContext('2d');ctx.imageSmoothingEnabled=false;
 const d=ctx;const R=(x,y,w,h,c)=>{d.fillStyle=c;d.fillRect(x,y,w,h)};
 const P=(a,c)=>{d.beginPath();d.moveTo(...a[0]);a.slice(1).forEach(p=>d.lineTo(...p));d.closePath();d.fillStyle=c;d.fill()};
 let r=variant*1879+63;const rn=()=>((r=(r*1664525+1013904223)>>>0)/4294967296);
 R(20,48,7,15,'#4d403e');R(21,50,3,12,'#8b684b');R(22,55,1,7,'#bc9870');
 const dark='#244c4c',mid='#376966',light='#59867b',sh='#7ea8b5',snowmid='#bfdce3',sn='#e3f1ef',white='#fff9e9';
 let tilt=[-2,0,1,3][variant%4],layers=variant===3?4:5;
 for(let i=0;i<layers;i++){
  let cy=52-i*8,from=6+i*2,side=(i%2?1:-1)+tilt,xx=22+side,w=19-i*2.8;
  const a=[[xx,cy-23],[xx-4,cy-13],[xx-w+4,cy-9],[xx-w+1,cy-8],[xx-w+2,cy-5],[xx-w,cy-2],[xx-w+3,cy+1],[xx-w+8,cy],[xx-w+10,cy+3],[xx-4,cy+2],[xx+1,cy+4],[xx+5,cy+1],[xx+w-7,cy+3],[xx+w-4,cy+1],[xx+w,cy-1],[xx+w-2,cy-5],[xx+w-7,cy-10],[xx+4,cy-14]].map(([x,y])=>[Math.round(x),Math.round(y)]);
  P(a,dark);
  P([[xx,cy-22],[xx-7,cy-10],[xx-w+3,cy-5],[xx-w+6,cy-1],[xx-5,cy-4],[xx+1,cy],[xx+5,cy-4],[xx+w-4,cy-1],[xx+w-8,cy-8]],mid);
  if(snow){
   P([[xx,cy-22],[xx-7,cy-10],[xx-w+3,cy-5],[xx-w+7,cy-4],[xx-w+9,cy-6],[xx-6,cy-4],[xx-3,cy-1],[xx+1,cy-2],[xx+6,cy-5],[xx+9,cy-3],[xx+w-4,cy-4],[xx+w-8,cy-8],[xx+4,cy-13]],sh);
   P([[xx,cy-22],[xx-7,cy-10],[xx-w+6,cy-6],[xx-w+9,cy-6],[xx-6,cy-5],[xx-3,cy-3],[xx+2,cy-4],[xx+5,cy-6],[xx+w-6,cy-6],[xx+w-9,cy-9],[xx+3,cy-14]],snowmid);
   P([[xx-1,cy-21],[xx-6,cy-10],[xx-w+7,cy-7],[xx-6,cy-8],[xx-3,cy-6],[xx+3,cy-7],[xx+5,cy-9],[xx+9,cy-9],[xx+3,cy-15]],sn);
   R(xx-4,cy-14,2,1,white);R(xx-10,cy-8,4,1,white);R(xx+3,cy-9,3,1,white);
  }else{
   P([[xx,cy-21],[xx-6,cy-10],[xx-w+5,cy-5],[xx-5,cy-5],[xx-1,cy-3],[xx+3,cy-7]],light);
  }
  for(let k=0;k<9;k++){let x=Math.floor(xx-w+4+rn()*(2*w-8)),y=Math.floor(cy-4+rn()*6);if(ctx.getImageData(x,y,1,1).data[3])R(x,y,1+(rn()>.7?1:0),1,k%3?'#426d66':'#6c9487')}
 }
 pineCache.set(key,can);return can;
}
function pine2(x,y,s=1,v=0){const can=pixelPine(v%4);const w=Math.round(can.width*s),h=Math.round(can.height*s);oval(x+Math.round(4*s),y+1,Math.round(13*s),Math.max(2,Math.round(4*s)),'#9bb7c1');oval(x+3,y+1,Math.round(8*s),Math.max(1,Math.round(2*s)),'#7e9ca9');g.drawImage(can,Math.round(x-w/2),Math.round(y-h+1),w,h)}
function brush(x,y,s=1){g.save();g.translate(x,y);g.scale(s,s);oval(0,0,11,3,'#9cb7c3');poly([[-10,0],[-13,-4],[-9,-7],[-5,-8],[-4,-12],[2,-12],[5,-8],[10,-8],[13,-4],[10,0]],'#41685e');poly([[-10,-4],[-8,-8],[-5,-8],[-4,-12],[2,-12],[5,-8],[10,-8],[12,-5],[7,-3],[3,-5],[1,-2],[-5,-5]],'#b5d5de');poly([[-8,-5],[-6,-8],[-2,-11],[2,-10],[6,-7],[9,-7],[8,-5],[4,-6],[1,-5],[-3,-6]],'#e6f3ef');box(-6,-1,2,1,'#8eada7');box(4,-2,3,1,'#8eada7');g.restore()}
function sprigs(x,y){const c='#7d8880';line(x,y,x-2,y-5,c);line(x,y,x+3,y-7,c);line(x,y,x+6,y-2,'#a3a995');box(x-2,y-5,2,1,'#d7d9c1');box(x+3,y-7,1,2,'#d7d9c1')}
function cliff(x,y,w,h,seedV){g.save();g.translate(x,y);let t=seedV;let rr=()=>((t=(t*1664525+1013904223)>>>0)/4294967296);const pts=[[0,0],[4,-5],[13,-7],[22,-3],[31,-6],[w-7,-6],[w,0],[w,h-4],[w-6,h],[3,h],[0,h-5]];poly(pts,'#5b7481','#435b68');poly([[0,0],[4,-5],[13,-7],[22,-3],[31,-6],[w-7,-6],[w,0],[w-6,5],[6,6]],'#dce9ed');poly([[7,3],[14,2],[17,10],[12,h],[5,h-2]],'#8a9ea3');poly([[w-16,4],[w-8,3],[w-6,10],[w-12,h-1],[w-19,h-1]],'#80969d');for(let i=0;i<Math.floor(w/4);i++){let xx=4+Math.floor(rr()*(w-9)),yy=7+Math.floor(rr()*(h-8));box(xx,yy,2+Math.floor(rr()*3),1,i%3?'#6e8992':'#99aeb1');if(i%5===0)line(xx,yy,xx-2,yy+4,'#475f6e')}for(let i=0;i<Math.floor(w/5);i++){let xx=3+Math.floor(rr()*(w-5)),yy=Math.floor(rr()*4)-2;box(xx,yy,3,1,i%2?'#fffcef':'#b2cad4')}g.restore()}
const maps={
rock:{path:[[-10,194],[46,159],[79,127],[94,94],[127,76],[187,69],[232,82],[270,103],[276,125],[305,155],[359,176],[370,200],[308,200],[263,171],[213,155],[156,151],[113,156],[63,183],[32,200]],back:[[10,45,1.08],[40,31,.8],[61,52,1],[95,38,.75],[127,26,.8],[153,49,.85],[196,33,.72],[225,47,.95],[261,28,.82],[287,56,1],[321,48,1.07],[355,31,.87]],front:[[18,182,1.14],[47,195,.92],[325,193,.98],[352,175,1.08]],cliffs:[[0,75,48,14],[292,70,68,17]],brushes:[[12,109],[64,100],[294,101],[309,151],[80,163],[280,178]]},
logs:{path:[[-5,190],[58,153],[88,115],[113,102],[123,83],[165,73],[195,83],[213,104],[244,112],[271,98],[302,64],[329,61],[360,74],[360,98],[334,99],[315,129],[278,153],[231,156],[207,134],[172,123],[154,143],[132,166],[73,181],[39,200]],back:[[8,55,1.1],[36,39,.9],[60,53,.88],[91,29,.8],[119,47,.91],[144,30,.8],[172,43,.94],[200,24,.7],[228,40,.95],[250,29,.7],[284,48,.98],[312,34,.9],[343,36,1.12]],front:[[11,170,1.17],[36,192,1.03],[317,179,.95],[351,194,1.2]],cliffs:[[10,75,45,12]],brushes:[[55,129],[66,74],[140,66],[218,82],[280,149],[306,162]]},
falls:{path:[[-10,191],[42,174],[90,143],[127,137],[154,149],[195,151],[229,138],[277,133],[315,151],[360,172],[360,200],[-10,200]],back:[[0,46,1.1],[36,35,.9],[55,43,.9],[83,27,.72],[104,35,.8],[245,37,.86],[274,35,.9],[302,44,1.05],[339,37,1.04]],front:[[12,183,1.19],[48,194,.93],[321,185,1.06],[350,183,1.16]],cliffs:[[0,72,75,30],[68,58,53,31],[242,60,57,29],[298,69,62,26]],brushes:[[20,113],[59,102],[93,104],[270,103],[294,118],[306,149]]},
targets:{path:[[-10,179],[55,152],[83,110],[106,87],[150,74],[232,75],[265,94],[284,117],[300,145],[360,165],[360,200],[301,186],[244,164],[155,156],[85,161],[25,200]],back:[[4,31,.9],[27,49,1.1],[56,41,.91],[90,30,.8],[117,52,.8],[145,30,.78],[194,28,.8],[235,28,.7],[263,52,.92],[289,29,.83],[328,49,1.12],[354,37,.9]],front:[[12,181,1.05],[35,195,.90],[324,184,1.07],[350,196,.96]],cliffs:[[87,63,188,18]],brushes:[[30,100],[58,98],[297,87],[313,124],[66,172],[285,171]]},
meditate:{path:[[-10,198],[34,176],[65,149],[94,130],[125,130],[151,141],[203,143],[233,127],[262,128],[296,155],[360,175],[360,200]],back:[[8,44,1.1],[30,32,.9],[54,52,1],[78,30,.95],[105,49,.85],[241,46,.88],[266,32,.89],[296,47,1.02],[321,31,.88],[353,49,1.13]],front:[[9,181,1.04],[41,198,.91],[309,184,1.02],[349,192,1.13]],cliffs:[[65,55,45,14],[230,51,52,17]],brushes:[[25,99],[64,99],[87,137],[266,117],[297,151],[283,184]]},
stage:{path:[[-10,194],[54,155],[91,111],[115,86],[165,72],[221,76],[262,95],[281,121],[296,153],[370,182],[370,200],[-10,200]],back:[[8,50,1.12],[37,30,.84],[66,51,1],[92,28,.83],[128,47,.85],[157,28,.83],[191,42,.89],[228,29,.83],[253,46,.98],[285,33,.95],[316,46,1.1],[353,28,.9]],front:[[11,181,1.1],[43,199,.92],[320,188,.98],[355,185,1.15]],cliffs:[[0,79,58,14],[312,77,48,19]],brushes:[[42,99],[79,81],[268,75],[306,108],[70,164],[287,168]]}
};
function terrain2(kind){const m=maps[kind];box(0,0,W,H,'#d7e7e7');
 poly([[0,0],[360,0],[360,78],[303,54],[257,43],[212,57],[167,45],[112,63],[58,46],[0,60]],'#9ebfc8');
 poly([[0,18],[32,11],[61,24],[90,12],[133,28],[179,17],[222,29],[259,15],[296,27],[330,20],[360,30],[360,68],[0,76]],'#b8d4d9');
 poly([[0,40],[44,31],[77,39],[115,27],[144,44],[187,36],[216,42],[252,28],[297,39],[334,37],[360,46],[360,200],[0,200]],'#e3eeea');
 /* Snow banks across rolling elevations, not one flat white sheet. */
 for(let i=0;i<14;i++){let x=Math.floor(rand()*380)-10,y=55+Math.floor(rand()*145),w=15+Math.floor(rand()*35);oval(x,y,w,3+Math.floor(rand()*6),'#c4dce0');oval(x-3,y-3,w-3,3+Math.floor(rand()*4),'#edf5ed');}
 poly(m.path,'#a8c0c2');g.save();g.translate(0,-3);poly(m.path,'#bdc1b1');g.translate(0,-2);poly(m.path,'#d5c9ab');g.translate(0,-1);poly(m.path,'#e1d7b9');g.restore();
 /* Use path masking so gravel stays on the path, crystals stay on snow. */
 const path2=new Path2D();path2.moveTo(...m.path[0]);m.path.slice(1).forEach(p=>path2.lineTo(...p));path2.closePath();
 for(let i=0;i<850;i++){let x=Math.floor(rand()*W),y=Math.floor(36+rand()*(H-36));let on=g.isPointInPath(path2,x,y);if(on){const c=['#c0ad88','#c8b99a','#d0c2a4','#efe3c5','#c4b79b'][i%5];box(x,y,1+(i%4===0?2:0),1,c);if(i%12===0){box(x+2,y+1,2,1,'#b4a582');box(x+1,y,1,1,'#f1e7c9')}}else{box(x,y,1+(i%5===0?3:0),1,i%4?'#cbdfe2':'#f9f9eb');if(i%17===0)box(x+2,y+1,2,1,'#bacfd4')}}
 if(kind==='meditate'){poly([[88,72],[119,53],[178,48],[221,59],[264,81],[270,106],[243,129],[205,141],[147,137],[103,118],[81,96]],'#7f9faa','#506c7d');poly([[89,77],[120,57],[178,52],[222,64],[258,83],[263,105],[240,123],[205,135],[148,132],[108,115],[86,96]],'#9ac6d6');poly([[100,82],[125,63],[178,58],[221,69],[251,86],[254,102],[238,118],[206,128],[148,126],[111,111],[96,94]],'#b9dce4');for(let i=0;i<40;i++){let x=115+Math.floor(rand()*120),y=73+Math.floor(rand()*46);box(x,y,2+Math.floor(rand()*9),1,i%3?'#d1e9eb':'#96bece')}line(117,93,154,102,'#e3f4ef');line(154,102,170,117,'#e3f4ef');line(196,80,225,87,'#e8f6f1');line(225,87,240,102,'#e8f6f1')}
 for(let i=0;i<m.cliffs.length;i++)cliff(...m.cliffs[i],i+7);
 m.back.slice().sort((a,b)=>a[1]-b[1]).forEach((a,i)=>pine2(...a,(i+Math.floor(rand()*4))%4));
 for(const [x,y] of m.brushes){brush(x,y,.68+rand()*.5);sprigs(x+10,y+4)}
 snowrock(32,112,.55);snowrock(310,129,.59);snowrock(79,52,.42);snowrock(285,66,.39);
 if(kind==='rock'||kind==='logs'){fence(55,95,4);fence(231,82,4);decor(83,83,'tent');decor(283,98,'fire')}
 else if(kind==='stage'){fence(33,109,4);fence(237,108,4);decor(74,84,'tent');decor(283,98,'fire')}
 else if(kind==='targets'){fence(55,95,3);fence(233,81,3);decor(79,86,'hay')}
 else if(kind==='falls'){snowrock(75,91,1.1);snowrock(256,75,1.18);snowrock(286,108,.75);snowrock(99,81,.8)}
 else {pine2(60,92,.86,2);pine2(273,89,.91,3);snowrock(70,120,.79);snowrock(290,113,.65)}
}
function front2(kind){const m=maps[kind];m.front.slice().sort((a,b)=>a[1]-b[1]).forEach((a,i)=>pine2(...a,(i+1)%4));snowrock(66,179,.48);snowrock(290,179,.53);brush(74,190,.85);brush(282,195,.81);sprigs(94,173);sprigs(269,183);box(95,169,7,2,'#fffaf1');box(266,187,9,2,'#fffdf6')}

const mapLayers=new Map();
function cachedLayer(kind,layer){let key=kind+':'+layer+':'+indoors+':'+winter;let can=mapLayers.get(key);if(!can){can=document.createElement('canvas');can.width=W;can.height=H;const before=g;g=can.getContext('2d');g.imageSmoothingEnabled=false;const prev=seed;seed=43+['rock','logs','falls','targets','meditate','stage'].indexOf(kind)*149;if(layer==='back'){if(indoors)indoorGround(kind);else terrain2(kind)}else if(!indoors)front2(kind);if(!winter&&!indoors)warmGround(can);seed=prev;g=before;mapLayers.set(key,can)}g.drawImage(can,0,0)}
function draw(canvas,kind,tm=0,active=false,outcome=1,opts={}){actors=opts.actors||null;indoors=!!opts.indoor;winter=opts.winter!==false;g=canvas.getContext('2d');g.imageSmoothingEnabled=false;seed=43+['rock','logs','falls','targets','meditate','stage'].indexOf(kind)*149;
cachedLayer(kind,'back');
/* individual stations */
if(kind==='rock'){snowrock(121,105,.54);snowrock(252,96,.54);
 /* An angled stone ramp: its far end rises toward the second marker. */
 poly([[149,113],[279,90],[295,113],[162,143]],'#806d58','#655847');
 poly([[149,113],[279,90],[295,105],[162,136]],'#b4ac94','#7a7265');
 poly([[153,114],[279,93],[290,105],[162,132]],'#d6c9a6');
 for(let j=0;j<11;j++){let x=153+j*12,y=114-j*2;line(x,y,x+11,y+17,'#b5a782');box(x+1,y+1,6,1,'#e9ddbc')}
 poly([[162,136],[295,105],[295,113],[162,143]],'#93836b');line(161,136,295,105,'#ede6cf',1);
 box(240,92,2,24,'#765c46');poly([[242,92],[257,95],[249,101],[242,100]],'#b55a56','#794443');
 box(282,81,2,24,'#765c46');poly([[284,81],[300,84],[291,90],[284,89]],'#c49a45','#8b6934');
 }
if(kind==='logs'){for(let i=0;i<4;i++){if(indoors){snowrock(132+i*30,132-(i%2)*13,.48,false);box(123+i*30,111-(i%2)*13,18,3,'#726b65')}else{stump(132+i*30,132-(i%2)*13);plank(124+i*28,107+(i%2)*15,20)}}
 if(!indoors)for(let i=0;i<3;i++){const x=140+i*37,y=107-i%2*10;box(x-2,y-31,4,29,'#7e5e43');box(x-1,y-30,1,27,'#d0ad7e');line(x,y-31,x+20,y-35,'#6e523d',3);line(x,y-32,x+20,y-36,'#c09c73',1);const swing=active?Math.sin(tm/250+i*1.7)*5:0;line(x+15,y-33,x+15+swing,y-14,'#765643');poly([[x+9+swing,y-17],[x+20+swing,y-20],[x+22+swing,y-11],[x+11+swing,y-8]],'#b08759','#6b4d38');line(x+10+swing,y-16,x+20+swing,y-19,'#e2ba83')}
 }
if(kind==='falls'&&indoors){poly([[109,105],[135,84],[207,83],[249,113],[239,139],[197,155],[139,150],[110,132]],'#6b8693','#3f5361');poly([[116,108],[138,89],[206,89],[240,113],[231,135],[195,149],[141,144],[118,130]],'#4f9baa');for(let j=0;j<20;j++)box(135+(j*13)%92,105+(j*9)%33,4,1,j%2?'#98d0d7':'#72c1c8');for(let j=0;j<6;j++)snowrock(119+j*22,95+(j%2)*4,.42,false)}else if(kind==='falls'){cliff(113,63,120,56,24);snowrock(123,91,.73);snowrock(225,94,.80);poly([[137,80],[193,80],[207,115],[231,128],[215,142],[190,152],[150,147],[122,133],[134,117]],'#5d91b5','#496f8e');poly([[141,83],[191,83],[203,117],[221,128],[210,138],[188,147],[152,143],[131,131],[143,116]],'#84bfd4');poly([[145,67],[193,67],[193,82],[197,94],[197,112],[207,124],[183,133],[151,128],[139,117],[144,103]],'#a2d7e2');poly([[151,68],[164,68],[163,113],[170,123],[156,128],[145,118]],'#d8f0ef');poly([[173,68],[181,68],[182,114],[190,125],[175,127]],'#e1f3ed');for(let i=0;i<9;i++)line(147+i*5,69+((active?tm/45:0)+i*4)%14,147+i*5,111+i%3*3,i%3?'#b8e3e8':'#f5f8e8',1);for(let i=0;i<24;i++){let x=136+Math.floor(rand()*80),y=119+Math.floor(rand()*23);box(x,y,1+Math.floor(rand()*5),1,i%3?'#a4d4e0':'#eef5e9')}line(145,130,161,132,'#f0f9fa');line(184,137,203,132,'#d3f4fb')}
if(kind==='targets'){const hit=[active&&outcome!==0&&tm>1450,active&&outcome===3&&tm>2050,active&&outcome===3&&tm>2600];if(indoors){[[153,110],[193,101],[230,110]].forEach(([x,y],i)=>{oval(x,y+1,8,3,'#71665f');box(x-7,y-3,14,4,'#9d8970');box(x-4,y-15,8,13,'#e4d2a3');box(x-2,y-15,3,12,'#f8edc2');box(x,y-17,1,3,'#6d5f47');if(!hit[i]){poly([[x,y-25],[x-3,y-18],[x,y-16],[x+3,y-19]],'#ffc96c');box(x,y-21,1,3,'#fff2bb')}})}else{target(153,110,hit[0]);target(193,101,hit[1]);target(230,110,hit[2]);}for(let i=0;i<4;i++)line(155+20*i,135,165+20*i,135,'#9a907e');decor(258,118,'hay')}
if(kind==='meditate'){snowrock(183,123,1.8);snowrock(125,114,.55);snowrock(240,119,.55);oval(181,136,26,5,'#e9e7cd');box(179,114,1,1,'#f6efe1')}
if(kind==='stage'){poly([[112,115],[183,91],[253,114],[185,143]],'#c79e6d','#725739');poly([[112,115],[185,143],[253,114],[253,121],[185,150],[112,123]],'#765640');for(let i=0;i<7;i++)line(121+i*8,118+i*3,191+i*8,96+i*3,'#a67e51');box(130,80,4,35,'#74563e');box(232,80,4,35,'#74563e');poly([[130,80],[232,80],[232,88],[182,92],[130,88]],'#9e6a78','#674b60');poly([[134,85],[147,86],[151,94],[145,104],[134,112]],'#a65773','#71485c');poly([[227,85],[214,86],[210,94],[216,104],[227,112]],'#a65773','#71485c');line(138,88,138,108,'#e3a4ae');line(224,88,224,108,'#e3a4ae');box(176,83,8,3,'#f3d395');box(179,86,2,4,'#f3d395');box(132,79,101,2,'#f5fbf2')}
if(kind==='rock'){
let t=active?tm:0, approach=Math.min(t/800,1), push=Math.max(0,Math.min((t-900)/1800,1));
const clamp=v=>Math.min(1,Math.max(0,v));const ease=v=>v*v*(3-2*v);
let px=118+31*approach,bx=171;
if(t>=900){
 if(outcome===0){let advance=clamp((t-900)/800);let slip=clamp((t-1900)/700);bx=171+30*ease(advance)-30*ease(slip);px=bx-22-18*ease(slip)}
 else {const dist=outcome===3?104:66;bx=171+dist*ease(push);px=bx-22}
}
const floor=x=>132-Math.max(0,x-153)*.21;
let by=floor(bx),py=floor(px),walking=active&&t<2700&&(t<800||t>=900);
let leap=outcome===3&&t>2800?Math.max(0,Math.sin((t-2800)/360*Math.PI))*8:0;
snowrock(Math.round(bx),Math.round(by),.80,false);sprite(Math.round(px),Math.round(py-leap),t,outcome===0&&t>1900?6:2,walking);sprite(99,147,t,1,false,'pichu');
if(t>950&&t<2700){for(let i=0;i<4;i++){const u=(t/70+i*4)%15;box(px-u,py+2-i%2,2,1,'#f7fff9')}}
if(t>=2800){
 if(outcome===0){box(px+9,py-29,2,4,'#739dcc');box(px+7,py-25,2,2,'#9ad7ef');}
 else if(outcome===3){for(let i=0;i<8;i++){let q=(t/140+i*5)%21;let xx=px-22+i*7,yy=py-26-q;box(xx,yy,1,5,'#fff4af');box(xx-2,yy+2,5,1,'#ffffff')}}
 else {const x=240,y=88;box(x,y,2,7,'#fff4bd');box(x-2,y+2,6,2,'#fff4bd')}
}
}else{
let t=active?tm:0,go=Math.max(0,Math.min(t/950,1)),clamp=v=>Math.max(0,Math.min(v,1));
function sparkle(x,y,c='#fff4b3'){box(x,y-3,1,7,c);box(x-3,y,7,1,c);box(x,y,1,1,'#fffef4')}
function sweat(x,y){box(x,y,2,4,'#629ece');box(x-1,y+3,4,3,'#ace5f2');box(x,y+3,2,1,'#e4f7fa')}
function heart(x,y){poly([[x,y-4],[x+3,y-6],[x+6,y-4],[x+6,y],[x,y+4],[x-6,y],[x-6,y-4],[x-3,y-6]],'#cb7783','#8e5867');box(x-4,y-4,2,1,'#f8bec4')}
let x=112,y=150,row=3,walk=active&&t<950,raised=0;
if(kind==='logs'){
 const pts=[[110,151],[132,132],[162,119],[192,132],[222,119],[255,127]];
 const step=outcome===0?2:outcome===3?5:4;
 let f=clamp((t-200)/2650)*step,i=Math.min(Math.floor(f),step-1),u=f-i;
 if(outcome===0&&t>2050){let r=clamp((t-2050)/600);x=162-26*r;y=119+20*r;row=7}
 else {x=pts[i][0]+(pts[i+1][0]-pts[i][0])*u;y=pts[i][1]+(pts[i+1][1]-pts[i][1])*u;raised=(t>200&&t<2850?Math.sin(u*Math.PI)*11:0)}
 walk=active&&t<2850;row=outcome===0&&t>2050?7:1;sprite(x,y-raised,t,row,walk);
 if(t>2800){if(outcome===0)sweat(x+9,y-27);else sparkle(x+10,y-23);if(outcome===3)sparkle(x-8,y-30)}
}else if(kind==='falls'){
 x=111+58*go;y=148-25*go;if(outcome===0&&t>=1700){const r=clamp((t-1700)/700);x=169-44*r;y=123+23*r;walk=t<2400;row=7}else{row=go===1?4:3}
 sprite(x,y,t,row,walk);
 if(t>950&&t<2850&&outcome!==0){for(let i=0;i<(outcome===3?9:5);i++){let xx=x-13+(i*7)%26,yy=y-15+(t/55+i*3)%19;box(xx,yy,1,3,i%2?'#d7eff3':'#f3fbf5')}}
 if(t>=2800){if(outcome===0)sweat(x+9,y-28);else{sparkle(x+10,y-26);if(outcome===3){sparkle(x-7,y-32);oval(x,y+2,14,2,'#e4f5f2')}}}
}else if(kind==='targets'){
 x=111+56*go;y=149-7*go;row=3;sprite(x,y,t,row,walk);
 if(t>900&&t<2850){let hits=outcome===3?3:1,j=Math.min(hits-1,Math.floor((t-900)/620)),u=clamp(((t-900)%620)/450);
 if(outcome===0){let dx=x+50*u,dy=y-16-36*u;box(dx,dy,4,2,'#f6d874');line(dx-5,dy+4,dx,dy,'#d8a84b');if(u>.85)sparkle(dx+14,dy-6,'#d7dee5')}
 else {const tx=[153,193,230][j],ty=[85,76,85][j],dx=x+(tx-x)*u,dy=(y-15)+(ty-y+15)*u;line(x,y-15,dx,dy,actors?.player?.element==='Electric'?'#e7b93c':'#a3d8ef',2);box(dx-2,dy-2,5,5,actors?.player?.element==='Electric'?'#fff2a1':'#e4f6fc');if(u>.88)sparkle(tx,ty)}
 }
 if(t>2800){if(outcome===0)sweat(x+9,y-27);else{sparkle(x+7,y-26);if(outcome===3)sparkle(x-7,y-31)}}
}else if(kind==='meditate'){
 x=124+52*go;y=148-54*go;row=go===1?0:3;
 if(t>1100&&outcome===0){raised=t<1550?Math.sin(clamp((t-1100)/450)*Math.PI)*5:0;row=t>1500?7:0}
 sprite(x,y-raised,t,row,walk);
 if(t>950&&outcome!==0){for(let i=0;i<(outcome===3?3:1);i++){let r=(t/130+i*5)%19;g.strokeStyle=i%2?'#d2e9f2':'#f6e9b3';g.lineWidth=1;g.beginPath();g.ellipse(x,y+1,Math.max(1,r),Math.max(1,r*.30),0,0,2*Math.PI);g.stroke()}}
 if(t>2800&&outcome===0){box(x+6,y-34,2,8,'#e7cb7c');box(x+6,y-24,2,2,'#e7cb7c')}
 else if(t>2800&&outcome===3){sparkle(x-13,y-24);sparkle(x+14,y-27)}
}else if(kind==='stage'){
 x=112+68*go;y=150-26*go;row=0;
 if(t>950&&t<2800){let u=(t-950)/1850;let amplitude=outcome===0?4:outcome===3?29:18;x=180+Math.sin(u*4*Math.PI)*amplitude;raised=Math.max(0,Math.sin(u*8*Math.PI))*(outcome===3?8:4);walk=true;row=Math.floor(t/330)%2?1:7}
 sprite(x,y-raised,t,row,walk);sprite(143,154,t,4,false,'pichu');sprite(226,151,t,4,false,'diglett');
 if(t>2700){if(outcome===0)sweat(x+9,y-29);else{heart(143,128);heart(226,125);if(outcome===3){heart(x,y-36);sparkle(x-20,y-27);sparkle(x+20,y-25)}}}
}
if(kind!=='stage')sprite(83,151,t,1,false,'pichu');if(actors?.pals?.[2]){const old=actors.pals[1];actors.pals[1]=actors.pals[2];sprite(72,135,t,1,false,'diglett');actors.pals[1]=old}
}
cachedLayer(kind,'front')
}
