import * as THREE from 'three';
import { RoomEnvironment } from './RoomEnvironment.js';

/* The PixelWise owl, built from pixels.
   One scene, three moods driven by numbers the page hands in every frame:
     build   0…1  how many voxels have dropped into place (the loader)
     burst   0…1  the owl flies apart into pixels and the camera dives into its eye (hero scroll)
     far     0…1  1 = small and far away (preloader), 0 = full size
   Drag to spin it; its eyes follow the pointer. */

const MAP = ['.O.......O.', '.OO.....OO.', '.OOOOOOOOO.', 'OOWWWOWWWOO', 'OOWKWOWKWOO', 'OOWWWYWWWOO', 'OOOOOYOOOOO',
  'DOOCCCCCOOD', 'DOCCOCOCCOD', 'DOCCCCCCCOD', '.DOCCOCCOD.', '..OOOOOOO..', '...Y...Y...'];

export function createOwl(host, opts = {}) {
  const update = opts.update || (() => {});
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let r;
  try { r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
  if (!r.getContext()) return null;
  const small = innerWidth < 760;
  let pr = Math.min(devicePixelRatio || 1, 1.5);
  r.setPixelRatio(pr);
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  r.domElement.setAttribute('aria-hidden', 'true');
  host.prepend(r.domElement);

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5;
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 400);

  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.3, ...o });
  const M = { O: mat('#E8834A'), D: mat('#C4612E'), W: mat('#F6EFE6', { roughness: 0.2 }), K: mat('#141110', { roughness: 0.06 }), Y: mat('#F2B84B', { metalness: 0.55, roughness: 0.25 }), C: mat('#F6D9BF') };
  const box = new THREE.BoxGeometry(0.94, 0.94, 0.94);
  const owl = new THREE.Group(); scene.add(owl);
  const vox = [];
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const H = MAP.length, Wd = MAP[0].length;
  MAP.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === '.') return;
    const x = i - (Wd - 1) / 2, y = (H - 1) / 2 - j;
    const edge = i === 0 || i === Wd - 1 || row[i - 1] === '.' || row[i + 1] === '.';
    const depth = ch === 'Y' && j === H - 1 ? 1 : edge ? 2 : 3;
    for (let k = 0; k < depth; k++) {
      const c = k === 0 ? ch : 'WKYC'.includes(ch) ? 'O' : ch;
      const m = { position: new THREE.Vector3(), rotation: new THREE.Euler(), scale: new THREE.Vector3(1, 1, 1), visible: true, c };
      const base = new THREE.Vector3(x, y, -k + (k === 0 && 'WKY'.includes(ch) ? 0.18 : 0));
      m.position.copy(base);
      // where it flies to when the owl bursts: outwards from the centre, mostly towards the camera
      const dir = new THREE.Vector3(x + (rnd() - 0.5) * 3, y + (rnd() - 0.5) * 3, 6 + rnd() * 14).normalize();
      m.userData = { base, ph: i * 0.37 + j * 0.53, dir, spin: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(6), dist: 18 + rnd() * 26, order: (H - j) * 0.6 + rnd() * 5 + k * 0.3, eye: k === 0 && ch === 'K' };
      vox.push(m);
    }
  }));
  // one instanced mesh per material: the whole owl is six draw calls instead of about three hundred
  const inst = {}; for (const m of vox) (inst[m.c] ||= []).push(m);
  for (const c in inst) {
    const mesh = new THREE.InstancedMesh(box, M[c], inst[c].length); mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst[c].forEach((m, i) => { m.mesh = mesh; m.i = i; }); inst[c] = mesh; owl.add(mesh);
  }
  const q = new THREE.Quaternion(), mx = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  // build order: bottom up, a little shuffled; each voxel drops in when its turn comes
  const sorted = [...vox].sort((a, b) => a.userData.order - b.userData.order);
  sorted.forEach((m, i) => { m.userData.rank = i / sorted.length; m.userData.born = -1; });

  // floating dust pixels around the owl, for depth
  const dustN = small ? 40 : 90;
  const dust = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshStandardMaterial({ color: '#F4A06B', emissive: '#E8834A', emissiveIntensity: 0.6, roughness: 0.6 }), dustN);
  const dustP = [], d = new THREE.Object3D();
  for (let i = 0; i < dustN; i++) dustP.push({ x: (rnd() - 0.5) * 60, y: (rnd() - 0.5) * 34, z: -30 + rnd() * 34, s: 0.4 + rnd() * 1.1, ph: rnd() * 6.28 });
  dust.frustumCulled = false; scene.add(dust);

  const halo = new THREE.Mesh(new THREE.CircleGeometry(8.5, 64), new THREE.MeshBasicMaterial({ color: '#E8834A', transparent: true, opacity: 0.12, depthWrite: false }));
  halo.position.set(0, 0.4, -5); scene.add(halo);
  const key = new THREE.DirectionalLight('#FFE6CF', 1.7); key.position.set(5, 7, 9); scene.add(key);
  const rim = new THREE.DirectionalLight('#7FD1C6', 1.5); rim.position.set(-7, 3, -6); scene.add(rim);
  scene.add(new THREE.AmbientLight('#2a4a46', 0.4));

  // pointer: eyes follow; drag spins the owl with a little inertia
  const look = new THREE.Vector2(), par = new THREE.Vector2();
  let yaw = -0.35, vyaw = 0, pitch = 0, dragging = false, lastX = 0, lastY = 0, idle = 0;
  addEventListener('pointermove', (e) => { look.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)); }, { passive: true });
  const grab = r.domElement;
  grab.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; dragging = true; lastX = e.clientX; lastY = e.clientY; grab.setPointerCapture?.(e.pointerId); idle = 0; });
  grab.addEventListener('pointermove', (e) => { if (!dragging) return; vyaw = (e.clientX - lastX) * 0.012; yaw += vyaw; pitch = Math.max(-0.5, Math.min(0.5, pitch + (e.clientY - lastY) * 0.006)); lastX = e.clientX; lastY = e.clientY; });
  const up = () => { dragging = false; };
  grab.addEventListener('pointerup', up); grab.addEventListener('pointercancel', up);

  let W = 1, Hh = 1;
  const size = () => { W = host.clientWidth; Hh = host.clientHeight; if (!W || !Hh) return; r.setSize(W, Hh, false); cam.aspect = W / Hh; cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(size); ro.observe(host); size();
  let seen = true; const io = new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; }); io.observe(host);

  const state = { build: opts.build ?? 1, burst: 0, far: opts.far ?? 0, offsetX: opts.offsetX ?? 0, offsetY: 0, dist: 34, diveCam: opts.diveCam ?? true, ready: false, paused: false,
    // the same owl (and the same WebGL context) moves to another part of the page
    moveTo(h) { if (h === host) return; ro.disconnect(); io.disconnect(); host = h; host.prepend(r.domElement); ro.observe(host); io.observe(host); size(); } };
  let last = performance.now(), t = 0, ema = 16, skip = 20;
  const tmp = new THREE.Vector3();
  function frame(now) {
    const raw = now - last, dtMs = Math.min(100, raw); last = now;
    update(state);
    if (!seen || state.paused || document.hidden) { skip = 20; return; }
    const dt = dtMs / 1000; t += reduce ? 0 : dt;
    // adaptive resolution: drop the pixel ratio when frames get slow, never hunt back up
    if (skip > 0) skip--; else if (raw < 250) ema += (dtMs - ema) * 0.08;
    if (ema > 21 && pr > 0.7) { pr = Math.max(0.7, pr * 0.8); r.setPixelRatio(pr); size(); ema = 16; skip = 20; }

    const b = state.burst, eb = b * b * (3 - 2 * b);
    if (!dragging) { idle += dt; yaw += vyaw; vyaw *= 0.94; if (idle > 1.5 || eb > 0) {   // drift back to face the visitor, swaying a little
        yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); yaw += ((reduce ? -0.3 : -0.25 + 0.4 * Math.sin(t * 0.5)) * (1 - eb) - yaw) * Math.min(1, dt * (1.6 + eb * 6)); }
      pitch *= 0.96; }
    par.x += (look.x - par.x) * 0.05; par.y += (look.y - par.y) * 0.05;
    owl.rotation.set(pitch + par.y * 0.08 * (fine ? 1 : 0), yaw + par.x * 0.18 * (fine ? 1 : 0) * (1 - eb), 0);
    owl.position.y = reduce ? 0 : 0.2 * Math.sin(t * 1.1);

    const blink = reduce ? 1 : (t % 5 < 0.14 ? 0.15 : 1);
    for (const m of vox) {
      const u = m.userData;
      // the loader: a voxel drops into place when the build passes its turn
      let drop = 1;
      if (state.build < 1) {
        const on = state.build >= u.rank;
        if (on && u.born < 0) u.born = now;
        if (!on) u.born = -1;
        drop = u.born < 0 ? 0 : Math.min(1, (now - u.born) / (reduce ? 1 : 420));
      } else if (u.born < 0) { u.born = now - 1000; }
      const fall = (1 - drop) * (1 - drop) * 9;
      if (drop <= 0) { m.mesh.setMatrixAt(m.i, zero); continue; }
      tmp.copy(u.base);
      tmp.z += reduce ? 0 : 0.05 * Math.sin(t * 1.6 + u.ph);
      tmp.y += fall;
      if (u.eye) { tmp.x += look.x * 0.16 * (1 - eb); tmp.y += look.y * 0.16 * (1 - eb); }
      // burst: fly apart along its own direction and tumble
      if (eb > 0 && !u.eye) tmp.addScaledVector(u.dir, u.dist * Math.pow(eb, 1.6));
      m.position.copy(tmp);
      m.rotation.set(u.spin.x * eb, u.spin.y * eb, u.spin.z * eb);
      const s = drop < 1 ? 0.6 + 0.4 * drop : 1;
      m.scale.set(s, u.eye ? s * blink : s, s);
      m.mesh.setMatrixAt(m.i, mx.compose(m.position, q.setFromEuler(m.rotation), m.scale));
    }
    for (const c in inst) inst[c].instanceMatrix.needsUpdate = true;
    // camera: far away for the preloader, then normal, then a dive into the left eye as it bursts
    const ex = -2, ey = 2;   // the left pupil
    const zNear = state.dist - (state.dist - 3.4) * Math.pow(eb, 1.25);
    const zFar = 120;
    const dive = state.diveCam ? Math.pow(eb, 1.3) : 0;
    const zN = state.diveCam ? zNear : state.dist + 10 * eb;
    const z = zN + (zFar - zN) * state.far * state.far;
    const oy = state.offsetY;
    cam.position.set(state.offsetX * (1 - dive) + ex * dive + par.x * 1.2 * (1 - dive), (2.2 + oy) * (1 - dive) + ey * dive + par.y * 0.8 * (1 - dive), z);
    cam.lookAt(state.offsetX * (1 - dive) + ex * dive, oy * (1 - dive) + ey * dive, 0);
    halo.material.opacity = 0.12 * (1 - eb);

    dustP.forEach((p, i) => {
      d.position.set(p.x + Math.sin(t * 0.2 + p.ph) * 0.8 - par.x * p.z * 0.04, p.y + Math.sin(t * 0.3 + p.ph * 2) * 0.6 - par.y * p.z * 0.03, p.z + eb * 30);
      d.rotation.set(t * 0.3 + p.ph, t * 0.2, 0);
      d.scale.setScalar(p.s * (state.far > 0.5 ? 0 : 1));
      d.updateMatrix(); dust.setMatrixAt(i, d.matrix);
    });
    dust.instanceMatrix.needsUpdate = true;
    r.render(scene, cam);
  }
  r.compile(scene, cam);
  if (opts.ticker) opts.ticker(frame); else r.setAnimationLoop(frame);
  r.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());
  return state;
}
