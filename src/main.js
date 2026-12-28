import qrcode from 'qrcode-generator';
import * as THREE from 'three';
import * as N from './net.js';
import { pack, unpack } from './pack.js';
import * as S from './sim.js';
import * as FX from './fx.js';
import * as M from './models.js';
import { buildWorld } from './world.js';

const $ = id => document.getElementById(id);
const q = new URLSearchParams(location.search);
let isHost=false, myId='host', room='', game=null, view=null, lobby=[], teams=false;
const myName = () => ($('name').value.trim() || 'Ritter').slice(0,12);
try { $('name').value = localStorage.getItem('bk-name')||''; } catch {}
const saveName = () => { try { localStorage.setItem('bk-name', myName()); } catch {} };
const status = t => $('status').textContent = t;
const esc = s => String(s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
if (q.get('raum')) { $('code').value = q.get('raum').toUpperCase(); $('create').hidden = true; }

// ---------- Netz ----------
let net=null, hostSeen=0, joinTimer=null, myCid;
try { myCid = sessionStorage.getItem('bk-id'); } catch {}
if (!myCid) { myCid = 'p'+Math.random().toString(36).slice(2,10); try { sessionStorage.setItem('bk-id',myCid); } catch {} }
const info = new Map(); // Mitspieler: Namen und Farben der Runde
const seen = new Map(); // Gastgeber: wann zuletzt etwas von wem kam

$('create').onclick = () => {
  saveName(); isHost = true;
  // Nach versehentlichem Neuladen denselben Code behalten, damit die anderen wieder reinfinden
  try { room = sessionStorage.getItem('bk-room') || ''; } catch {}
  if (!room) room = Array.from({length:4},()=>'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.random()*23|0]).join('');
  try { sessionStorage.setItem('bk-room', room); } catch {}
  status('Raum wird geöffnet …'); $('create').disabled = true;
  let shown = false;
  net = N.hostNet(room, onClient, up => {
    if (up && !shown) { shown=true; lobby=[{id:'host',name:myName(),cls:myCls()}]; showLobby(); }
    else if (shown) status(up ? '' : 'Verbindung unterbrochen, verbinde neu …');
  });
  setTimeout(() => { if (!shown) status('Server nicht erreichbar. Prüfe dein Internet.'); }, 10000);
  setInterval(() => { // Lebenszeichen und Abgänge
    const now = Date.now();
    for (const [id,t] of seen) if (now-t > 8000) drop(id);
    if (!game) for (const p of lobby) if (p.id!=='host') net.send(p.id, {t:'lobby', players:lobby, teams, you:p.id});
  }, 1500);
};
$('join').onclick = () => {
  saveName(); room = $('code').value.trim().toUpperCase();
  if (room.length!==4) return status('Bitte den 4-stelligen Code eingeben.');
  status('Verbinde …'); $('join').disabled = true;
  net?.end(); clearInterval(joinTimer); hostSeen = 0; myId = myCid;
  net = N.clientNet(room, myCid, onHost, () => {});
  const began = Date.now();
  joinTimer = setInterval(() => {
    const now = Date.now();
    if (!hostSeen) {
      net.send({t:'hello', name:myName(), cls:myCls()});
      if (now-began > 8000) { status('Noch keine Antwort. Stimmt der Code? Der Gastgeber muss das Spiel offen haben.'); $('join').disabled = false; }
    } else {
      net.send(view ? {t:'ping', name:myName()} : {t:'hello', name:myName(), cls:myCls()});
      if (now-hostSeen > 5000) { const t='Gastgeber antwortet nicht. Er muss das Spiel offen haben.'; status(t); if (view) $('feed').textContent=t; }
    }
  }, 1000);
};
function onClient(m) {
  const id = m.from;
  if (id==='host') return;
  const p = game?.players.find(p=>p.id===id);
  if (m.t==='hello' || m.t==='ping') {
    if (p) { // Wiedereinstieg in die laufende Runde
      if (p.bot) { p.bot=false; game.msg.push(p.name+' ist wieder da'); }
      if (!seen.has(id)) sentV = -1;
      if (!lobby.some(q=>q.id===id)) lobby.push({id, name:p.name});
    } else if (!lobby.some(q=>q.id===id)) {
      if (game || lobby.length>=S.MAXP) return net.send(id,{t:'full'});
      lobby.push({id, name:String(m.name).slice(0,12), cls:+m.cls}); showLobby();
    } else if (!game && m.cls!==undefined && lobby.find(q=>q.id===id).cls!==+m.cls) { lobby.find(q=>q.id===id).cls=+m.cls; showLobby(); }
    else if (!game) net.send(id, {t:'lobby', players:lobby, teams, you:id});
    seen.set(id, Date.now());
  } else if (p) {
    seen.set(id, Date.now()); p.bot = false;
    if (m.t==='in') { setMove(p, m.x, m.z, m.d); }
    else if (m.t==='act') { if (Number.isFinite(m.d)) p.dir = m.d; S.act(game,id,m.a); }
  }
}
const setMove = (p,x,z,d) => {
  p.mx = Math.max(-1,Math.min(1,+x||0)); p.mz = Math.max(-1,Math.min(1,+z||0));
  p.look = Number.isFinite(d) ? d : undefined;
};
function drop(id) {
  seen.delete(id); net.forget(id);
  lobby = lobby.filter(p=>p.id!==id);
  const p = game?.players.find(p=>p.id===id);
  if (p) { p.bot = true; p.look = undefined; } // Computer übernimmt, bis er zurück ist
  if (!game) showLobby();
}
function onHost(m) {
  hostSeen = Date.now(); status('');
  if (m.t==='full') status('Raum voll oder die Runde läuft schon. Warte auf die nächste.');
  else if (m.t==='lobby') { if (view) { view=null; $('over').hidden=true; } lobby=m.players; teams=m.teams; renderLobby(); }
  else if (m.t==='state') {
    demoObjs.forEach(o=>o.visible=false);
    const s = unpack(m.s, info);
    if (!s || (!view && !s.walls)) return; // erst mit Mauern einsteigen
    if (s.players.some(p=>p.id===myId)) applyState(s);
  }
}
const broadcast = m => net.all(m);
function showLobby() {
  for (const p of lobby) if (p.id!=='host') net.send(p.id, {t:'lobby', players:lobby, teams, you:p.id});
  renderLobby();
}
function renderLobby() {
  $('menu').hidden=false; $('start').hidden=true; $('lobby').hidden=false; $('hud').hidden=true; status('');
  $('roomcode').textContent = room;
  if ($('qr').dataset.room!==room) { const code=qrcode(0,'M'); code.addData(location.origin+location.pathname+'?raum='+room); code.make(); $('qr').innerHTML = code.createSvgTag({cellSize:4,margin:8,scalable:true}); $('qr').dataset.room=room; }
  $('players').innerHTML = lobby.map((p,i)=>`<li>${S.CLASSES[p.cls]?.icon||'🤖'} ${esc(p.name)}${teams?' · Team '+(i%2?'Blau':'Rot'):''}</li>`).join('');
  $('hostctl').hidden = !isHost; $('wait').hidden = isHost;
}
const EMOTES = ['👋','😂','😡','⚔️ Angriff!','🆘 Hilfe!'];
const myCls = () => +$('cls').value;
try { $('cls').value = localStorage.getItem('bk-cls') || '0'; } catch {}
$('cls').onchange = () => { try { localStorage.setItem('bk-cls', $('cls').value); } catch {} const me = lobby.find(p=>p.id==='host'); if (isHost && me) { me.cls=myCls(); showLobby(); } };
$('talk').onclick = () => { $('emotes').hidden = !$('emotes').hidden; };
EMOTES.forEach((t,i)=>{ const b=document.createElement('button'); b.textContent=t; b.onclick=()=>{ doAct('emote'+i); $('emotes').hidden=true; }; $('emotes').append(b); });
function bubble(f) {
  const o = objs.players.get(f.id); if (!o || !EMOTES[f.v]) return;
  if (o.userData.bubble) drop3d(o.userData.bubble);
  const b = o.userData.bubble = label(EMOTES[f.v]); b.position.y = 4.1; b.scale.multiplyScalar(1.5); o.add(b);
  setTimeout(()=>drop3d(b), 2500);
  say(`${view?.players.find(p=>p.id===f.id)?.name||''}: ${EMOTES[f.v]}`, 2000);
}
$('howbtn').onclick = () => { $('how').hidden = !$('how').hidden; };
$('qrbtn').onclick = () => { $('qr').hidden = !$('qr').hidden; };
$('share').onclick = async () => {
  const url = location.origin+location.pathname+'?raum='+room;
  try { if (navigator.share) await navigator.share({title:'Burgenkampf', url}); else { await navigator.clipboard.writeText(url); status('Link kopiert'); } } catch {}
};
$('mode').onclick = () => { teams=!teams; $('mode').textContent = 'Modus: '+(teams?'Zwei Teams':'Jeder gegen jeden'); showLobby(); };
$('go').onclick = async () => {
  demoObjs.forEach(o=>o.visible=false);
  const list = [...lobby];
  const bots = Math.min(+$('bots').value, S.MAXP-list.length);
  for (let i=0;i<bots;i++) list.push({id:'bot'+i, name:['Kunibert','Brunhilde','Ottokar','Gisela','Roderich','Mathilde','Eckhart','Walburga','Siegbert'][i]+' 🤖', bot:true, cls:Math.floor(Math.random()*3)});
  if (list.length<2) return status('Mindestens 2 Spieler oder ein Bot.');
  game = S.newGame(list, teams, +(q.get('bau')||S.BUILD_TIME), +$('len').value);
  game.level = +$('level').value;
  $('emotes').hidden=true;
  sentV = -1; tick = 0; myId='host';
  try { await navigator.wakeLock?.request('screen'); } catch {}
};
$('again').onclick = () => { demoObjs.forEach(o=>o.visible=true); clearScene(); dragonObj.visible=false; game=null; view=null; lobby = lobby.filter(p=>p.id==='host'||seen.has(p.id)); $('over').hidden=true; showLobby(); };

// Gastgeber-Takt
let last = performance.now(), sendAcc = 0, sentV = -1, tick = 0;
function hostTick() {
  const now = performance.now(), dt = Math.min(0.25,(now-last)/1000); last = now;
  if (!isHost || !game) return;
  for (let rest=dt; rest>0.001; rest-=0.033) S.step(game, Math.min(0.033,rest));
  sendAcc += dt;
  if (sendAcc < 0.095) return;
  sendAcc = 0;
  const s = S.snapshot(game, game.wallV!==sentV || ++tick%20===0); sentV = game.wallV;
  game.msg.length = 0; game.fx.length = 0;
  broadcast({t:'state', s:pack(s)});
  applyState(s);
}
// Takt aus einem Worker: läuft auch weiter, wenn der Gastgeber kurz die App wechselt
try {
  const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'],{type:'text/javascript'})));
  w.onmessage = hostTick;
} catch { setInterval(hostTick, 33); }

// ---------- 3D ----------
const renderer = new THREE.WebGLRenderer({canvas:$('c'), antialias:true, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(1.75,devicePixelRatio));
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(60,1,0.3,600);
const world = buildWorld(scene);

// Weiche Schatten unter Figuren
const shadowGeo = new THREE.CircleGeometry(1,20), shadowMat = new THREE.MeshBasicMaterial({color:0x000000, transparent:true, opacity:0.28, depthWrite:false});
function shadow(parent, r) { const m=new THREE.Mesh(shadowGeo,shadowMat); m.rotation.x=-Math.PI/2; m.position.y=0.06; m.scale.setScalar(r); parent.add(m); return m; }
function label(text) {
  const c=document.createElement('canvas'); c.width=256; c.height=64;
  const x=c.getContext('2d'); x.font='bold 38px system-ui'; x.textAlign='center'; x.lineWidth=7;
  x.strokeText(text,128,44); x.fillStyle='#fff'; x.fillText(text,128,44);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace;
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t})); s.scale.set(3.2,0.8,1); return s;
}
function bar(parent,y,w,through) {
  const b = new THREE.Sprite(new THREE.SpriteMaterial({color:0x33ff55,depthTest:!through}));
  b.position.y=y; b.scale.set(w,0.18,1); b.userData.w=w; b.renderOrder=5; parent.add(b); return b;
}
const setBar = (b,f) => { b.scale.x=Math.max(0.01,b.userData.w*f); b.material.color.setHSL(f*0.33,1,0.5); };

function fighter(p) {
  const g = new THREE.Group(), turn = new THREE.Group(); g.add(turn);
  const k = M.knight(p.color, p.cls); turn.add(k);
  const horse = M.horse(p.color), boar = M.boar(p.color), grif = M.griffin(), drag = M.dragon();
  drag.scale.setScalar(0.75); turn.add(horse,boar,grif,drag);
  const l = label(p.name); l.position.y=3.15; g.add(l);
  const sh = shadow(g,0.75);
  g.userData = {turn,k,horse,boar,grif,drag,label:l,sh,hp:bar(g,2.75,1.6),yaw:-p.dir,ph:0};
  scene.add(g); return g;
}
function egg(e) {
  const g = M.eggModel(e.color);
  g.userData.hp = bar(g,4.2,3,true);
  g.position.set(e.x,0,e.z); scene.add(g); return g;
}
const gates = [];
function addGate(e) {
  const inward = Math.atan2(-e.z,-e.x), m = M.gateModel(e.color, 5.6);
  m.position.set(e.x+Math.cos(inward)*6.4, 0, e.z+Math.sin(inward)*6.4); m.rotation.y = -inward; scene.add(m); gates.push(m);
}
const objs = {players:new Map(), eggs:new Map(), walls:new Map(), traps:new Map(), arrows:[]};
let dragonObj, dragonBar;
function clearScene() {
  for (const m of [objs.players,objs.eggs,objs.walls,objs.traps]) { for (const o of m.values()) drop3d(o); m.clear(); }
  objs.arrows.forEach(drop3d); objs.arrows=[];
  gates.forEach(drop3d); gates.length=0;
  if (dragonObj) scene.remove(dragonObj);
  dragonObj = M.dragon(0xc62828); shadow(dragonObj,2.5); dragonBar = bar(dragonObj,5.2,4,true); dragonObj.visible=false; scene.add(dragonObj);
}
function setWalls(list) {
  const seen = new Set();
  for (const [k,color,hp,kind,shoots] of list) {
    seen.add(k);
    let g = objs.walls.get(k);
    const sig = kind+shoots+color;
    if (g && g.userData.sig!==sig) { drop3d(g); g=null; }
    if (!g) {
      const [cx,cz] = k.split(',').map(Number);
      g = new THREE.Mesh(kind==='t' ? M.towerGeo(color,shoots) : M.wallGeo(color,Math.abs(cx*3+cz)%3), M.MAT);
      g.position.set(cx*S.CELL,0,cz*S.CELL); g.userData = {color, sig, tall: kind==='t'?6:2.8};
      scene.add(g); objs.walls.set(k,g);
    }
    // beschädigte Mauern sacken ein
    g.scale.y = 0.55+0.45*Math.min(1,hp/(kind==='t'?S.TOWER_HP:S.WALL_HP));
  }
  for (const [k,g] of objs.walls) if (!seen.has(k)) { drop3d(g); objs.walls.delete(k); }
}
function arrowModel() {
  const g = new THREE.Group();
  g.userData.arrow = M.solid([M.part(M.cyl(0.04,0.04,1.3,5),0x6d4c41,[0,0,0],[0,0,Math.PI/2]), M.part(M.cone(0.11,0.3,6),0xcfd8dc,[0.75,0,0],[0,0,-Math.PI/2]), M.part(M.box(0.3,0.22,0.03),0xffffff,[-0.6,0,0]), M.part(M.box(0.3,0.03,0.22),0xffffff,[-0.6,0,0])]);
  g.userData.fire = M.solid([M.part(M.ball(0.5,10,8),0xff6d00), M.part(M.ball(0.35,8,6),0xffd600,[0.2,0.1,0]), M.part(M.cone(0.4,1.3,8),0xff3d00,[-0.7,0,0],[0,0,Math.PI/2])], new THREE.MeshBasicMaterial({vertexColors:true}));
  g.add(g.userData.arrow, g.userData.fire); scene.add(g); return g;
}
let feedTimer, cheered=false, specI=0;
$('next').onclick = () => specI++;
// Grafikspeicher freigeben (gemeinsam genutzte Teile lädt three.js bei Bedarf neu)
function drop3d(o) {
  scene.remove(o); o.parent?.remove(o);
  o.traverse(c => { if (!c.isSprite) c.geometry?.dispose(); for (const m of [c.material].flat()) if (m) { m.map?.dispose(); m.dispose(); } });
}
function say(text, ms=3000) { $('feed').textContent = text; $('feed').classList.toggle('big', /zerstört|Drache|Verlängerung|Angriff!$|ausgeschieden/.test(text)); clearTimeout(feedTimer); feedTimer=setTimeout(()=>$('feed').textContent='',ms); }
function applyState(s) {
  if (!view) { clearScene(); $('menu').hidden=true; $('hud').hidden=false; $('over').hidden=true; $('shop').hidden=true; $('emotes').hidden=true; blocking=false; s.players.forEach(p=>objs.players.set(p.id,fighter(p))); s.eggs.forEach(e=>{ objs.eggs.set(e.owner,egg(e)); addGate(e); }); wasAway=true; }
  const first = !view; view = s;
  if (s.walls) setWalls(s.walls);
  // Fallen sieht nur das eigene Team
  const myTeam = s.players.find(p=>p.id===myId)?.team, live = new Set();
  for (const [x,z,team] of s.traps||[]) {
    if (team!==myTeam) continue;
    const k=x+','+z; live.add(k);
    if (!objs.traps.has(k)) { const t=new THREE.Mesh(M.trapGeo(s.players.find(p=>p.team===team).color), M.MAT); t.position.set(x,0,z); scene.add(t); objs.traps.set(k,t); }
  }
  for (const [k,t] of objs.traps) if (!live.has(k)) { drop3d(t); objs.traps.delete(k); }
  for (const p of s.players) {
    const o = objs.players.get(p.id), u=o.userData;
    if (u.target && p.swing && !u.target.swing) { u.newSwing = true; FX.slash(o.position.x, o.position.z, p.dir, p.combo===2, p.color); }
    if (u.target && p.hp<u.target.hp) u.hurtT = 0.18;
    u.target = p;
    if (first || Math.hypot(o.position.x-p.x,o.position.z-p.z)>8) o.position.set(p.x,0,p.z);
  }
  for (const e of s.eggs) { const u=objs.eggs.get(e.owner).userData; u.shell.visible = e.hp>0; u.ring.visible=e.hp>0; setBar(u.hp,e.hp/S.EGG_HP); }
  while (objs.arrows.length<s.arrows.length) objs.arrows.push(arrowModel());
  objs.arrows.forEach((g,i)=>{ const a=s.arrows[i]; g.visible=!!a; if (!a) return; g.userData.arrow.visible=!a.fire; g.userData.fire.visible=!!a.fire; g.position.set(a.x,1.5,a.z); g.rotation.y=-a.dir; });
  dragonObj.visible = s.dragon.hp>0; dragonObj.rotation.y = -s.dragon.dir; setBar(dragonBar, s.dragon.hp/S.DRAGON_HP);
  for (const f of s.fx||[]) { if (f.type==='emote') bubble(f); else FX.play(f, myId); }
  if (s.msg?.length) say(s.msg.join(' · '));
  const me = s.players.find(p=>p.id===myId);
  if (!me) return;
  const myEgg = s.eggs.find(e=>e.owner===myId);
  const clock = s.phase==='build' ? `Bauphase ${Math.ceil(s.t)} s` : `${Math.floor(s.t/60)}:${String(Math.floor(s.t%60)).padStart(2,'0')}`;
  $('info').textContent = `❤ ${Math.ceil(me.hp)}   🥚 ${myEgg.hp}   🪙 ${me.gold}   ${clock}`;
  $('alarm').hidden = !(me.alarm && myEgg.hp>0 && !me.out);
  const away = me.out || me.dead>0;
  $('home').innerHTML = me.cdH>0 ? '🏠<br>'+Math.ceil(me.cdH)+' s' : me.chan ? '🏠<br>…' : '🏠<br>Heim';
  if (s.phase==='build') $('feed').textContent = 'Sichere dein Ei: Mauern, Türme, Fallen!';
  $('dead').textContent = me.out ? 'Ausgeschieden. Du schaust zu.' : me.dead>0 ? `Zurück in ${Math.ceil(me.dead)} …` : '';
  $('dead').hidden = s.phase==='over';
  $('btns').hidden = me.out || s.phase==='over';
  $('next').hidden = !me.out || s.phase==='over';
  $('dead').classList.toggle('watch', me.out);
  $('cross').hidden = !tps || me.out || s.phase==='over';
  if (away) $('shop').hidden = true;
  const set = (id,off) => $(id).classList.toggle('off', !!off);
  const K = S.CLASSES[me.cls]||S.CLASSES[1];
  set('wall', me.gold<K.wall); set('tower', me.gold<K.tower);
  if ($('wall').dataset.c!=K.wall) { $('wall').dataset.c=K.wall; $('wall').innerHTML='🧱<br>Mauer '+K.wall; $('tower').innerHTML='🗼<br>Turm '+K.tower; }
  set('heal', me.gold<S.COST_HEAL || myEgg.hp<=0 || myEgg.hp>=S.EGG_HP || Math.hypot(me.x-myEgg.x,me.z-myEgg.z)>6);
  set('horse', me.horse || me.ride>0 || me.gold<S.COST_HORSE); set('boar', me.boar || me.ride>0 || me.gold<S.COST_BOAR);
  set('griffin', me.fly || me.ride>0 || me.gold<S.COST_GRIFFIN);
  set('trap', me.gold<S.COST_TRAP || me.fly || me.ride>0); set('home', me.cdH>0 || me.chan || Math.hypot(me.x-myEgg.x,me.z-myEgg.z)<7);
  set('roll', me.cdR>0 || me.fly || me.ride>0);
  $('bow').innerHTML = me.ride>0 ? '🔥<br>Feuer '+Math.ceil(me.ride)+' s' : '🏹<br>Bogen';
  if (s.phase!=='over') cheered=false;
  else if (!cheered) { cheered=true; FX.confetti(objs.players.get(myId)?.position); }
  if (s.phase==='over') {
    $('over').hidden=false; $('winner').textContent = s.winner==='Unentschieden' ? s.winner : `${s.winner} gewinnt!`; $('again').hidden=!isHost; $('overwait').hidden=isHost;
    const pts = p => Math.max(0, p.kills*10 + Math.round(p.eggD/10) + p.eggK*30 - p.deaths*2);
    const list = [...s.players].sort((a,b)=>pts(b)-pts(a));
    const best = (f, icon, text) => { const p=[...list].sort((a,b)=>f(b)-f(a))[0]; return f(p)>0 ? `<li class="award">${icon} ${text}: ${esc(p.name)}</li>` : ''; };
    $('score').innerHTML = best(p=>p.kills,'⚔️','Bester Kämpfer') + best(p=>p.eggD,'🥚','Eierknacker')
      + list.map((p,i)=>`<li>${i+1}. ${esc(p.name)} · <b>${pts(p)}</b> Punkte<small>${p.kills} besiegt · ${p.deaths}× gefallen · ${p.eggD} Ei-Schaden</small></li>`).join('');
  }
}

// ---------- Kamera: hinter der Figur (Third Person) oder von oben ----------
let tps = true, yaw = 0, pitch = 0, wasAway = true, camDist = 7.5, camH = 4.2;
try { tps = localStorage.getItem('bk-cam')!=='top'; } catch {}
function applyView() { $('eye').textContent = tps ? '🗺️' : '🎥'; $('look').hidden = !tps; $('cross').hidden = !tps; }
$('eye').onclick = () => { tps=!tps; try { localStorage.setItem('bk-cam',tps?'tps':'top'); } catch {} applyView(); resize(); };
function resize() {
  renderer.setSize(innerWidth,innerHeight,false);
  cam.aspect=innerWidth/innerHeight; cam.fov = tps ? (cam.aspect<1 ? 72 : 58) : (cam.aspect<1 ? 62 : 48); cam.updateProjectionMatrix();
}
addEventListener('resize',resize);
FX.init(scene, $('snd'));

const ghost = new THREE.Mesh(new THREE.BoxGeometry(1.95,2.3,1.95), new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.2,depthWrite:false}));
ghost.visible=false; scene.add(ghost);
const wallTall = (x,z) => objs.walls.get(Math.round(x/S.CELL)+','+Math.round(z/S.CELL));
const focus = new THREE.Vector3(), origin = new THREE.Vector3();
const turnTo = (a,b,k) => a + Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
let prev = performance.now();
let ratio = Math.min(1.75,devicePixelRatio), slow = 0, frames = 0, since = performance.now();
function adapt(now) {
  frames++; if (now-since<2000) return;
  const fps = frames*1000/(now-since); frames=0; since=now;
  slow = fps<33 && !document.hidden ? slow+1 : 0;
  if (slow>=2 && ratio>1) { ratio=Math.max(1,ratio-0.25); renderer.setPixelRatio(ratio); resize(); slow=0; }
}
renderer.setAnimationLoop(now => {
  const dt = Math.min(0.1,(now-prev)/1000); prev=now;
  const k = 1-Math.exp(-dt*18);
  world.update(dt); adapt(now);
  const [myX,myZ] = moveVec();
  for (const [id,o] of objs.players) {
    const u=o.userData, p=u.target; if (!p) continue;
    const ox=o.position.x, oz=o.position.z;
    o.position.x += (p.x-ox)*k; o.position.z += (p.z-oz)*k;
    o.visible = !p.out && p.dead<=0;
    if (!o.visible) continue;
    const speed = Math.hypot(o.position.x-ox,o.position.z-oz)/Math.max(dt,0.001);
    u.speed = (u.speed||0) + (speed-(u.speed||0))*Math.min(1,dt*10);
    u.yaw = turnTo(u.yaw, id===myId && tps ? -yaw : -p.dir, Math.min(1,dt*18));
    u.turn.rotation.y = u.yaw;
    const air = p.ride>0 || p.fly, lift = p.ride>0 ? 3.4 : p.fly ? 2.8 : 0;
    u.horse.visible = p.horse && !air; u.boar.visible = p.boar && !air;
    u.grif.visible = !!p.fly && !(p.ride>0); u.drag.visible = p.ride>0;
    u.grif.position.y = u.drag.position.y = lift + Math.sin(now/170)*0.25;
    const sit = air || p.horse || p.boar;
    u.k.position.y = p.ride>0 ? lift+1.5 : p.fly ? lift+0.55 : p.horse ? 0.95 : p.boar ? 0.95 : 0;
    u.ph += dt*u.speed;
    M.trot(u.horse,u.ph,u.speed>1); M.trot(u.boar,u.ph,u.speed>1); M.flap(u.grif,now); M.flap(u.drag,now*0.6);
    u.hurtT = Math.max(0,(u.hurtT||0)-dt);
    u.turn.scale.setScalar(1+u.hurtT*1.3);
    M.animate(u.k, {speed:u.speed, swing:u.newSwing, heavy:p.combo===2, block:p.block, sit, roll:p.roll}, dt);
    u.newSwing = false;
    // Schutz nach dem Wiederkommen: blinken
    if (p.safe) u.turn.visible = Math.floor(now/110)%2===0; else u.turn.visible = true;
    u.sh.scale.setScalar(air||p.horse||p.boar ? 1.5 : 0.75);
    u.label.position.y = 3.15+u.k.position.y; u.hp.position.y = 2.75+u.k.position.y;
    u.label.visible = u.hp.visible = id!==myId;
    setBar(u.hp,p.hp/(p.max||100));
  }
  for (const g of objs.eggs.values()) { g.userData.shell.rotation.y += dt*0.5; g.userData.ring.scale.setScalar(1+Math.sin(now/400)*0.04); }
  if (dragonObj?.visible) { M.flap(dragonObj,now*0.45); dragonObj.position.y = Math.sin(now/600)*0.3+0.2; }

  const me = objs.players.get(myId), mp = view?.players.find(p=>p.id===myId);
  ghost.visible = false;
  if (me && mp) {
    const away = mp.out || mp.dead>0;
    if (wasAway && !away) { yaw = Math.atan2(-mp.z,-mp.x); pitch=0; focus.copy(me.position); }
    wasAway = away;
    if (keys.has('arrowleft')) yaw -= dt*2.6;
    if (keys.has('arrowright')) yaw += dt*2.6;
    const alive = mp.out ? view.players.filter(p=>!p.out && p.dead<=0) : [];
    const spec = alive.length ? alive[specI%alive.length] : null;
    const who = spec || mp, body = spec ? objs.players.get(spec.id) : me;
    if (spec) $('dead').textContent = `Du schaust ${spec.name} zu`;
    if (tps && body && (!away || spec) && view.phase!=='over') {
      const mounted = who.ride>0 ? 3.4 : who.fly ? 2.8 : who.horse||who.boar ? 0.9 : 0;
      // ein Stück vorausrechnen, damit sich Laufen direkt anfühlt
      const ahead = spec ? 0 : 0.5;
      focus.x += (body.position.x+myX*ahead-focus.x)*Math.min(1,dt*(spec?5:14));
      focus.z += (body.position.z+myZ*ahead-focus.z)*Math.min(1,dt*(spec?5:14));
      const fx=Math.cos(yaw), fz=Math.sin(yaw), far = 7.2+mounted*1.2, high = 4.3+mounted*1.3+pitch*-6;
      // Mauer im Weg? Dann geht die Kamera höher statt hindurch
      let need = high;
      for (let d=1; d<=far; d+=0.6) {
        const w = wallTall(focus.x-fx*d, focus.z-fz*d);
        if (w) { const top = w.userData.tall*w.scale.y+0.7, head = 2+mounted; need = Math.max(need, head+(top-head)*far/d); }
      }
      need = Math.min(need, 10+mounted);
      camH += (need-camH)*Math.min(1,dt*(need>camH?9:3));
      cam.position.set(focus.x-fx*far, camH, focus.z-fz*far);
      cam.lookAt(focus.x+fx*5, 1.7+mounted*0.8+pitch*5, focus.z+fz*5);
      if (!spec && view.phase==='build' && mp.gold>=(S.CLASSES[mp.cls]||S.CLASSES[1]).wall && !mounted) {
        const cx = Math.round((mp.x+fx*2.4)/S.CELL), cz = Math.round((mp.z+fz*2.4)/S.CELL);
        if (!objs.walls.has(cx+','+cz)) { ghost.visible=true; ghost.position.set(cx*S.CELL,1.15,cz*S.CELL); }
      }
    } else {
      const spectate = mp.out || view.phase==='over', z = cam.aspect<1 ? 1.35 : 1;
      focus.lerp(spectate ? origin : me.position, k);
      cam.position.set(focus.x, (spectate?70:24)*z, focus.z+(spectate?45:17)*z);
      cam.lookAt(focus.x,0,focus.z);
    }
  } else {
    const a = now/11000; cam.position.set(Math.cos(a)*48,26,Math.sin(a)*48); cam.lookAt(0,0,0);
  }
  // Ei durchsichtig machen, wenn es die Sicht verdeckt; Balken nur aus der Ferne
  for (const g of objs.eggs.values()) {
    const ax=cam.position.x, az=cam.position.z, bx=focus.x-ax, bz=focus.z-az, l2=bx*bx+bz*bz||1;
    const t=Math.max(0,Math.min(1,((g.position.x-ax)*bx+(g.position.z-az)*bz)/l2));
    g.userData.shell.material.opacity = tps && view && t<0.95 && Math.hypot(ax+bx*t-g.position.x, az+bz*t-g.position.z)<2.7 ? 0.22 : 1;
    g.userData.hp.visible = g.userData.shell.visible && Math.hypot(cam.position.x-g.position.x,cam.position.z-g.position.z)>17;
  }
  if (view) FX.minimap($('map'), view, myId, tps ? yaw : null);
  $('low').style.opacity = mp && mp.dead<=0 && !mp.out && mp.hp<35 ? 0.55+Math.sin(now/150)*0.3 : 0;
  FX.update(dt,cam);
  if (!q.get('norender')) renderer.render(scene,cam);
});

if (q.get('stats')) window.__stats = () => ({calls:renderer.info.render.calls, tris:renderer.info.render.triangles, geo:renderer.info.memory.geometries, tex:renderer.info.memory.textures});

// Vorschau-Burg hinter dem Menü
function demo() {
  const g = S.newGame([0,1,2,3].map(i=>({id:'d'+i,name:''})), false);
  for (const [k,w] of g.walls) { const [cx,cz]=k.split(',').map(Number); const m=new THREE.Mesh(w.kind==='t'?M.towerGeo(w.color,0):M.wallGeo(w.color,Math.abs(cx*3+cz)%3),M.MAT); m.position.set(cx*S.CELL,0,cz*S.CELL); scene.add(m); demoObjs.push(m); }
  for (const e of g.eggs) { const m=M.eggModel(e.color); m.position.set(e.x,0,e.z); scene.add(m); demoObjs.push(m); }
}
const demoObjs = [];
demo();

// ---------- Steuerung ----------
let mx=0, mz=0, stickId=null, ox=0, oy=0;
const keys = new Set();
const pad = $('pad'), knob=$('knob'), base=$('base');
pad.addEventListener('pointerdown', e => { if (stickId!==null) return; stickId=e.pointerId; ox=e.clientX; oy=e.clientY; pad.setPointerCapture(e.pointerId); base.style.display='block'; base.style.left=ox+'px'; base.style.top=oy+'px'; knob.style.transform=''; });
pad.addEventListener('pointermove', e => {
  if (e.pointerId!==stickId) return;
  let x=(e.clientX-ox)/50, y=(e.clientY-oy)/50; const l=Math.hypot(x,y); if (l>1) { x/=l; y/=l; }
  mx=x; mz=y; knob.style.transform=`translate(${x*40}px,${y*40}px)`;
});
// Beim App-Wechsel alles loslassen, sonst läuft die Figur weiter
const releaseAll = () => { keys.clear(); lookPtr.clear(); for (const t of held.values()) clearInterval(t); held.clear(); stickId=null; mx=mz=0; base.style.display='none'; if (blocking) { blocking=false; shieldBtn.classList.remove('on'); doAct('unblock'); } };
addEventListener('blur', releaseAll);
addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
const stickEnd = e => { if (e.pointerId!==stickId) return; stickId=null; mx=mz=0; base.style.display='none'; };
pad.addEventListener('pointerup',stickEnd); pad.addEventListener('pointercancel',stickEnd);
function doAct(a) {
  const d = tps ? +yaw.toFixed(3) : undefined;
  if (isHost) { const p=game?.players.find(p=>p.id==='host'); if (p) { if (tps) p.dir=yaw; S.act(game,'host',a); } }
  else net?.send({t:'act',a,d});
  if (navigator.vibrate && (a==='sword'||a==='roll')) navigator.vibrate(8);
}
function moveVec() {
  let x=mx, z=mz;
  const k = (...n) => n.some(n=>keys.has(n)) ? 1 : 0;
  const kx = k('d',...(tps?[]:['arrowright']))-k('a',...(tps?[]:['arrowleft'])), kz = k('s','arrowdown')-k('w','arrowup');
  if (kx||kz) { x=kx; z=kz; }
  if (!tps) return [x,z];
  const c=Math.cos(yaw), n=Math.sin(yaw); // x = seitwärts, -z = vorwärts
  return [c*-z - n*x, n*-z + c*x];
}
// Umsehen: rechte Bildschirmhälfte wischen (auch auf den Angriffsknöpfen)
const lookPtr = new Map();
function lookable(el) {
  el.addEventListener('pointerdown', e => { lookPtr.set(e.pointerId,[e.clientX,e.clientY]); try { el.setPointerCapture(e.pointerId); } catch {} });
  el.addEventListener('pointermove', e => {
    const l = lookPtr.get(e.pointerId); if (!l || !tps) return;
    yaw += (e.clientX-l[0])*0.0085; pitch = Math.max(-0.45,Math.min(0.45,pitch-(e.clientY-l[1])*0.0035));
    l[0]=e.clientX; l[1]=e.clientY;
  });
  for (const ev of ['pointerup','pointercancel','lostpointercapture']) el.addEventListener(ev, e => lookPtr.delete(e.pointerId));
}
['look','sword','bow'].forEach(id => lookable($(id)));
const held = new Map();
for (const id of ['sword','bow','roll','wall','tower','heal','trap','home','horse','boar','griffin']) {
  const b=$(id);
  const stop = () => { clearInterval(held.get(id)); held.delete(id); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); stop(); doAct(id); if (id!=='wall'&&id!=='sword'&&id!=='bow'&&id!=='roll') $('shop').hidden=true; if (id==='sword'||id==='bow') held.set(id,setInterval(()=>doAct(id),150)); });
  for (const ev of ['pointerup','pointercancel','lostpointercapture']) b.addEventListener(ev,stop);
}
addEventListener('keydown', e => { if (e.target.tagName==='INPUT') return; keys.add(e.key.toLowerCase()); const a={j:'sword',' ':'roll',k:'bow',l:'wall',h:'horse',g:'griffin',r:'boar',t:'tower',e:'heal',f:'trap',c:'home'}[e.key.toLowerCase()]; if (a) doAct(a); });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('contextmenu', e => e.preventDefault());
setInterval(() => {
  const [x,z] = moveVec(), d = tps ? +yaw.toFixed(3) : undefined;
  if (isHost) { const p=game?.players.find(p=>p.id==='host'); if (p) setMove(p,x,z,d); }
  else if (view) net?.send({t:'in',x:+x.toFixed(2),z:+z.toFixed(2),d});
}, 80);
// Schild halten
let blocking = false;
const shieldBtn = $('block');
shieldBtn.addEventListener('pointerdown', e => { e.preventDefault(); blocking=true; shieldBtn.classList.add('on'); doAct('block'); });
for (const ev of ['pointerup','pointercancel','lostpointercapture']) shieldBtn.addEventListener(ev, () => { if (blocking) { blocking=false; shieldBtn.classList.remove('on'); doAct('unblock'); } });
lookable(shieldBtn);
addEventListener('keydown', e => { if (e.key.toLowerCase()==='q' && !e.repeat && e.target.tagName!=='INPUT') doAct('block'); });
addEventListener('keyup', e => { if (e.key.toLowerCase()==='q') doAct('unblock'); });
$('buy').onclick = () => { $('shop').hidden = !$('shop').hidden; };
applyView(); resize();
