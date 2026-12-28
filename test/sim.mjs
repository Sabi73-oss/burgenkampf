import * as S from '../src/sim.js';
for (const [n,teams] of [[2,false],[4,false],[10,false],[4,true],[10,true]]) {
  const g=S.newGame(Array.from({length:n},(_,i)=>({id:'b'+i,name:'B'+i,bot:true})),teams,5);
  let t=0; while(g.phase!=='over' && t<900){S.step(g,0.033);t+=0.033;}
  console.log(n,teams,g.phase,Math.round(t)+'s',g.winner,'walls',g.walls.size,'kills',g.players.reduce((a,p)=>a+p.kills,0),'eggs',g.eggs.filter(e=>e.hp<=0).length);
}
