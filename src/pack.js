// Spielstand kompakt verpacken, damit auch 10 Handys flüssig bleiben.
// Feste Angaben (Name, Farbe, Team) und Mauern gehen nur gelegentlich mit.
const FLAGS = ['horse','boar','fly','out','swing','block','safe','roll','alarm','chan'];
const R = v => Math.round(v*100)/100;

export function pack(s) {
  return {
    h: [s.phase, R(s.t), s.winner, s.teams?1:0, s.wallV],
    w: s.walls,
    s: s.walls ? s.players.map(p=>[p.id,p.name,p.color,p.team,p.cls,p.max]) : undefined,
    p: s.players.map(p=>[p.id,p.x,p.z,p.dir,Math.ceil(p.hp),p.gold,FLAGS.reduce((b,f,i)=>b|(p[f]?1<<i:0),0),p.ride,p.dead,p.combo,p.cdR,p.kills,p.cdH,p.eggD,p.eggK,p.deaths]),
    e: s.eggs.map(e=>[e.owner,e.color,e.x,e.z,e.hp]),
    t: s.traps,
    a: s.arrows.map(a=>[a.x,a.z,a.dir,a.fire?1:0]),
    d: [s.dragon.x,s.dragon.z,s.dragon.hp,s.dragon.dir],
    f: s.fx?.map(f=>[f.type,f.x,f.z,f.v,f.id]),
    m: s.msg
  };
}
// info: Zwischenspeicher für die festen Angaben. Gibt null zurück, solange diese fehlen.
export function unpack(m, info) {
  for (const [id,name,color,team,cls,max] of m.s||[]) info.set(id,{id,name,color,team,cls,max});
  const players = [];
  for (const [id,x,z,dir,hp,gold,flags,ride,dead,combo,cdR,kills,cdH,eggD,eggK,deaths] of m.p) {
    if (!info.has(id)) return null;
    const p = {...info.get(id),x,z,dir,hp,gold,ride,dead,combo,cdR,kills,cdH,eggD,eggK,deaths};
    FLAGS.forEach((f,i)=>p[f]=!!(flags&(1<<i)));
    players.push(p);
  }
  const [phase,t,winner,teams,wallV] = m.h;
  return { phase, t, winner, teams:!!teams, wallV, walls:m.w, players,
    eggs: m.e.map(([owner,color,x,z,hp])=>({owner,color,x,z,hp})),
    traps: m.t,
    arrows: m.a.map(([x,z,dir,fire])=>({x,z,dir,fire:!!fire})),
    dragon: {x:m.d[0],z:m.d[1],hp:m.d[2],dir:m.d[3]},
    fx: m.f?.map(([type,x,z,v,id])=>({type,x,z,v,id})), msg: m.m };
}
