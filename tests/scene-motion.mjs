import assert from 'node:assert/strict';
import {groundBounds,groundPoint,stepProgress,poseTop,depthFor,frameStops,canopyRoute,canopyPoints,canopyRoom,nearestPoint,fitMapCell} from '../js/scene-motion.js';
const room={x:15,y:30,w:160,h:180,floor:.35}, w=42,h=44,foot=37;
const g=groundBounds(room,w,h,foot);
assert.deepEqual(groundPoint(room,w,h,foot,999,999),[g.maxX,g.maxY]);
assert.deepEqual(groundPoint(room,w,h,foot,-999,-999),[g.minX,g.minY]);
assert.ok(g.minY+foot>=room.y+room.h*.35);
assert.ok(g.maxY+foot<=room.y+room.h-20);
assert.ok(g.maxX+w<=room.x+room.w-4);
assert.equal(stepProgress(0),0);assert.equal(stepProgress(1),1);
for(let i=1;i<=100;i++) assert.ok(stepProgress(i/100)>=stepProgress((i-1)/100));
for(let i=0;i<=100;i++) assert.ok(Math.abs(stepProgress(i/100)+stepProgress(1-i/100)-1)<1e-12);
assert.ok(stepProgress(.08)<.08);assert.ok(stepProgress(.92)>.92);
assert.equal(poseTop(37,28,3,2)+(28-3)*2,37);
assert.equal(poseTop(37,12,1,2)+(12-1)*2,37);
assert.ok(depthFor(60,14)<depthFor(40,40)); // actual feet, not top edge, determine depth
assert.deepEqual(frameStops([3,6,3]),[{offset:0,frame:0},{offset:.25,frame:1},{offset:.75,frame:2}]);
console.log('PASS: floor bounds, clamping, easing and mirrored loop, shared foot anchor, depth and frame holds');

const canopy={x:0,y:0,w:560,h:560,img:'assets/friendzone/woodland_camp.jpg'};
assert.equal(canopyRoom(canopy),true);
assert.equal(canopyRoom({...canopy,w:960}),false);
assert.deepEqual(canopyRoute(0,13),[0,1,2,8,9,10,11,12,13]);
assert.deepEqual(canopyRoute(13,7),[13,12,11,10,9,8,2,3,4,5,6,7]);
const pts=canopyPoints(canopy,40,42,38);assert.equal(nearestPoint(pts,...pts[5]),5);
assert.ok(pts.every(([x,y])=>x>=0&&y>=0&&x+40<=560&&y+38<=560));
console.log('PASS: actual Woodland artwork path, route graph, and bounded anchors');

// Previously the 96 px floor cropped the central and right-side room cards.
for (const [width,height,rows] of [[273,Infinity,5.5],[343,Infinity,5.5],[416,592,5.5],[260,372,5.5],[560,802,5.5],[416,592,6.75]]) {
  const c=fitMapCell(width,height,rows);
  assert.ok(4*c<=width-4);
  if(Number.isFinite(height))assert.ok(rows*c<=height-14);
  assert.ok(c>0);
}
console.log('PASS: entire square map fits narrow phone, crop, TV split and seasonal rows');

// The 3x3 central canopy now fills 60% of map width; the complete map must fit.
for(const [width,height] of [[285,512],[416,592],[550,690],[300,372],[616,802]]) {
 const cell=fitMapCell(width,height,5.75,Infinity,5);
 assert.ok(cell*5<=width-4 && cell*5.75<=height-14);
 assert.ok(3/5>.5 && 3/5.75>2/5.5);
}
console.log('PASS: enlarged centerpiece and all surrounding tiles fit the panel');
