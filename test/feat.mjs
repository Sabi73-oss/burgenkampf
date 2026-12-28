import assert from 'assert';
import * as S from '../src/sim.js';
const g=S.newGame([{id:'a',name:'A'},{id:'b',name:'B'}],false,0.1);
const run=s=>{for(let i=0;i<s*30;i++)S.step(g,1/30)};
run(S.DRAGON_AT+2); console.log('dragon',g.dragon.hp);
const a=g.players[0];
for(let i=0;i<60 && g.dragon.hp>0;i++){a.x=3;a.z=0;a.dir=Math.PI;a.hp=100;S.act(g,'a','sword');run(0.55);}
console.log('ride',a.ride>0, g.dragon.hp);
a.x=a.hx;a.z=a.hz; a.gold=200; S.act(g,'a','griffin'); console.log('griffin blocked while riding', a.gold===200);
const e=g.eggs.find(e=>e.owner==='b'); const n=g.walls.size;
a.x=e.x*0.75;a.z=e.z*0.75;a.dir=Math.atan2(e.z-a.z,e.x-a.x);
for(let i=0;i<6;i++){S.act(g,'a','bow');run(0.9)} console.log('fire egg',e.hp,'walls destroyed',n-g.walls.size);
run(40); console.log('ride over',a.ride<=0);
S.act(g,'a','griffin'); a.mx=1;a.mz=0; run(1); console.log('flying',a.fly>0,S.snapshot(g,true).players[0].fly);
{ const g=S.newGame([{id:'a',name:'A'},{id:'b',name:'B'}],false,0.1); const run=s=>{for(let i=0;i<s*30;i++)S.step(g,1/30)}; run(1);
  const [a,b]=g.players; a.gold=b.gold=500; a.x=10;a.z=10; S.act(g,'a','trap'); console.log('trap',g.traps.size); a.x=20; b.x=10;b.z=10; run(0.2); console.log('sprung',g.traps.size===0, b.hp);
  S.act(g,'a','home'); run(2); console.log('home',Math.hypot(a.x-a.hx,a.z-a.hz)<1, a.cdH>0); }
{ const g=S.newGame([{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'},{id:'d',name:'D'}],true,1,180); let t=0; while(g.phase!=='over'&&t<600){S.step(g,1/30);t+=1/30} console.log('idle teams end after',Math.round(t),g.winner); assert(t<300); }
{ const g=S.newGame([{id:'a',name:'A'},{id:'b',name:'B'}],false,1); const [a,b]=g.players; const t0=Date.now(); const path=S.findPath(g,a,g.eggs[1],a.team); console.log('path',path.length,'ms',Date.now()-t0); assert(path.length>15); }
{ const g=S.newGame([{id:'a',name:'A'},{id:'b',name:'B'}],false,0); g.phase='fight'; const [a,b]=g.players; const e=g.eggs[1]; a.x=e.x-2; a.z=e.z; a.dir=0; b.x=0;b.z=0; S.act(g,'a','sword'); for(let i=0;i<20;i++) S.step(g,0.033); console.log('eggD',a.eggD); assert(a.eggD>0); assert(S.snapshot(g,true).players[0].eggD>0); }
