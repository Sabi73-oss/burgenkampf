// Alle 3D-Modelle. Teile werden zu möglichst wenigen Netzen verschmolzen (schnell auf dem Handy).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
const SKIN = 0xf1c27d, STEEL = 0xb8c2cc, DARK = 0x4a525c, LEATHER = 0x6d4c41, GOLD = 0xffca28;

// Ein Teil: Grundform, Farbe, Position, Drehung, Größe
export function part(geo, color, p = [0,0,0], r = [0,0,0], s = [1,1,1]) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.deleteAttribute('uv');
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n*3);
  for (let i=0;i<n;i++) a.set([c.r,c.g,c.b], i*3);
  g.setAttribute('color', new THREE.BufferAttribute(a,3));
  return g;
}
export const solid = (parts, mat = MAT) => new THREE.Mesh(mergeGeometries(parts), mat);
export const box = (x,y,z) => new THREE.BoxGeometry(x,y,z);
export const ball = (r, w=12, h=9) => new THREE.SphereGeometry(r,w,h);
export const cyl = (a,b,h,n=10) => new THREE.CylinderGeometry(a,b,h,n);
export const cone = (r,h,n=10) => new THREE.ConeGeometry(r,h,n);
export const cap = (r,len) => new THREE.CapsuleGeometry(r,len,3,10);
const dome = r => new THREE.SphereGeometry(r,14,8,0,Math.PI*2,0,Math.PI/2);
const pivot = (parent, x,y,z) => { const g = new THREE.Group(); g.position.set(x,y,z); parent.add(g); return g; };

// ---------- Ritter (schaut nach +x) ----------
const cache = new Map();
function knightParts(color) {
  if (cache.has(color)) return cache.get(color);
  const light = new THREE.Color(color).offsetHSL(0,0,0.18).getHex();
  const m = {
    torso: solid([
      part(cap(0.34,0.38), STEEL, [0,0.33,0], [0,0,0], [0.85,1,1.12]),
      part(box(0.08,0.68,0.46), color, [0.29,0.25,0]), part(box(0.08,0.68,0.46), color, [-0.29,0.25,0]),
      part(box(0.03,0.2,0.2), GOLD, [0.345,0.4,0], [Math.PI/4,0,0]),
      part(cyl(0.34,0.36,0.14), LEATHER, [0,0,0], [0,0,0], [0.9,1,1.15]),
      part(box(0.08,0.12,0.14), GOLD, [0.32,0,0]),
      part(ball(0.21), STEEL, [0,0.62,0.42], [0,0,0], [1,0.8,1]), part(ball(0.21), STEEL, [0,0.62,-0.42], [0,0,0], [1,0.8,1]),
    ]),
    head: solid([
      part(ball(0.27), SKIN, [0,0,0]),
      part(ball(0.045,6,5), 0x222222, [0.245,0.02,0.1]), part(ball(0.045,6,5), 0x222222, [0.245,0.02,-0.1]),
      part(dome(0.32), STEEL, [0,0.05,0]),
      part(cyl(0.32,0.34,0.3), STEEL, [-0.06,-0.08,0], [0,0,0], [0.85,1,1]),
      part(box(0.12,0.3,0.05), STEEL, [0.29,0.02,0]),
      part(cyl(0.34,0.34,0.06), GOLD, [0,0.07,0]),
      part(ball(0.14), color, [0.05,0.4,0], [0,0,0], [1.3,1,0.6]), part(ball(0.14), color, [-0.16,0.4,0], [0,0,0], [1.4,0.9,0.55]), part(ball(0.11), light, [-0.33,0.3,0], [0,0,0], [1.3,0.9,0.5]),
    ]),
    leg: solid([ part(cap(0.14,0.28), DARK, [0,-0.24,0]), part(ball(0.14), STEEL, [0.03,-0.42,0]), part(cap(0.125,0.2), STEEL, [0,-0.58,0]), part(box(0.34,0.16,0.24), LEATHER, [0.07,-0.77,0]) ]),
    armR: solid([
      part(cap(0.11,0.22), DARK, [0,-0.19,0]), part(cap(0.12,0.18), STEEL, [0.03,-0.46,0]), part(ball(0.12), LEATHER, [0.06,-0.66,0]),
      part(box(0.09,0.09,0.09), GOLD, [0.06,-0.66,0]), part(box(0.1,0.08,0.4), GOLD, [0.2,-0.66,0]),
      part(box(1.05,0.05,0.13), 0xf4f7fa, [0.76,-0.66,0]), part(cone(0.065,0.2,4), 0xf4f7fa, [1.38,-0.66,0], [0,0,-Math.PI/2], [0.6,1,1]),
      part(cyl(0.035,0.035,0.24,6), LEATHER, [0.06,-0.66,0], [0,0,Math.PI/2]),
    ]),
    armL: solid([ part(cap(0.11,0.22), DARK, [0,-0.19,0]), part(cap(0.12,0.18), STEEL, [0.03,-0.46,0]), part(ball(0.12), LEATHER, [0.06,-0.66,0]) ]),
    shield: solid([
      part(cyl(0.46,0.46,0.09,6), GOLD, [0,0,0], [Math.PI/2,0,0], [1,1,1.25]),
      part(cyl(0.38,0.38,0.11,6), color, [0,0,0], [Math.PI/2,0,0], [1,1,1.28]),
      part(box(0.09,0.6,0.13), 0xffffff, [0,0,0]), part(box(0.5,0.09,0.13), 0xffffff, [0,0.08,0]),
    ]),
    cape: solid([ part(box(0.05,1.05,0.72), color, [0,-0.52,0]), part(box(0.06,0.08,0.74), GOLD, [0,-1.04,0]) ]),
  };
  cache.set(color,m); return m;
}
export function knight(color, cls) {
  const src = knightParts(color), g = new THREE.Group(), body = pivot(g,0,0,0);
  const hips = pivot(body,0,0.86,0);
  const add = (p, m) => { const c = m.clone(); p.add(c); return c; };
  add(hips, src.torso);
  const head = pivot(hips,0,0.98,0); add(head, src.head);
  const legL = pivot(body,0,0.86,-0.2), legR = pivot(body,0,0.86,0.2); add(legL,src.leg); add(legR,src.leg);
  const armR = pivot(hips,0,0.58,0.5), armL = pivot(hips,0,0.58,-0.5); add(armR,src.armR); add(armL,src.armL);
  const shield = pivot(armL,0.14,-0.45,-0.12); add(shield,src.shield);
  const cape = pivot(hips,-0.36,0.66,0); add(cape,src.cape);
  // Klassen erkennt man schon von Weitem
  if (cls===1) hips.add(solid([part(cyl(0.14,0.11,0.8,8), LEATHER, [-0.42,0.42,0.16], [0.45,0,0.15]),
    part(cone(0.07,0.2,5), 0xfff8e1, [-0.46,0.9,0.3]), part(cone(0.07,0.2,5), color, [-0.42,0.94,0.38]), part(cone(0.07,0.2,5), 0xfff8e1, [-0.5,0.86,0.36])]));
  if (cls===2) hips.add(solid([part(cyl(0.05,0.05,1.0,6), LEATHER, [-0.45,0.38,0], [0.7,0,0]), part(box(0.22,0.24,0.5), 0x607d8b, [-0.45,0.76,0.3], [0.7,0,0])]));
  g.userData = { body, hips, head, legL, legR, armR, armL, shield, cape, phase: Math.random()*6, swingT: 0 };
  return g;
}
// Bewegung: Laufen, Schlagen, Blocken, Reiten, Rollen
export function animate(k, s, dt) {
  const u = k.userData;
  u.phase += dt*Math.min(s.speed,14)*1.25;
  const walk = s.speed>0.5 && !s.sit, w = walk ? Math.sin(u.phase)*0.75 : 0;
  if (s.swing && u.swingT<=0) u.swingT = s.heavy ? 0.38 : 0.28;
  const dur = s.heavy ? 0.38 : 0.28;
  u.swingT = Math.max(0,u.swingT-dt);
  u.legL.rotation.set(0,0, s.sit ? 1.25 : w); u.legR.rotation.set(0,0, s.sit ? 1.25 : -w);
  u.legL.rotation.x = s.sit ? 0.35 : 0; u.legR.rotation.x = s.sit ? -0.35 : 0;
  u.body.position.y = walk ? Math.abs(Math.cos(u.phase))*0.08 : Math.sin(u.phase*0+performance.now()/500)*0.015;
  u.cape.rotation.z = -0.12 - Math.min(s.speed,14)*0.055 - (walk ? Math.sin(u.phase*2)*0.05 : 0);
  if (u.swingT>0) {
    const t = 1-u.swingT/dur, e = t<0.3 ? 0 : (t-0.3)/0.7;
    if (s.heavy) { u.armR.rotation.set(0,0, 2.9 - e*2.6); u.hips.rotation.y = 0; }
    else { u.armR.rotation.set(0, -1.3 + e*2.8, 1.45); u.hips.rotation.y = -0.35+e*0.7; }
  } else { u.armR.rotation.set(-0.12, 0, s.block ? 0.5 : 0.35 - w*0.5); u.hips.rotation.y = 0; }
  if (s.block) { u.armL.rotation.set(0.55, 0, 1.15); u.shield.rotation.set(0,Math.PI/2,-1.15); u.shield.scale.setScalar(1.35); }
  else { u.armL.rotation.set(0.12,0, w*0.5); u.shield.rotation.set(0,0,0); u.shield.scale.setScalar(1); }
  u.body.rotation.z = s.roll ? u.body.rotation.z - dt*19 : 0;
  if (s.roll) u.body.position.y = 0.55;
}

// ---------- Reittiere und Fabelwesen ----------
function legs(g, geo, xs, zs, y) { const l=[]; for (const x of xs) for (const z of zs) { const p=pivot(g,x,y,z); p.add(geo.clone()); l.push(p); } return l; }
export function horse(color) {
  const g = new THREE.Group(), C=0x9c6b4a, M=0x3e2723;
  g.add(solid([
    part(cap(0.48,0.9), C, [0,1.15,0], [0,0,Math.PI/2]),
    part(cap(0.24,0.65), C, [0.85,1.65,0], [0,0,-0.6]),
    part(cap(0.2,0.38), C, [1.3,2.02,0], [0,0,-1.95]),
    part(cone(0.08,0.24,6), C, [1.08,2.36,0.13]), part(cone(0.08,0.24,6), C, [1.08,2.36,-0.13]),
    part(ball(0.045,6,5), 0x111111, [1.34,2.13,0.19]), part(ball(0.045,6,5), 0x111111, [1.34,2.13,-0.19]),
    part(box(0.75,0.12,0.14), M, [0.8,1.9,0], [0,0,0.95]),
    part(cap(0.14,0.6), M, [-1.05,1.0,0], [0,0,-0.55]),
    part(box(0.75,0.12,1.0), color, [-0.05,1.6,0]), part(box(0.6,0.55,0.06), color, [-0.05,1.35,0.49]), part(box(0.6,0.55,0.06), color, [-0.05,1.35,-0.49]),
    part(box(0.5,0.14,0.55), LEATHER, [-0.05,1.69,0]),
  ]));
  const leg = solid([part(cap(0.13,0.55), C, [0,-0.38,0]), part(cyl(0.14,0.17,0.18,8), M, [0,-0.8,0])]);
  g.userData.legs = legs(g, leg, [-0.6,0.6], [-0.3,0.3], 0.9);
  return g;
}
export function boar(color) {
  const g = new THREE.Group(), C=0x5d4037, D=0x3e2723;
  g.add(solid([
    part(cap(0.65,0.7), C, [0,1.0,0], [0,0,Math.PI/2]),
    part(ball(0.5), C, [0.95,1.0,0]), part(cyl(0.24,0.3,0.4,10), 0xbc8f7a, [1.45,0.9,0], [0,0,-Math.PI/2]),
    part(cone(0.09,0.5,6), 0xfff8e1, [1.52,0.88,0.3], [0.5,0,-0.5]), part(cone(0.09,0.5,6), 0xfff8e1, [1.52,0.88,-0.3], [-0.5,0,-0.5]),
    part(cone(0.14,0.32,6), D, [0.85,1.52,0.28]), part(cone(0.14,0.32,6), D, [0.85,1.52,-0.28]),
    part(ball(0.06,6,5), 0xff1744, [1.33,1.18,0.22]), part(ball(0.06,6,5), 0xff1744, [1.33,1.18,-0.22]),
    part(box(1.3,0.25,0.1), D, [-0.1,1.66,0]),
    part(cyl(0.68,0.68,0.3,14), color, [0.05,1.0,0], [0,0,Math.PI/2]),
  ]));
  const leg = solid([part(cap(0.17,0.22), D, [0,-0.25,0])]);
  g.userData.legs = legs(g, leg, [-0.55,0.55], [-0.4,0.4], 0.55);
  return g;
}
function wingPair(g, color, span, y) {
  const list=[];
  for (const side of [-1,1]) {
    const w = pivot(g,0,y,side*0.45);
    const shape = new THREE.Shape(); shape.moveTo(0.7,0); shape.quadraticCurveTo(0.5,span*0.8,-0.2,span*1.35); shape.lineTo(-0.6,span*0.8); shape.lineTo(-0.75,span*0.95); shape.lineTo(-0.85,span*0.45); shape.lineTo(-1.1,span*0.55); shape.lineTo(-0.8,0);
    const geo = new THREE.ExtrudeGeometry(shape,{depth:0.07,bevelEnabled:false});
    w.add(solid([part(geo, color, [0,0,0], [side*Math.PI/2,0,0])]));
    w.userData.side=side; list.push(w);
  }
  g.userData.wings=list;
}
export function griffin() {
  const g = new THREE.Group(), C=0xc68642;
  g.add(solid([
    part(cap(0.45,0.9), C, [0,0.9,0], [0,0,Math.PI/2]),
    part(ball(0.42), 0xf5f5f5, [1.0,1.35,0]), part(cone(0.18,0.55,8), 0xffa000, [1.5,1.3,0], [0,0,-Math.PI/2]),
    part(ball(0.06,6,5), 0x111111, [1.3,1.5,0.24]), part(ball(0.06,6,5), 0x111111, [1.3,1.5,-0.24]),
    part(cap(0.09,0.9), C, [-1.25,1.0,0], [0,0,1.3]), part(ball(0.18), 0xf5f5f5, [-1.8,1.15,0]),
    part(cap(0.14,0.3), 0xffa000, [0.55,0.35,0.25]), part(cap(0.14,0.3), 0xffa000, [0.55,0.35,-0.25]),
    part(cap(0.14,0.3), C, [-0.5,0.35,0.25]), part(cap(0.14,0.3), C, [-0.5,0.35,-0.25]),
  ]));
  wingPair(g,0xeeeeee,1.9,1.25); return g;
}
export function dragon(color = 0x2e9e5b) {
  const g = new THREE.Group(), C=color, D=0x1b5e3a, B=0xd4e157;
  const parts = [
    part(cap(0.85,1.3), C, [0,1.5,0], [0,0,Math.PI/2]), part(cap(0.65,1.2), B, [0.1,1.2,0], [0,0,Math.PI/2]),
    part(cap(0.4,1.1), C, [1.55,2.45,0], [0,0,-0.7]),
    part(ball(0.55), C, [2.2,3.2,0], [0,0,0], [1.15,1,1]), part(cap(0.3,0.55), C, [2.85,3.05,0], [0,0,Math.PI/2]),
    part(ball(0.1,8,6), 0xffeb3b, [2.55,3.45,0.36]), part(ball(0.1,8,6), 0xffeb3b, [2.55,3.45,-0.36]),
    part(cone(0.13,0.8,7), 0xfff8e1, [1.85,3.75,0.28], [0,0,0.8]), part(cone(0.13,0.8,7), 0xfff8e1, [1.85,3.75,-0.28], [0,0,0.8]),
  ];
  for (let i=0;i<6;i++) parts.push(part(ball(0.55-i*0.075), i%2?D:C, [-1.6-i*0.55, 1.45-i*0.16+(i>3?(i-3)*0.18:0), 0]));
  parts.push(part(cone(0.3,0.7,4), D, [-5,1.0,0], [0,0,Math.PI/2]));
  for (let i=0;i<6;i++) parts.push(part(cone(0.14,0.45,5), D, [1.0-i*0.55, 2.4-i*0.1, 0]));
  for (const x of [-0.8,0.8]) for (const z of [-0.65,0.65]) { parts.push(part(cap(0.27,0.55), C, [x,0.65,z])); parts.push(part(ball(0.3), D, [x+0.12,0.18,z], [0,0,0], [1.2,0.6,1])); }
  g.add(solid(parts));
  wingPair(g,D,2.7,2.1); return g;
}
export const flap = (g,now) => { if (g.visible) for (const w of g.userData.wings) w.rotation.x = -w.userData.side*(Math.sin(now/130)*0.5+0.2); };
export const trot = (g,phase,moving) => g.userData.legs.forEach((l,i)=> l.rotation.z = moving ? Math.sin(phase*1.3+(i===0||i===3?0:Math.PI))*0.7 : 0);

// ---------- Burg ----------
const wallCache = new Map();
const STONE=[0xbcb4a8,0xaaa296,0xc9c1b4,0x9f988d];
function bricks(parts, rand) { // Steinreihen auf allen vier Seiten
  for (let row=0;row<4;row++) for (let side=0;side<4;side++) for (let i=0;i<2;i++) {
    const off = -0.5+i+(row%2?0.18:-0.18), c = STONE[(rand+row*3+side*5+i*7)%4], a = side*Math.PI/2;
    parts.push(part(box(0.86,0.44,0.1), c, [Math.cos(a)*0.97 - Math.sin(a)*off, 0.3+row*0.52, Math.sin(a)*0.97 + Math.cos(a)*off], [0,-a+Math.PI/2,0]));
  }
}
export function wallGeo(color, variant) {
  const id = color+'w'+variant;
  if (!wallCache.has(id)) {
    const parts = [ part(box(1.9,2.2,1.9), 0x857e74, [0,1.1,0]), part(box(2.08,0.18,2.08), 0x8d867c, [0,2.24,0]), part(box(2.02,0.16,2.02), color, [0,1.95,0]) ];
    bricks(parts, variant);
    for (const a of [-0.72,0.72]) for (const b of [-0.72,0.72]) parts.push(part(box(0.56,0.5,0.56), 0xc4bcaf, [a,2.58,b]));
    wallCache.set(id, mergeGeometries(parts));
  }
  return wallCache.get(id);
}
export function towerGeo(color, shoots) {
  const id = color+'t'+shoots;
  if (!wallCache.has(id)) {
    const parts = [
      part(cyl(1.15,1.32,3.6,12), 0xb3ab9f, [0,1.8,0]), part(cyl(1.38,1.2,0.4,12), 0x8d867c, [0,3.75,0]),
      part(cyl(1.34,1.34,0.18,12), color, [0,2.9,0]),
      part(box(0.1,0.7,0.3), 0x2b2620, [1.2,2.1,0]), part(box(0.1,0.7,0.3), 0x2b2620, [-1.2,2.1,0]), part(box(0.3,0.7,0.1), 0x2b2620, [0,2.1,1.2]), part(box(0.3,0.7,0.1), 0x2b2620, [0,2.1,-1.2]),
    ];
    for (let i=0;i<8;i++) { const a=i*Math.PI/4; parts.push(part(box(0.4,0.45,0.4), 0xc4bcaf, [Math.cos(a)*1.14,4.15,Math.sin(a)*1.14], [0,-a,0])); }
    if (shoots) { // offene Plattform mit Armbrust
      parts.push(part(cyl(0.12,0.12,0.8,6), LEATHER, [0,4.3,0]), part(box(1.4,0.12,0.18), LEATHER, [0,4.75,0]), part(box(0.12,0.1,1.3), 0x2b2620, [0.45,4.75,0]));
    } else {
      for (const x of [-0.8,0.8]) for (const z of [-0.8,0.8]) parts.push(part(cyl(0.07,0.07,0.8,6), LEATHER, [x*0.8,4.35,z*0.8]));
      parts.push(part(cone(1.35,1.6,12), color, [0,5.5,0]), part(cyl(0.04,0.04,1,5), 0x333333, [0,6.7,0]), part(box(0.8,0.45,0.04), color, [0.42,6.95,0]), part(ball(0.09,6,5), GOLD, [0,7.25,0]));
    }
    wallCache.set(id, mergeGeometries(parts));
  }
  return wallCache.get(id);
}
export function trapGeo(color) {
  const id='trap'+color;
  if (!wallCache.has(id)) {
    const p=[part(box(1.8,0.08,1.8), 0x5d4037, [0,0.06,0]), part(box(1.9,0.06,0.2), color, [0,0.08,0.85]), part(box(1.9,0.06,0.2), color, [0,0.08,-0.85])];
    for (const x of [-0.5,0,0.5]) for (const z of [-0.45,0,0.45]) p.push(part(cone(0.1,0.4,5), 0xcfd8dc, [x,0.3,z]));
    wallCache.set(id, mergeGeometries(p));
  }
  return wallCache.get(id);
}
// Torbogen mit Wappen und Fackeln (steht in der Lücke der Burgmauer)
export function gateModel(color, width) {
  const p=[], half=width/2;
  for (const z of [-half,half]) p.push(part(box(1.3,4,1.1), 0xb3ab9f, [0,2,z]), part(box(1.5,0.35,1.3), 0x8d867c, [0,4.15,z]), part(cone(0.85,1.3,4), color, [0,5,z], [0,Math.PI/4,0]),
    part(cyl(0.07,0.07,0.7,6), LEATHER, [0.75,2.5,z], [0,0,-0.45]), part(ball(0.18,8,6), 0xff9100, [0.92,2.95,z], [0,0,0], [1,1.5,1]));
  p.push(part(box(0.9,0.7,width), 0xaaa296, [0,3.85,0]));
  for (let z=-half+1; z<half-0.5; z+=1) p.push(part(box(0.9,0.45,0.55), 0xc4bcaf, [0,4.4,z]));
  p.push(part(cyl(0.6,0.6,0.15,6), GOLD, [0.5,3.75,0], [0,0,Math.PI/2]), part(cyl(0.45,0.45,0.18,6), color, [0.52,3.75,0], [0,0,Math.PI/2]));
  return solid(p);
}
export function eggModel(color) {
  const g = new THREE.Group();
  const base = [ part(cyl(2,2.3,0.35,16), 0x8d867c, [0,0.17,0]), part(cyl(1.4,1.6,0.4,16), 0xb3ab9f, [0,0.5,0]) ];
  for (let i=0;i<10;i++) { const a=i*Math.PI/5; base.push(part(cone(0.22,1,5), LEATHER, [Math.cos(a)*1.05,0.95,Math.sin(a)*1.05], [Math.sin(a)*0.55,0,-Math.cos(a)*0.55])); }
  g.add(solid(base));
  const shellParts = [ part(ball(0.95,20,16), color, [0,0,0], [0,0,0], [1,1.38,1]) ];
  for (let i=0;i<12;i++) { const a=i*2.4, y=-0.75+i*0.14, r=Math.sqrt(Math.max(0,1-(y/1.31)**2))*0.92; shellParts.push(part(ball(0.16,7,5), 0xfff3c4, [Math.cos(a)*r,y,Math.sin(a)*r], [0,0,0], [1,1,1])); }
  const shell = solid(shellParts, new THREE.MeshLambertMaterial({vertexColors:true, emissive:color, emissiveIntensity:0.25, transparent:true}));
  shell.position.y = 2; g.add(shell);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6,0.09,6,40), new THREE.MeshBasicMaterial({color, transparent:true, opacity:0.8}));
  ring.rotation.x = Math.PI/2; ring.position.y = 0.12; g.add(ring);
  g.userData = { shell, ring };
  return g;
}
