// Reine Spiellogik (läuft beim Gastgeber, testbar in Node).
export const CELL = 2, HALF = 25, RADIUS = 38, MAXP = 10;
export const COLORS = [0xe53935,0x1e88e5,0x43a047,0xfdd835,0x8e24aa,0xfb8c00,0x00acc1,0xec407a,0x8d6e63,0xeceff1];
export const CLASSES = [
  {name:'Ritter', icon:'🛡️', hp:115, bowCd:1.1, arrow:18, wall:10, tower:90},
  {name:'Schütze', icon:'🏹', hp:100, bowCd:0.7, arrow:24, wall:10, tower:90},
  {name:'Baumeister', icon:'🔨', hp:100, bowCd:1.1, arrow:18, wall:6, tower:65}
];
export const BUILD_TIME = 45, COST_WALL = 10, COST_HORSE = 50, COST_GRIFFIN = 90, COST_BOAR = 70, COST_TOWER = 90, COST_HEAL = 40, COST_TRAP = 30, MAX_TRAPS = 5, HOME_CD = 30, EGG_HP = 400, MAX_TOWERS = 3, TOWER_HP = 150, WALL_HP = 60, OVERTIME = 360;
export const DRAGON_AT = 45, DRAGON_HP = 350, DRAGON_RIDE = 30;
const dist = (a,b) => Math.hypot(a.x-b.x, a.z-b.z);
export const key = (cx,cz) => cx+','+cz;
const cellOf = v => Math.round(v/CELL);

export function newGame(players, teams, buildTime = BUILD_TIME, overtime = OVERTIME) {
  const list = players.map((p,i) => ({...p, team: teams ? i%2 : i}));
  // Teams liegen sich gegenüber
  const order = [...list].sort((a,b) => a.team-b.team);
  const g = { level:1, overtime, traps:new Map(), phase:'build', t:buildTime, clock:0, teams, walls:new Map(), wallV:1, players:[], eggs:[], arrows:[], winner:null, msg:[], fx:[], dragon:{x:0,z:0,hp:0,next:DRAGON_AT,cd:0,dir:0} };
  order.forEach((p,n) => {
    const a = n/order.length*Math.PI*2;
    const hx = cellOf(Math.cos(a)*RADIUS)*CELL, hz = cellOf(Math.sin(a)*RADIUS)*CELL;
    const color = teams ? COLORS[p.team] : COLORS[n];
    const inward = Math.atan2(-hz,-hx);
    // leicht seitlich, damit das Ei nicht die Sicht verdeckt
    const sx = hx+Math.cos(inward)*3-Math.sin(inward)*2.8, sz = hz+Math.sin(inward)*3+Math.cos(inward)*2.8;
    g.players.push({ id:p.id, name:p.name, bot:!!p.bot, team:p.team, color, hx:sx, hz:sz, x:sx, z:sz, dir:inward,
      cls:CLASSES[p.cls]?p.cls:1, max:(CLASSES[p.cls]||CLASSES[1]).hp, hp:(CLASSES[p.cls]||CLASSES[1]).hp, cdE:0, safe:0, cdH:0, chan:0, gold:60, block:false, rollT:0, cdR:0, combo:0, comboT:0, alarm:0, horse:false, boar:false, fly:0, ride:0, dead:0, out:false, cdS:0, cdB:0, swing:0, mx:0, mz:0, kills:0, eggD:0, eggK:0, deaths:0 });
    g.eggs.push({ owner:p.id, team:p.team, color, x:hx, z:hz, hp:EGG_HP });
    // Startmauern: Ring 7x7 mit Toren
    const cx = hx/CELL, cz = hz/CELL;
    for (let i=-3;i<=3;i++) for (let j=-3;j<=3;j++) {
      if (Math.max(Math.abs(i),Math.abs(j))!==3) continue;
      const wa = Math.atan2(j,i), d = Math.abs(Math.atan2(Math.sin(wa-inward), Math.cos(wa-inward)));
      if (d < 0.4) continue; // Tor zur Mitte
      const corner = Math.abs(i)===3 && Math.abs(j)===3;
      g.walls.set(key(cx+i,cz+j), corner ? {hp:TOWER_HP, team:p.team, color, kind:'t'} : {hp:WALL_HP, team:p.team, color, kind:'w'});
    }
  });
  return g;
}

function blocked(g,x,z,team,r=0.6) {
  if (Math.hypot(x,z) > RADIUS+12) return true;
  for (let cx=cellOf(x-r); cx<=cellOf(x+r); cx++)
    for (let cz=cellOf(z-r); cz<=cellOf(z+r); cz++) {
      const k = key(cx,cz);
      if (g.walls.has(k) && g.walls.get(k).team!==team && Math.abs(x-cx*CELL)<CELL/2+r && Math.abs(z-cz*CELL)<CELL/2+r) return k;
    }
  for (const e of g.eggs) if (e.hp>0 && Math.hypot(x-e.x,z-e.z) < 1.2+r) return 'egg';
  return false;
}

const fx = (g,type,x,z,v=0,id) => g.fx.push({type,x:Math.round(x*10)/10,z:Math.round(z*10)/10,v:Math.round(v),id});
function hurtWall(g,k,d) {
  { const [cx,cz]=k.split(',').map(Number); fx(g,'stone',cx*CELL,cz*CELL,d); }
  const w = g.walls.get(k); if (!w) return;
  w.hp -= d; if (w.hp<=0) g.walls.delete(k);
  g.wallV++;
}
function hurtEgg(g,e,d,by) {
  if (e.hp<=0 || g.phase!=='fight') return;
  if (by) { by.eggD += Math.min(e.hp,d); if (d>=e.hp) by.eggK++; }
  e.hp = Math.max(0, e.hp-d);
  if (d>=1) fx(g,'egg',e.x,e.z,d,e.owner);
  for (const p of g.players) if (p.team===e.team) p.alarm = 2.5;
  if (e.hp===0) {
    fx(g,'boom',e.x,e.z);
    const o = g.players.find(p=>p.id===e.owner);
    g.msg.push(`Das Ei von ${o.name} ist zerstört!`);
    if (o.dead>0) o.out = true;
  }
}
function hurtPlayer(g,p,d,by,from=by) {
  if (by?.bot) d *= [0.6,1,1.15][g.level];
  if (p.dead>0 || p.out || g.phase!=='fight' || p.rollT>0 || p.safe>0) return;
  if (p.block && from) { // Schild wirkt nach vorne
    const a = Math.atan2(from.z-p.z,from.x-p.x)-p.dir;
    if (Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<1.3) { d*=0.2; fx(g,'block',p.x,p.z,0,p.id); }
  }
  p.hp -= d; p.chan = 0;
  if (d>=1) fx(g,'hit',p.x,p.z,d,p.id);
  if (p.hp>0) return;
  fx(g,'die',p.x,p.z,0,p.id);
  p.hp = 0; p.block=false; p.rollT=0; p.fly = 0; p.ride = 0; p.horse = false; p.boar = false; p.dead = 5; p.deaths++;
  if (by) { by.kills++; by.gold += 25; g.msg.push(`${by.name} ⚔️ ${p.name}`); }
  const egg = g.eggs.find(e=>e.owner===p.id);
  if (egg.hp<=0) { p.out = true; g.msg.push(`${p.name} ist ausgeschieden`); }
}
const alive = p => !p.out && p.dead<=0;
const inFront = (p,t,range,arc) => {
  const d = dist(p,t); if (d>range) return false;
  const a = Math.atan2(t.z-p.z,t.x-p.x)-p.dir;
  return d<1 || Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<arc;
};

export function act(g,id,a) {
  const p = g.players.find(q=>q.id===id);
  if (!p) return;
  if (a.startsWith('emote')) { if (p.cdE<=0) { p.cdE=1.5; fx(g,'emote',p.x,p.z,+a.slice(5)||0,p.id); } return; }
  if (!alive(p) || g.phase==='over') return;
  if (a==='block' || a==='unblock') { p.block = a==='block' && p.ride<=0; return; }
  if (a==='roll' && p.cdR<=0 && p.fly<=0 && p.ride<=0) { p.cdR = 2; p.rollT = 0.32; p.block=false; fx(g,'roll',p.x,p.z,0,p.id); return; }
  if (a==='sword' && p.cdS<=0 && !p.block) {
    p.cdS = p.bot ? [1.3,0.85,0.55][g.level] : 0.45; p.swing = 0.25;
    // Dritter Schlag in Folge ist ein Wuchtschlag
    p.combo = p.comboT>0 ? (p.combo+1)%3 : 0; p.comboT = 1.1;
    const heavy = p.combo===2; if (heavy) { p.cdS += 0.25; p.swing = 0.35; }
    p.safe = 0;
    // Zielhilfe: zum nächsten Gegner in Reichweite drehen
    let near=null, nd=4;
    for (const q of g.players) if (q.team!==p.team && alive(q) && dist(p,q)<nd && inFront(p,q,4,1.9)) { near=q; nd=dist(p,q); }
    if (near) p.dir = Math.atan2(near.z-p.z,near.x-p.x);
    // Ausfallschritt nach vorne
    const lx=p.x+Math.cos(p.dir)*0.45, lz=p.z+Math.sin(p.dir)*0.45;
    if (p.fly<=0 && p.ride<=0 && !blocked(g,lx,lz,p.team) && (!near || nd>1.6)) { p.x=lx; p.z=lz; }
    // Eber: Rammbock gegen Mauern und Eier
    const ram = p.boar ? 3 : 1;
    fx(g,'swing',p.x,p.z,0,p.id);
    const dr=g.dragon; if (dr.hp>0 && inFront(p,dr,4.5,1.3)) hurtDragon(g,25,p);
    for (const q of g.players) if (q.team!==p.team && alive(q) && inFront(p,q,3.2,1.2)) { hurtPlayer(g,q,heavy?40:22,p); if (heavy && alive(q) && q.rollT<=0 && !q.block) { const kx=q.x+Math.cos(p.dir)*1.6, kz=q.z+Math.sin(p.dir)*1.6; if (!blocked(g,kx,kz,q.team)) { q.x=kx; q.z=kz; } } }
    for (const e of g.eggs) if (e.team!==p.team && inFront(p,e,3.8,1.2)) hurtEgg(g,e,12*(p.boar?2:1),p);
    // nächste feindliche Mauer vor mir
    let best=null, bd=3.0;
    if (g.phase==='fight') for (const [k,w] of g.walls) {
      if (w.team===p.team) continue;
      const [cx,cz]=k.split(',').map(Number), t={x:cx*CELL,z:cz*CELL};
      if (inFront(p,t,bd,1.1)) { best=k; bd=dist(p,t); }
    }
    if (best) hurtWall(g,best,20*ram);
  } else if (a==='bow' && p.cdB<=0 && g.phase==='fight' && !p.block) {
    p.cdB = CLASSES[p.cls].bowCd; p.safe = 0;
    // Zielhilfe: nächster Gegner ungefähr in Blickrichtung
    let dir=p.dir, bd=22;
    for (const q of g.players) if (q.team!==p.team && alive(q) && inFront(p,q,bd,p.look===undefined?0.7:0.4)) { bd=dist(p,q); dir=Math.atan2(q.z-p.z,q.x-p.x); }
    const dr=g.dragon;
    if (dr.hp>0 && inFront(p,dr,bd,0.5)) dir=Math.atan2(dr.z-p.z,dr.x-p.x);
    p.dir = dir;
    const fire = p.ride>0;
    if (fire) p.cdB = 0.8;
    fx(g,fire?'fire':'bow',p.x,p.z,0,p.id);
    g.arrows.push({x:p.x, z:p.z, dir, life:0.8, owner:p.id, team:p.team, fire, dmg:CLASSES[p.cls].arrow});
  } else if (a==='wall' && p.gold>=CLASSES[p.cls].wall && !g.crumbled) {
    const cx = cellOf(p.x+Math.cos(p.dir)*2.4), cz = cellOf(p.z+Math.sin(p.dir)*2.4), x=cx*CELL, z=cz*CELL;
    if (g.walls.has(key(cx,cz)) || Math.hypot(x,z)>RADIUS+11 || Math.hypot(x,z)<7) return;
    if (g.eggs.some(e=>Math.hypot(e.x-x,e.z-z)<(e.team===p.team?2.5:9))) return;
    if (g.players.some(q=>alive(q) && Math.abs(q.x-x)<CELL/2+0.6 && Math.abs(q.z-z)<CELL/2+0.6)) return;
    p.gold -= CLASSES[p.cls].wall; g.walls.set(key(cx,cz), {hp:WALL_HP, team:p.team, color:p.color, kind:'w'}); g.wallV++; fx(g,'build',x,z);
  } else if (a==='tower' && p.gold>=CLASSES[p.cls].tower && !g.crumbled) {
    const cx = cellOf(p.x+Math.cos(p.dir)*2.4), cz = cellOf(p.z+Math.sin(p.dir)*2.4), x=cx*CELL, z=cz*CELL, k=key(cx,cz);
    const old = g.walls.get(k);
    const mine = [...g.walls.values()].filter(w=>w.owner===p.id).length;
    if (mine>=MAX_TOWERS || (old && (old.team!==p.team || old.kind==='t')) || Math.hypot(x,z)<9 || Math.hypot(x,z)>RADIUS+11) return;
    if (g.eggs.some(e=>Math.hypot(e.x-x,e.z-z)<(e.team===p.team?2.5:12))) return;
    if (g.players.some(q=>alive(q) && Math.abs(q.x-x)<CELL/2+0.6 && Math.abs(q.z-z)<CELL/2+0.6)) return;
    p.gold -= CLASSES[p.cls].tower; g.walls.set(k, {hp:TOWER_HP, team:p.team, color:p.color, kind:'t', owner:p.id, shoots:true, cd:1}); g.wallV++; fx(g,'build',x,z);
  } else if (a==='trap' && p.gold>=COST_TRAP) {
    const cx=cellOf(p.x), cz=cellOf(p.z), k=key(cx,cz);
    if (g.traps.has(k) || g.walls.has(k) || p.fly>0 || p.ride>0 || [...g.traps.values()].filter(t=>t.owner===p.id).length>=MAX_TRAPS) return;
    if (g.eggs.some(e=>e.team!==p.team && Math.hypot(e.x-cx*CELL,e.z-cz*CELL)<10)) return;
    p.gold -= COST_TRAP; g.traps.set(k,{owner:p.id, team:p.team, x:cx*CELL, z:cz*CELL}); fx(g,'build',cx*CELL,cz*CELL);
  } else if (a==='home' && p.cdH<=0 && p.chan<=0) {
    if (Math.hypot(p.x-p.hx,p.z-p.hz)<6) return;
    p.chan = 1.5; fx(g,'call',p.x,p.z,0,p.id);
  } else if (a==='heal' && p.gold>=COST_HEAL) {
    const e = g.eggs.find(e=>e.owner===p.id);
    if (e.hp<=0 || e.hp>=EGG_HP || dist(p,e)>6) return;
    p.gold -= COST_HEAL; e.hp = Math.min(EGG_HP, e.hp+80); fx(g,'heal',e.x,e.z,80,p.id);
  } else if (a==='horse' && !p.horse && p.ride<=0 && p.gold>=COST_HORSE) {
    p.gold -= COST_HORSE; p.horse = true; p.boar = false; fx(g,'buy',p.x,p.z,0,p.id);
  } else if (a==='boar' && !p.boar && p.ride<=0 && p.gold>=COST_BOAR) {
    p.gold -= COST_BOAR; p.boar = true; p.horse = false; fx(g,'buy',p.x,p.z,0,p.id);
  } else if (a==='griffin' && p.fly<=0 && p.ride<=0 && p.gold>=COST_GRIFFIN) {
    p.gold -= COST_GRIFFIN; p.fly = 9; fx(g,'buy',p.x,p.z,0,p.id);
  }
}

function hurtDragon(g,d,by) {
  const dr=g.dragon; if (dr.hp<=0 || g.phase!=='fight') return;
  dr.hp -= d; fx(g,'hit',dr.x,dr.z,d,'dragon');
  if (dr.hp>0) return;
  dr.hp=0; dr.next=g.t+60; fx(g,'boom',dr.x,dr.z);
  if (by && alive(by)) { by.ride=DRAGON_RIDE; by.fly=0; by.horse=false; by.boar=false; by.hp=by.max; g.msg.push(`${by.name} reitet den Drachen!`); }
}
function dragonThink(g,dt) {
  const dr=g.dragon;
  if (dr.hp<=0) { if (g.t>=dr.next && !g.crumbled && !g.players.some(p=>p.ride>0)) { dr.hp=DRAGON_HP; g.msg.push('Ein Drache landet in der Mitte!'); fx(g,'roar',0,0); } return; }
  dr.cd-=dt;
  let t=null, bd=10;
  for (const p of g.players) if (alive(p) && dist(dr,p)<bd) { t=p; bd=dist(dr,p); }
  if (!t) { dr.hp=Math.min(DRAGON_HP,dr.hp+dt*10); return; }
  dr.dir=Math.atan2(t.z-dr.z,t.x-dr.x);
  if (dr.cd<=0) {
    dr.cd=2.2; fx(g,'fire',dr.x,dr.z);
    fx(g,'blast',t.x,t.z);
    for (const p of g.players) if (alive(p) && dist(p,t)<2.5) hurtPlayer(g,p,16);
  }
}

// Kürzester Weg auf dem Raster (Eimer-Warteschlange, Kosten 2 gerade, 3 schräg, Mauer +16)
export function findPath(g,from,to,team) {
  const N=28, W=2*N+1, idx=(x,z)=>(x+N)+(z+N)*W;
  const cl=v=>Math.max(-N,Math.min(N,cellOf(v)));
  const start=idx(cl(from.x),cl(from.z)), goal=idx(cl(to.x),cl(to.z));
  const cost=new Int32Array(W*W).fill(1e9), prev=new Int32Array(W*W).fill(-1), buckets=[[start]];
  cost[start]=0;
  // Mauern einmal ins Raster eintragen, das ist viel schneller als tausende Nachschläge
  const grid=new Uint8Array(W*W);
  for (const [k,w] of g.walls) if (w.team!==team) { const [x,z]=k.split(',').map(Number); if (Math.abs(x)<=N && Math.abs(z)<=N) grid[idx(x,z)]=1; }
  const solid=(x,z)=> Math.abs(x)<=N && Math.abs(z)<=N && grid[idx(x,z)]===1;
  for (let c=0;c<buckets.length;c++) for (const i of buckets[c]||[]) {
    if (cost[i]!==c) continue;
    if (i===goal) { c=buckets.length; break; }
    const x=i%W-N, z=Math.floor(i/W)-N;
    for (let dx=-1;dx<=1;dx++) for (let dz=-1;dz<=1;dz++) {
      const nx=x+dx, nz=z+dz;
      if ((!dx&&!dz) || Math.abs(nx)>N || Math.abs(nz)>N) continue;
      if (dx&&dz && (solid(x+dx,z)||solid(x,z+dz))) continue; // nicht um Ecken schneiden
      const j=idx(nx,nz), k=c+(dx&&dz?3:2)+(solid(nx,nz)?16:0);
      if (k<cost[j]) { cost[j]=k; prev[j]=i; (buckets[k]||=[]).push(j); }
    }
  }
  const path=[];
  for (let i=goal; i!==start && i>=0; i=prev[i]) path.unshift({x:(i%W-N)*CELL, z:(Math.floor(i/W)-N)*CELL});
  return path;
}

function botThink(g,p) {
  const egg = g.eggs.find(e=>e.owner===p.id);
  if (g.phase==='build') { p.mx=p.mz=0; return; }
  if (p.gold>=COST_HORSE && !p.horse) act(g,p.id,'horse');
  if (p.ride>0 && Math.random()<0.1) act(g,p.id,'bow');
  if (p.alarm>0 && egg.hp>0 && dist(p,egg)>22 && Math.random()<0.004) act(g,p.id,'home');
  if (p.chan>0) { p.mx=p.mz=0; return; }
  if (egg.hp>0 && egg.hp<EGG_HP-80 && dist(p,egg)<5.5 && Math.random()<0.01) act(g,p.id,'heal');
  if (dist(p,egg)<8 && p.gold>=COST_TOWER+40 && Math.random()<0.02) { const d=p.dir; p.dir=Math.atan2(-egg.z,-egg.x)+(Math.random()-0.5)*2; act(g,p.id,'tower'); p.dir=d; }
  if (p.block && Math.random()<0.08) act(g,p.id,'unblock');
  let foe=null, fd=12;
  for (const q of g.players) if (q.team!==p.team && alive(q) && dist(p,q)<fd) { foe=q; fd=dist(p,q); }
  if (foe && fd<4 && foe.swing>0 && Math.random()<[0.01,0.06,0.2][g.level]) act(g,p.id,'block');
  let target=foe;
  if (!foe && p.alarm>0 && egg.hp>0 && dist(p,egg)>5 && dist(p,egg)<16) target=egg;
  if (!target) {
    const eg = g.eggs.filter(e=>e.team!==p.team && e.hp>0).sort((a,b)=>dist(p,a)-dist(p,b))[0];
    target = eg || g.players.filter(q=>q.team!==p.team && !q.out).sort((a,b)=>dist(p,a)-dist(p,b))[0];
  }
  if (!target) { p.mx=p.mz=0; return; }
  const d = dist(p,target), a = Math.atan2(target.z-p.z,target.x-p.x);
  p.mx = d>2.4 ? Math.cos(a) : 0; p.mz = d>2.4 ? Math.sin(a) : 0;
  if (d<=2.4) p.dir=a;
  // Wegsuche: eigene Mauern sind frei, feindliche kosten Zeit zum Einreißen
  p.tick = (p.tick||0)+1;
  if (d>2.4 && p.fly<=0 && p.ride<=0) {
    if (!p.way || p.tick%12===0 || p.wayV!==g.wallV) { p.way = findPath(g,p,target,p.team); p.wayV = g.wallV; }
    while (p.way.length && Math.hypot(p.way[0].x-p.x,p.way[0].z-p.z)<1) p.way.shift();
    const n = p.way[0];
    if (n) {
      const na = Math.atan2(n.z-p.z,n.x-p.x); p.mx=Math.cos(na); p.mz=Math.sin(na);
      if (blocked(g,p.x+Math.cos(na)*1.2, p.z+Math.sin(na)*1.2, p.team)) { p.dir=na; act(g,p.id,'sword'); }
    }
  }
  if (d<3.6 && target!==egg) act(g,p.id,'sword');
  else if (foe && d>6 && Math.random()<(g.level===2?0.06:g.level===0?0.008:0.03)) act(g,p.id,'bow');
}

export function step(g,dt) {
  if (g.phase==='over') return;
  g.clock += dt;
  if (g.phase==='build') { g.t -= dt; if (g.t<=0) { g.phase='fight'; g.t=0; g.msg.push('Zum Angriff!'); } }
  else g.t += dt;
  const over = g.phase==='fight' && g.t>g.overtime;
  for (const p of g.players) {
    p.cdS-=dt; p.cdB-=dt; p.swing-=dt; p.cdR-=dt; p.comboT-=dt; p.alarm-=dt; p.safe-=dt; p.cdH-=dt;
    // Heilung in der eigenen Burg
    if (!g.crumbled && p.dead<=0 && p.hp<p.max && Math.hypot(p.x-p.hx,p.z-p.hz)<6) p.hp=Math.min(p.max,p.hp+dt*7);
    if (p.rollT>0) p.rollT-=dt;
    if (p.fly>0) p.fly-=dt;
    if (p.cdE>0) p.cdE-=dt;
    if (p.ride>0) { p.ride-=dt; if (p.ride<=0) { g.dragon.next=g.t+60; g.msg.push('Der Drache fliegt davon'); } }
    if (p.out) continue;
    p.gold += dt*(Math.hypot(p.x,p.z)<7 && p.dead<=0 ? 5 : 1);
    if (p.dead>0) {
      p.dead -= dt;
      if (p.dead<=0) {
        const e = g.eggs.find(e=>e.owner===p.id);
        if (e.hp<=0) p.out = true;
        else { p.x=p.hx; p.z=p.hz; p.hp=p.max; p.dead=0; p.safe=2.5; }
      }
      continue;
    }
    if (p.bot) botThink(g,p);
    if (p.chan>0) { p.chan-=dt; if (p.chan<=0) { fx(g,'call',p.x,p.z,0,p.id); p.x=p.hx; p.z=p.hz; p.cdH=HOME_CD; fx(g,'heal',p.x,p.z,0,p.id); } }
    if (p.fly<=0 && p.ride<=0) { const k=key(cellOf(p.x),cellOf(p.z)), tr=g.traps.get(k);
      if (tr && tr.team!==p.team && g.phase==='fight' && p.rollT<=0) { g.traps.delete(k); fx(g,'spikes',tr.x,tr.z,0,p.id); p.safe=0; hurtPlayer(g,p,45,g.players.find(q=>q.id===tr.owner),null); } }
    let len = Math.hypot(p.mx,p.mz);
    let mvx = p.mx, mvz = p.mz;
    if (p.rollT>0 && len<0.1) { mvx=Math.cos(p.dir); mvz=Math.sin(p.dir); len=1; }
    if (p.look!==undefined) p.dir = p.look;
    if (len>0.1) {
      if (p.look===undefined) p.dir = Math.atan2(mvz,mvx);
      const air = p.fly>0 || p.ride>0;
      const s = (p.rollT>0?22:air?15:p.horse?14:p.boar?11:8.5)*(p.block?0.45:1)*dt/Math.max(p.rollT>0?len:1,len);
      // Flieger ignorieren Mauern; steckt man fest (z. B. nach der Landung), darf man heraus
      const stuck = air ? Math.hypot(p.x+mvx*s,p.z+mvz*s)<RADIUS+12 : blocked(g,p.x,p.z,p.team);
      if (stuck || !blocked(g,p.x+mvx*s,p.z,p.team)) p.x += mvx*s;
      if (stuck || !blocked(g,p.x,p.z+mvz*s,p.team)) p.z += mvz*s;
    }
  }
  for (const a of g.arrows) {
    a.life -= dt;
    for (let i=0;i<3 && a.life>0;i++) {
      a.x += Math.cos(a.dir)*32*dt/3; a.z += Math.sin(a.dir)*32*dt/3;
      const owner = g.players.find(p=>p.id===a.owner);
      const hit = g.players.find(p=>p.team!==a.team && alive(p) && dist(a,p)<1.1);
      if (a.fire) {
        const eg = g.eggs.find(e=>e.hp>0 && e.team!==a.team && dist(a,e)<1.8);
        const k = key(cellOf(a.x),cellOf(a.z)), wl = g.walls.get(k);
        if (hit || eg || (wl && wl.team!==a.team) || a.life<=dt/3) {
          fx(g,'blast',a.x,a.z);
          for (const q of g.players) if (q.team!==a.team && alive(q) && dist(a,q)<3) hurtPlayer(g,q,25,owner);
          for (const e of g.eggs) if (e.team!==a.team && dist(a,e)<3) hurtEgg(g,e,14,owner);
          for (const [wk,w] of [...g.walls]) { const [cx,cz]=wk.split(',').map(Number); if (w.team!==a.team && Math.hypot(cx*CELL-a.x,cz*CELL-a.z)<3) hurtWall(g,wk,35); }
          if (g.dragon.hp>0 && dist(a,g.dragon)<3) hurtDragon(g,30,owner);
          a.life=0;
        }
        continue;
      }
      if (hit) { hurtPlayer(g,hit,a.tower?10:a.dmg||18,owner,{x:a.x-Math.cos(a.dir)*3,z:a.z-Math.sin(a.dir)*3}); a.life=0; break; }
      if (g.dragon.hp>0 && dist(a,g.dragon)<2.2) { hurtDragon(g,18,owner); a.life=0; break; }
      const egg = g.eggs.find(e=>e.hp>0 && dist(a,e)<1.4);
      if (egg) { if (egg.team!==a.team) hurtEgg(g,egg,5,owner); a.life=0; break; }
      const w = g.walls.get(key(cellOf(a.x),cellOf(a.z)));
      if (w && w.team!==a.team) { hurtWall(g,key(cellOf(a.x),cellOf(a.z)),5); a.life=0; }
    }
  }
  g.arrows = g.arrows.filter(a=>a.life>0);
  if (g.phase==='fight') for (const [k,w] of g.walls) {
    if (!w.shoots) continue;
    w.cd -= dt; if (w.cd>0) continue;
    const [cx,cz]=k.split(',').map(Number), t={x:cx*CELL,z:cz*CELL};
    const q = g.players.find(q=>q.team!==w.team && alive(q) && dist(t,q)<13);
    if (q) { w.cd=1.4; const dir=Math.atan2(q.z-t.z,q.x-t.x); g.arrows.push({x:t.x+Math.cos(dir)*1.6, z:t.z+Math.sin(dir)*1.6, dir, life:0.45, owner:w.owner, team:w.team, tower:true}); }
  }
  if (g.phase==='fight') dragonThink(g,dt);
  if (over) {
    if (!g.crumbled) { g.crumbled=true; g.walls.clear(); g.wallV++; g.msg.push('Verlängerung! Mauern und Eier zerfallen'); }
    for (const e of g.eggs) hurtEgg(g,e,dt*6);
    if (g.t>g.overtime+40) for (const q of g.players) if (!q.out) { q.safe=0; q.rollT=0; hurtPlayer(g,q,dt*5*(1+Math.random())); }
  }
  if (g.phase==='fight') {
    const left = new Set(g.players.filter(p=>!p.out).map(p=>p.team));
    if (left.size<=1) {
      g.phase='over';
      const t = [...left][0];
      g.winner = t===undefined ? 'Unentschieden' : g.players.filter(p=>p.team===t).map(p=>p.name).join(' & ');
    }
  }
}

export function snapshot(g, withWalls) {
  const r = v => Math.round(v*100)/100;
  return {
    phase:g.phase, t:r(g.t), winner:g.winner, teams:g.teams, wallV:g.wallV,
    walls: withWalls ? [...g.walls].map(([k,w])=>[k,w.color,w.hp,w.kind,w.shoots?1:0]) : undefined,
    players: g.players.map(p=>({id:p.id,name:p.name,color:p.color,team:p.team,x:r(p.x),z:r(p.z),dir:r(p.dir),hp:p.hp,cls:p.cls,max:p.max,gold:Math.floor(p.gold),horse:p.horse,boar:p.boar,fly:p.fly>0,ride:r(Math.max(0,p.ride)),dead:r(Math.max(0,p.dead)),out:p.out,swing:p.swing>0,combo:p.combo,block:p.block,chan:p.chan>0,cdH:r(Math.max(0,p.cdH)),safe:p.safe>0,roll:p.rollT>0,cdR:r(Math.max(0,p.cdR)),alarm:p.alarm>0,kills:p.kills,eggD:Math.round(p.eggD),eggK:p.eggK,deaths:p.deaths})),
    eggs: g.eggs.map(e=>({owner:e.owner,color:e.color,x:e.x,z:e.z,hp:Math.ceil(e.hp)})),
    traps: [...g.traps.values()].map(t=>[t.x,t.z,t.team]),
    arrows: g.arrows.map(a=>({x:r(a.x),z:r(a.z),dir:r(a.dir),fire:a.fire})),
    dragon: {x:g.dragon.x,z:g.dragon.z,hp:Math.ceil(g.dragon.hp),dir:r(g.dragon.dir)},
    fx: g.fx.slice(),
    msg: g.msg.slice()
  };
}
