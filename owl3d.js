import * as THREE from 'three';
import { OrbitControls } from './OrbitControls.js';
import { RoomEnvironment } from './RoomEnvironment.js';
// The PixelWise owl, built from pixels. Its eyes follow the visitor; drag to spin it 360°.
const host = document.getElementById('owl');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let r;
try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { r = null; }
if (r) {
  document.getElementById('owlFallback').remove();
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 0.95;
  host.prepend(r.domElement);
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
  const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 80); cam.position.set(7, 3, 31);
  const mat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3, ...o });
  const M = { O: mat('#E8834A'), D: mat('#C4612E'), W: mat('#FAF6F0', { roughness: 0.2 }), K: mat('#1D1B1A', { roughness: 0.08, clearcoat: 1 }), Y: mat('#F2B84B', { metalness: 0.6, roughness: 0.25 }), C: mat('#F6D9BF') };
  const map = ['.O.......O.','.OO.....OO.','.OOOOOOOOO.','OOWWWOWWWOO','OOWKWOWKWOO','OOWWWYWWWOO','OOOOOYOOOOO','DOOCCCCCOOD','DOCCOCOCCOD','DOCCCCCCCOD','.DOCCOCCOD.','..OOOOOOO..','...Y...Y...'];
  const owl = new THREE.Group(), box = new THREE.BoxGeometry(0.94, 0.94, 0.94), pupils = [], all = [];
  const H = map.length, Wd = map[0].length;
  map.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === '.') return;
    const x = i - (Wd - 1) / 2, y = (H - 1) / 2 - j;
    const edge = i === 0 || i === Wd - 1 || row[i - 1] === '.' || row[i + 1] === '.';
    const depth = ch === 'Y' && j === H - 1 ? 1 : edge ? 2 : 3;
    for (let k = 0; k < depth; k++) {
      const c = k === 0 ? ch : ('WKYC'.includes(ch)) ? 'O' : ch;
      const m = new THREE.Mesh(box, M[c]);
      m.position.set(x, y, -k + (k === 0 && 'WKY'.includes(ch) ? 0.18 : 0));
      m.userData = { base: m.position.clone(), ph: i * 0.37 + j * 0.53 };
      owl.add(m); all.push(m);
      if (k === 0 && ch === 'K') pupils.push(m);
    }
  }));
  owl.position.z = 1; scene.add(owl);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(8, 64), new THREE.MeshBasicMaterial({ color: '#E8834A', transparent: true, opacity: 0.14 }));
  halo.position.set(0, 0.4, -4); scene.add(halo);
  const key = new THREE.DirectionalLight('#FFE6CF', 1.6); key.position.set(5, 7, 8); scene.add(key);
  const rim = new THREE.DirectionalLight('#7FD1C6', 1.4); rim.position.set(-6, 3, -6); scene.add(rim);
  const c = new OrbitControls(cam, r.domElement);
  c.enableDamping = true; c.enablePan = false; c.enableZoom = false; c.target.set(0, 0, 0);
  c.minPolarAngle = Math.PI * 0.28; c.maxPolarAngle = Math.PI * 0.7;
  c.autoRotate = !reduce; c.autoRotateSpeed = 0.9;
  let idle; c.addEventListener('start', () => { c.autoRotate = false; clearTimeout(idle); });
  c.addEventListener('end', () => { if (!reduce) idle = setTimeout(() => (c.autoRotate = true), 4000); });
  const look = new THREE.Vector2();
  addEventListener('pointermove', e => { look.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)); });
  const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  new ResizeObserver(size).observe(host); size();
  let seen = true; new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(host);
  r.setAnimationLoop(t => {
    if (!seen) return;
    const s = reduce ? 0 : t / 1000;
    owl.position.y = 0.18 * Math.sin(s * 1.1);
    all.forEach(m => { m.position.z = m.userData.base.z + 0.05 * Math.sin(s * 1.6 + m.userData.ph); });
    const blink = reduce ? 1 : (s % 5 < 0.14 ? 0.15 : 1);
    pupils.forEach(p => { p.position.x = p.userData.base.x + look.x * 0.16; p.position.y = p.userData.base.y + look.y * 0.16; p.scale.y = blink; });
    c.update(); r.render(scene, cam);
  });
}
