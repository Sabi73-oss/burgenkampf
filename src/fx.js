// Effekte, Klänge, Minikarte und Fabelwesen
import * as THREE from 'three';
let scene, muted=false, ac, shake=0;
const parts=[], nums=[];
const geo = new THREE.BoxGeometry(0.25,0.25,0.25);
const mats = new Map();
const mat = c => mats.get(c) || (mats.set(c,new THREE.MeshBasicMaterial({color:c})), mats.get(c));

export function init(s, btn) {
  scene=s;
  try { muted = localStorage.getItem('bk-mute')==='1'; } catch {}
  const show = () => btn.textContent = muted?'🔇':'🔊'; show();
  btn.onclick = () => { muted=!muted; show(); try { localStorage.setItem('bk-mute',muted?'1':'0'); } catch {} };
  // Ton darf erst nach einer Berührung starten
  addEventListener('pointerdown', () => { try { ac ||= new AudioContext(); ac.resume(); } catch {} });
}
function tone(f,to,dur,type='square',vol=0.12) {
  if (muted || !ac || ac.state!=='running') return;
  const o=ac.createOscillator(), g=ac.createGain(), t=ac.currentTime;
  o.type=type; o.frequency.setValueAtTime(f*(0.92+Math.random()*0.16),t); o.frequency.exponentialRampToValueAtTime(to,t+dur);
  g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.001,t+dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t+dur);
}
function burst(x,y,z,color,n,speed=6) {
  for (let i=0;i<n && parts.length<250;i++) {
    const m=new THREE.Mesh(geo,mat(color)); m.position.set(x,y,z); scene.add(m);
    parts.push({m,vx:(Math.random()-0.5)*speed,vy:Math.random()*speed,vz:(Math.random()-0.5)*speed,life:0.5+Math.random()*0.3});
  }
}
function number(x,z,v,color) {
  if (nums.length>30) return;
  const c=document.createElement('canvas'); c.width=96; c.height=48;
  const g=c.getContext('2d'); g.font='bold 36px system-ui'; g.textAlign='center'; g.lineWidth=6; g.strokeText(v,48,36); g.fillStyle=color; g.fillText(v,48,36);
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false,transparent:true}));
  s.scale.set(1.7,0.85,1); s.position.set(x+Math.random()-0.5,3,z); scene.add(s); nums.push({s,life:0.7});
}
// Kleine mittelalterliche Melodie, leise im Hintergrund
const TUNE=[293,0,349,392,440,0,392,349,330,0,349,294,262,0,294,0,349,392,440,0,523,440,392,0,349,330,294,0,294,0,0,0];
let beat=0;
setInterval(() => {
  if (muted || !ac || ac.state!=='running' || document.hidden) return;
  const note=TUNE[beat%TUNE.length], at=ac.currentTime;
  const v=(f,vol,type,len)=>{ const o=ac.createOscillator(), g=ac.createGain(); o.type=type; o.frequency.value=f; g.gain.setValueAtTime(vol,at); g.gain.exponentialRampToValueAtTime(0.001,at+len); o.connect(g).connect(ac.destination); o.start(at); o.stop(at+len); };
  if (note) v(note,0.035,'triangle',0.5);
  if (beat%8===0) v(beat%16<8?147:131,0.04,'sine',1.6);
  beat++;
}, 260);
export function play(f, me) {
  const mine = f.id===me;
  if (mine && (f.type==='hit'||f.type==='die')) { const h=document.getElementById('hurt'); h.style.transition='none'; h.style.opacity=1; void h.offsetWidth; h.style.transition='opacity .5s'; h.style.opacity=0; }
  if (f.type==='swing') { if (mine) tone(500,120,0.09,'triangle'); }
  else if (f.type==='bow') { if (mine) tone(900,300,0.1,'sine'); }
  else if (f.type==='fire') { burst(f.x,2,f.z,0xff6600,6); tone(160,60,0.3,'sawtooth',0.08); }
  else if (f.type==='hit') { burst(f.x,1.5,f.z,0xff3333,5); number(f.x,f.z,f.v,mine?'#ff6666':'#fff'); if (mine) { shake=Math.max(shake,0.5); tone(180,60,0.15); navigator.vibrate?.(40); } }
  else if (f.type==='die') { burst(f.x,1,f.z,0xeeeeee,18); if (mine) { shake=0.8; tone(400,50,0.6,'sawtooth'); navigator.vibrate?.(200); } }
  else if (f.type==='stone') { burst(f.x,1.5,f.z,0x9e9e9e,5); }
  else if (f.type==='egg') { burst(f.x,2,f.z,0xffffff,5); number(f.x,f.z,f.v,'#ffe082'); if (mine) { shake=Math.max(shake,0.35); tone(660,440,0.2,'square',0.15); } }
  else if (f.type==='blast') { burst(f.x,1,f.z,0xff8800,20,10); burst(f.x,1,f.z,0x444444,8,6); tone(120,40,0.35,'sawtooth'); }
  else if (f.type==='boom') { burst(f.x,2,f.z,0xffd700,50,13); shake=Math.max(shake,0.7); tone(200,30,0.8,'sawtooth',0.2); }
  else if (f.type==='roar') { tone(90,45,1.2,'sawtooth',0.25); }
  else if (f.type==='block') { burst(f.x,1.8,f.z,0xffee58,6); tone(1200,700,0.08,'square',0.08); }
  else if (f.type==='build') { burst(f.x,1,f.z,0xbcb4a8,8); tone(140,90,0.15,'square',0.08); }
  else if (f.type==='heal') { burst(f.x,2,f.z,0x69f0ae,16); tone(440,880,0.3,'sine',0.12); }
  else if (f.type==='roll') { burst(f.x,0.3,f.z,0xd7ccc8,6,3); if (mine) tone(300,120,0.2,'triangle'); }
  else if (f.type==='spikes') { burst(f.x,0.5,f.z,0xcfd8dc,14,8); tone(700,100,0.25,'sawtooth',0.15); }
  else if (f.type==='call') { burst(f.x,1.5,f.z,0x80d8ff,18,5); if (mine) tone(330,990,0.5,'sine',0.14); }
  else if (f.type==='buy') { if (mine) { tone(600,1200,0.2); } }
}
const slashes=[];
export function slash(x,z,dir,heavy,color) {
  const m = new THREE.Mesh(new THREE.RingGeometry(1.1, heavy?3.2:2.6, 20, 1, -1.2, 2.4), new THREE.MeshBasicMaterial({color:heavy?0xffd54f:0xffffff, transparent:true, opacity:0.6, side:THREE.DoubleSide, depthWrite:false}));
  m.rotation.set(-Math.PI/2,0,-dir); m.position.set(x,1.25,z); scene.add(m); slashes.push({m,life:0.18});
}
export function confetti(pos) {
  const x=pos?.x||0, z=pos?.z||0, cols=[0xffd54f,0xef5350,0x42a5f5,0x66bb6a,0xab47bc];
  for (let i=0;i<5;i++) setTimeout(()=>{ for (const c of cols) burst(x+(Math.random()-0.5)*8, 5+Math.random()*2, z+(Math.random()-0.5)*8, c, 9, 9); tone(523*(1+i*0.12),523*(1+i*0.12),0.25,'square',0.1); }, i*220);
}
export function update(dt, cam) {
  for (let i=slashes.length-1;i>=0;i--) {
    const s=slashes[i]; s.life-=dt; s.m.material.opacity=Math.max(0,s.life*3.3); s.m.scale.multiplyScalar(1+dt*1.2);
    if (s.life<=0) { scene.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); slashes.splice(i,1); }
  }
  for (let i=parts.length-1;i>=0;i--) {
    const p=parts[i]; p.life-=dt; p.vy-=18*dt;
    p.m.position.x+=p.vx*dt; p.m.position.y=Math.max(0.1,p.m.position.y+p.vy*dt); p.m.position.z+=p.vz*dt;
    if (p.life<=0) { scene.remove(p.m); parts.splice(i,1); }
  }
  for (let i=nums.length-1;i>=0;i--) {
    const n=nums[i]; n.life-=dt; n.s.position.y+=2.5*dt; n.s.material.opacity=Math.min(1,n.life*3);
    if (n.life<=0) { scene.remove(n.s); n.s.material.map.dispose(); n.s.material.dispose(); nums.splice(i,1); }
  }
  shake=Math.max(0,shake-dt*2.5);
  if (shake>0) { cam.position.x+=(Math.random()-0.5)*shake; cam.position.y+=(Math.random()-0.5)*shake; }
}
export function minimap(c, s, me, yaw) {
  const g=c.getContext('2d'), k=c.width/104, m=c.width/2;
  g.clearRect(0,0,c.width,c.height);
  g.fillStyle='rgba(20,40,20,.6)'; g.beginPath(); g.arc(m,m,m,0,7); g.fill();
  g.save();
  if (yaw!==null) { g.translate(m,m); g.rotate(-yaw-Math.PI/2); g.translate(-m,-m); } // vorne ist oben
  const dot=(x,z,col,r)=>{ g.fillStyle=col; g.beginPath(); g.arc(m+x*k,m+z*k,r,0,7); g.fill(); };
  const hex=n=>'#'+n.toString(16).padStart(6,'0');
  dot(0,0,'#c9a227',14);
  for (const e of s.eggs) if (e.hp>0) { g.fillStyle=hex(e.color); g.fillRect(m+e.x*k-9,m+e.z*k-9,18,18); if (e.owner===me) { g.strokeStyle='#fff'; g.lineWidth=3; g.strokeRect(m+e.x*k-11,m+e.z*k-11,22,22); } }
  for (const p of s.players) if (!p.out && p.dead<=0) { if (p.id===me) dot(p.x,p.z,'#fff',10); dot(p.x,p.z,hex(p.color),7); }
  if (s.dragon.hp>0) { g.font='34px sans-serif'; g.textAlign='center'; g.fillText('🐉',m,m+12); }
  g.restore();
}
