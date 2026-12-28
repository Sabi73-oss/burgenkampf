// Landschaft: Himmel, Boden, Wege, Goldmine, Wälder, Felsen, Berge, Wolken
import * as THREE from 'three';
import { part, solid, box, ball, cyl, cone } from './models.js';
import { RADIUS } from './sim.js';

export function buildWorld(scene) {
  let seed = 7;
  const rnd = () => (seed = (seed*16807)%2147483647)/2147483647;
  const at = (a,r) => [Math.cos(a)*r, Math.sin(a)*r];

  // Himmel mit Farbverlauf
  const c = document.createElement('canvas'); c.width=4; c.height=256;
  const x = c.getContext('2d'), gr = x.createLinearGradient(0,0,0,256);
  gr.addColorStop(0,'#3b7dd8'); gr.addColorStop(0.55,'#9fd0f5'); gr.addColorStop(1,'#ffe9c4');
  x.fillStyle=gr; x.fillRect(0,0,4,256);
  const sky = new THREE.CanvasTexture(c); sky.colorSpace = THREE.SRGBColorSpace;
  scene.background = sky;
  scene.fog = new THREE.Fog(0xc8def0, 80, 230);
  scene.add(new THREE.HemisphereLight(0xdcefff, 0x55704a, 1.7));
  const sun = new THREE.DirectionalLight(0xfff0d0, 1.7); sun.position.set(30,45,18); scene.add(sun);

  // Gras mit Flecken
  const t = document.createElement('canvas'); t.width=t.height=256;
  const g = t.getContext('2d'); g.fillStyle='#6aa84f'; g.fillRect(0,0,256,256);
  for (let i=0;i<2200;i++) { g.fillStyle=['#5f9b45','#76b558','#649f4a','#7cbc5c','#8aa84f'][i%5]; g.globalAlpha=0.7; g.fillRect(rnd()*256, rnd()*256, 1+rnd()*5, 1+rnd()*5); }
  const tex = new THREE.CanvasTexture(t); tex.wrapS=tex.wrapT=THREE.RepeatWrapping; tex.repeat.set(30,30); tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=4;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(240,48), new THREE.MeshLambertMaterial({map:tex}));
  ground.rotation.x=-Math.PI/2; scene.add(ground);

  const parts = [];
  // Wege von der Mitte nach außen
  for (let i=0;i<10;i++) for (let r=8;r<RADIUS-6;r+=1.7) {
    const [px,pz] = at(i*Math.PI/5+Math.sin(r*0.3)*0.04, r);
    parts.push(part(cyl(1+rnd()*0.3,1.1,0.04,7), rnd()>0.5?0xb99a6b:0xae8f62, [px,0.02+rnd()*0.012,pz]));
  }
  // Goldmine mit Brunnenrand
  parts.push(part(cyl(7,7.3,0.14,32), 0xc9a227, [0,0.07,0]), part(cyl(5.8,5.8,0.18,32), 0x9c8a5a, [0,0.09,0]));
  for (let i=0;i<28;i++) { const [px,pz]=at(i/28*Math.PI*2,7.1); parts.push(part(box(0.9,0.3,0.6), 0xb3ab9f, [px,0.18,pz], [0,-i/28*Math.PI*2+Math.PI/2,0])); }
  for (let i=0;i<45;i++) { const [px,pz]=at(rnd()*7, 0.5+rnd()*4.8); parts.push(part(new THREE.OctahedronGeometry(0.22+rnd()*0.3), rnd()>0.4?0xffd740:0xffb300, [px,0.3,pz], [rnd(),rnd(),rnd()])); }
  // Büschel, Blumen, Steine
  for (let i=0;i<420;i++) {
    const [px,pz]=at(rnd()*7, 8.5+Math.sqrt(rnd())*(RADIUS+4));
    const kind = rnd();
    if (kind<0.7) for (let j=-1;j<=1;j++) parts.push(part(cone(0.07,0.4+rnd()*0.25,4), 0x4f8f36, [px+j*0.13,0.18,pz+rnd()*0.2], [0,0,-j*0.3]));
    else if (kind<0.9) { parts.push(part(cyl(0.02,0.02,0.3,4), 0x3d7a2a, [px,0.15,pz]), part(ball(0.11,6,4), [0xffffff,0xffeb3b,0xef5350,0xba68c8][i%4], [px,0.34,pz])); }
    else parts.push(part(new THREE.DodecahedronGeometry(0.22+rnd()*0.3), 0x9e9a92, [px,0.14,pz], [rnd(),rnd(),rnd()], [1,0.6,1]));
  }
  // Wald rundherum: Tannen und Laubbäume
  const tree = (px,pz,s) => {
    parts.push(part(cyl(0.22*s,0.36*s,1.8*s,6), 0x6d4c41, [px,0.9*s,pz]));
    if (rnd()<0.6) { const col = [0x2e6b34,0x357a3a,0x2a5f3a][Math.floor(rnd()*3)];
      for (let i=0;i<3;i++) parts.push(part(cone((1.9-i*0.45)*s,(2.1-i*0.2)*s,8), col, [px,(2.2+i*1.1)*s,pz])); }
    else { const col = [0x4c9a3f,0x5cab45,0x8a9a2e,0x3f8a3a][Math.floor(rnd()*4)];
      parts.push(part(ball(1.5*s,8,6), col, [px,3*s,pz]), part(ball(1.05*s,8,6), col, [px+0.9*s,2.5*s,pz+0.3*s]), part(ball(1*s,8,6), col, [px-0.7*s,2.6*s,pz-0.5*s])); }
  };
  for (let i=0;i<190;i++) { const [px,pz]=at(i/190*Math.PI*2+rnd()*0.1, RADIUS+14+rnd()*22); tree(px,pz,0.8+rnd()*0.8); }
  // Felsgruppen als Rand
  for (let i=0;i<46;i++) { const [px,pz]=at(i/46*Math.PI*2+0.05, RADIUS+12.5+rnd()*1.5); parts.push(part(new THREE.DodecahedronGeometry(0.9+rnd()*1.1), 0x8f8a82, [px,0.3,pz], [rnd(),rnd(),rnd()], [1,0.75,1])); }
  scene.add(solid(parts));

  // Berge mit Schneekappen
  const mount = [];
  for (let i=0;i<30;i++) {
    const [px,pz]=at(i/30*Math.PI*2+rnd()*0.15, 118+rnd()*45), h=24+rnd()*34, r=18+rnd()*18, ry=rnd()*3;
    mount.push(part(cone(r,h,6), rnd()>0.5?0x74818f:0x67788a, [px,h/2-1,pz], [0,ry,0]));
    mount.push(part(cone(r*0.34,h*0.34,6), 0xf2f6fa, [px,h-h*0.17-0.9,pz], [0,ry,0]));
    mount.push(part(cone(r*0.8,h*0.35,7), 0x5f8a58, [px+rnd()*8-4,h*0.17-1,pz+rnd()*8-4], [0,ry,0]));
  }
  scene.add(solid(mount));

  // Wolken
  const white = new THREE.MeshBasicMaterial({color:0xffffff, fog:false, transparent:true, opacity:0.85});
  const clouds = new THREE.Group(); scene.add(clouds);
  for (let i=0;i<12;i++) {
    const [px,pz]=at(i*0.9, 90+i*6), p=[];
    for (let j=0;j<5;j++) p.push(part(ball(3+rnd()*3,8,6), 0xffffff, [j*4-8, rnd()*2, rnd()*3], [0,0,0], [1.3,0.6,1]));
    const m = solid(p, white); m.position.set(px,42+rnd()*18,pz); clouds.add(m);
  }
  return { update: dt => { clouds.rotation.y += dt*0.006; } };
}
