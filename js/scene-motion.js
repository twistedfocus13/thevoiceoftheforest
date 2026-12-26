// Pure helpers for foot-anchored pixel-sprite motion. No campaign or DOM state.
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export function groundBounds(room, w, h, footY, floor = room.floor ?? .25) {
  const minX = room.x + Math.min(4, Math.max(0, (room.w - w) / 2));
  const maxX = Math.max(minX, room.x + room.w - w - 4);
  const maxY = Math.max(room.y, room.y + room.h - footY - 20);
  const minY = Math.min(maxY, Math.max(room.y, room.y + room.h * floor - footY));
  return { minX, maxX, minY, maxY };
}
export function groundPoint(room, w, h, footY, x, y, floor) {
  const g = groundBounds(room, w, h, footY, floor);
  return [clamp(x, g.minX, g.maxX), clamp(y, g.minY, g.maxY)];
}
// ease in/out at the ends, nearly linear over the middle to match a gait.
export function stepProgress(t) {
  t = clamp(t, 0, 1);
  const a = .16, total = 1 - a;
  if (t < a) return (t * t / (2 * a)) / total;
  if (t > 1 - a) return 1 - ((1 - t) ** 2 / (2 * a)) / total;
  return (t - a / 2) / total;
}
export const poseTop = (footY, poseH, padding, scale) => footY - (poseH - padding) * scale;
export const depthFor = (y, footY) => 10 + Math.round(y + footY);
export const frameStops = (durations) => {
  const d = durations.map(n => Math.max(1, Number(n) || 1));
  const total = d.reduce((a,b)=>a+b,0);
  let at=0;
  return d.map((n,i)=>{ const f={offset:at/total,frame:i};at+=n;return f; });
};

// Hand-checked against the actual Woodland canopy illustration. Coordinates
// refer to feet on the visible square artwork, not sprite/top-left coordinates.
// Other artwork keeps its original room floor rules rather than guessing obstacles.
export const CANOPY_PATH = [
  [.16,.89],[.28,.88],[.39,.89],[.48,.94],[.62,.95],[.76,.95],[.87,.91],[.92,.89],
  [.43,.81],[.45,.75],[.43,.69],[.43,.61],[.41,.54],[.36,.45]
];
const CANOPY_EDGES = [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[2,8],[8,9],[9,10],[10,11],[11,12],[12,13]];
export const canopyRoom = r => typeof r.img === 'string' && r.img.endsWith('/woodland_camp.jpg') && r.w/r.h>.9&&r.w/r.h<1.1;
export function canopyPoints(room,w,h,footY) {
  return CANOPY_PATH.map(([x,y]) => groundPoint(room,w,h,footY,room.x+room.w*x-w/2,room.y+room.h*y-footY,0));
}
export function nearestPoint(points,x,y) {
  return points.reduce((best,p,i)=>Math.hypot(p[0]-x,p[1]-y)<Math.hypot(points[best][0]-x,points[best][1]-y)?i:best,0);
}
export function canopyRoute(from,to) {
  const queue=[[from]],seen=new Set([from]);
  while(queue.length){
    const route=queue.shift(),last=route.at(-1);
    if(last===to)return route;
    for(const [a,b] of CANOPY_EDGES){
      const next=a===last?b:b===last?a:-1;
      if(next<0||seen.has(next))continue;seen.add(next);queue.push([...route,next]);
    }
  }
  return [from];
}

// The map is an artwork grid with a configurable number of columns. Fit the actual available panel,
// not a fixed 96 px minimum; square cells retain the authored path geometry.
export function fitMapCell(width, height, rows, max = Infinity, cols = 4) {
  const w = Math.max(0, (width - 4) / cols);
  const h = Number.isFinite(height) ? Math.max(0, (height - 14) / rows) : Infinity;
  return Math.max(1, Math.floor(Math.min(w, h, max)));
}
