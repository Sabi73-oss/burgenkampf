import * as S from '../src/sim.js'; import {pack,unpack} from '../src/pack.js'; import assert from 'assert';
const g=S.newGame(Array.from({length:10},(_,i)=>({id:'player'+i,name:'Spieler'+i,bot:true})),false,1);
let t=0,n=0,info=new Map();
for(let i=0;i<4000;i++){S.step(g,0.05);if(i%2==0){const s=S.snapshot(g,i%40==0);const j=JSON.stringify(pack(s));const u=unpack(JSON.parse(j),info);
 assert.equal(u.players.length,10);assert.equal(u.players[3].name,s.players[3].name);assert.equal(u.players[3].swing,s.players[3].swing);
 if(!s.walls){t+=j.length;n++;} g.fx.length=0;g.msg.length=0}}
console.log('pack ok, avg bytes',Math.round(t/n));
