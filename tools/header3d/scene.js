// Draws one frame of the README header: window.frame(t), t in [0, 1).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import chakra from '@fontsource/chakra-petch/files/chakra-petch-latin-700-normal.woff2';
import martian from '@fontsource/martian-mono/files/martian-mono-latin-400-normal.woff2';
import martianBold from '@fontsource/martian-mono/files/martian-mono-latin-700-normal.woff2';
import { makeCar, makeSchedule, makeBoard, makeBall } from './models.js';

const W = 900, H = 380, TAU = Math.PI * 2;
const q = new URLSearchParams(location.search);
const light = q.get('theme') === 'light', DPR = Number(q.get('dpr') || 2);
const C = light
  ? { bg: '#f6f8fa', border: '#d1d9e0', name: '#1f2328', role: '#59636e', floor: 0xe3e8ee, grid: 0xb9c3ce, dot: '#c4ccd5' }
  : { bg: '#0d1117', border: '#30363d', name: '#f0f3f6', role: '#9198a1', floor: 0x141a23, grid: 0x2b3543, dot: '#3d444d' };

// base: yaw halfway through the item's hold
const ITEMS = [
  { make: makeSchedule, name: 'OrbitTerp', desc: 'QUBO class-schedule optimizer', col: ['#2dd4bf', '#0f857a'], base: 0 },
  { make: makeCar, name: 'Autonomous EV', desc: 'Raspberry Pi throttle control', col: ['#b57bff', '#7a2fd0'], base: -.62 },
  { make: makeBoard, name: 'Home Board', desc: 'Smart-home touchscreen', col: ['#6ea8ff', '#2563c9'], base: 0 },
  { make: makeBall, name: 'World Cup Predictor', desc: 'XGBoost on 8,000+ matches', col: ['#f5b13d', '#a86400'], base: 0 },
];

const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
gl.setPixelRatio(DPR); gl.setSize(W, H); gl.setClearColor(C.bg, 1);
gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = light ? 1 : .95;

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), .03).texture;
scene.environmentIntensity = light ? .6 : .5;
scene.fog = new THREE.Fog(C.bg, 8.2, 13.5);
const cam = new THREE.PerspectiveCamera(27, W / H, .1, 50);
cam.position.set(0, 2.75, 8.9); cam.lookAt(0, .56, 0);
cam.setViewOffset(W, H, -172, 0, W, H); // push the stage right, leaving room for text

const key = new THREE.DirectionalLight(0xffffff, 2.1);
key.position.set(-3, 6, 5); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 4; key.shadow.bias = -.0004; key.shadow.normalBias = .015;
Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
scene.add(key);
const rim = new THREE.DirectionalLight(0x2dd4bf, light ? .5 : 1); rim.position.set(4, 2.5, -5); scene.add(rim);

const table = new THREE.Group(); scene.add(table);
const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, .08, 128), new THREE.MeshStandardMaterial({ color: C.floor, roughness: .75, metalness: .1 }));
disc.position.y = -.04; disc.receiveShadow = true; table.add(disc);
const gm = new THREE.MeshBasicMaterial({ color: C.grid });
for (const r of [1.1, 2, 2.9]) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, .006, 6, 160), gm); m.rotation.x = Math.PI / 2; table.add(m); }
for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(6.4, .006, .01), gm); m.rotation.y = i / 12 * Math.PI; table.add(m); }
const edge = new THREE.Mesh(new THREE.TorusGeometry(3.3, .018, 8, 200), new THREE.MeshBasicMaterial({ color: 0xffffff })); edge.rotation.x = Math.PI / 2; table.add(edge);

const items = ITEMS.map((d) => { const o = { ...d, ...d.make() }; scene.add(o.group); return o; });

// Accent-coloured pool of light under the front item, and a ring that bursts out on landing
const blob = document.createElement('canvas'); blob.width = blob.height = 256;
{ const c = blob.getContext('2d'), g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.45, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 256, 256); }
const FRONT_Z = 1.75;
const flat = (geo, map) => {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ ...(map && { map }), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(0, .012, FRONT_Z); scene.add(m); return m; };
const pool = flat(new THREE.PlaneGeometry(4.4, 3), new THREE.CanvasTexture(blob));
const ring = flat(new THREE.RingGeometry(.955, 1, 128));

const out = document.getElementById('c'); out.width = W * DPR; out.height = H * DPR;
const ctx = out.getContext('2d');
const acc = document.createElement('canvas'); acc.width = out.width; acc.height = out.height;
const actx = acc.getContext('2d');

const LOOP = 14, QUARTER = LOOP / 4; // seconds
const MOVE = 1.25;                   // seconds of each quarter spent turning
const LAND = .8;                     // share of the turn at which the item touches down
const clamp = (x) => Math.min(1, Math.max(0, x));
const ss = THREE.MathUtils.smootherstep;
// Leans back before it goes and swings slightly past before it settles
const swing = (x) => { const c = 1.15;
  return x < .5 ? ((2 * x) ** 2 * ((c + 1) * 2 * x - c)) / 2
                : ((2 * x - 2) ** 2 * ((c + 1) * (2 * x - 2) + c) + 2) / 2; };
const accents = ITEMS.map((o) => new THREE.Color(o.col[light ? 1 : 0]));
const tint = new THREE.Color();

// Where everything is at loop time t. Item k holds, then the stage turns to k+1.
function clock(t) {
  t = ((t % 1) + 1) % 1;
  const sec = t * LOOP, k = Math.floor(sec / QUARTER) % 4, into = sec - k * QUARTER;
  const m = clamp((into - (QUARTER - MOVE)) / MOVE);
  return { t, k, into, m, s: k + swing(m) };
}

function pose(t0) {
  const { t, k, into, m, s } = clock(t0);
  const next = (k + 1) % 4, bump = Math.sin(m * Math.PI) ** 2;
  const holdMid = (QUARTER - MOVE) / 2 / LOOP;
  items.forEach((o, i) => {
    const a = (i - s) / 4 * TAU, front = (1 + Math.cos(a)) / 2;
    const size = .4 + .6 * front ** 1.6;
    let p = t - holdMid - i / 4; p -= Math.round(p);
    // One full twirl while arriving, a slow sweep otherwise
    const arrive = i === next ? ss(m, .12, 1) : 0;
    const twirls = arrive + (i === next ? 0 : 1);
    o.group.rotation.set(0, o.base + p * TAU * .999999 + twirls * TAU, 0);
    // Hop between stations; the car stays down and drifts in on its wheels
    const moving = i === k || i === next;
    const hop = moving && !o.drives ? Math.sin(clamp(m / LAND) * Math.PI) * .62 : 0;
    const x = Math.sin(a) * 2.55, z = Math.cos(a) * 2.1 - .35;
    o.group.position.set(x, hop, z);
    if (moving) o.group.rotation.z = (o.drives ? .1 : .16) * Math.sin(m * TAU) * (i === next ? 1 : -1) * (1 - Math.abs(x) / 4);
    // Squash on touchdown
    const q = i === next && !o.drives ? clamp((m - LAND) / (1 - LAND)) : 0;
    const squash = Math.sin(q * Math.PI * 2) * (1 - q) * .13;
    o.group.userData.s ??= o.group.scale.x;
    const k0 = o.group.userData.s * size;
    o.group.scale.set(k0 * (1 + squash * .5), k0 * (1 - squash), k0 * (1 + squash * .5));
    o.update(t, p, arrive);
  });
  table.rotation.y = -s / 4 * TAU;

  tint.copy(accents[k]).lerp(accents[next], ss(m, .25, .85));
  edge.material.color.copy(tint); rim.color.copy(tint); pool.material.color.copy(tint); ring.material.color.copy(tint);
  pool.material.opacity = (light ? .3 : .34) * (1 - bump * .75);
  // The burst starts at touchdown and runs on into the next hold
  const since = m >= LAND ? (m - LAND) * MOVE : into + (1 - LAND) * MOVE;
  const b = clamp(since / .95);
  ring.visible = b < 1;
  ring.scale.setScalar(0.4 + 1.1 * (1 - (1 - b) ** 3)); ring.material.opacity = (1 - b) ** 1.5 * .9;

  // Camera pulls back for the turn and creeps in during the hold
  const creep = Math.sin(clamp(into / (QUARTER - MOVE)) * Math.PI) ** 2;
  cam.position.set(-.45 * Math.sin(m * TAU) * bump, 2.75 + .3 * bump, 8.95 + .7 * bump - .22 * creep);
  cam.lookAt(0, .56, 0);
}

const NAME = "'Chakra Petch'", MONO = "'Martian Mono'";
const text = (str, x, y, font, col, space = '0px') => {
  ctx.font = font; ctx.letterSpacing = space; ctx.fillStyle = col; ctx.fillText(str, x, y);
  return ctx.measureText(str).width; };

function drawText(t0) {
  const { k, into, m } = clock(t0);
  text('Sheel Shah', 42, 118, `700 56px ${NAME}`, C.name, '-0.5px');
  text('CS student', 46, 152, `400 13.5px ${MONO}`, C.role);
  text('ML / full stack / hardware', 46, 174, `400 13.5px ${MONO}`, C.role);

  // Old name is deleted as the turn starts; the new one is typed as it lands
  const left = QUARTER - MOVE - into; // seconds until the turn starts
  const mv = m * MOVE, START = .62, CPS = 24;
  const incoming = mv >= START, i = incoming ? (k + 1) % 4 : k, o = items[i], n = o.name.length;
  const typed = incoming ? (mv - START) * CPS : (MOVE - START + into) * CPS;
  const erase = incoming ? 0 : clamp((mv + .12) / .5) * (left < .12 || m > 0 ? 1 : 0);
  const chars = Math.floor(Math.min(n, typed) * (1 - erase));
  const col = o.col[light ? 1 : 0];
  const w = text(o.name.slice(0, chars), 46, 246, `700 20px ${MONO}`, col);
  const idle = typed > n + 4 && erase === 0;
  if (!idle || (into * 1.6) % 1 < .55) { ctx.fillStyle = col; ctx.fillRect(46 + w + (chars ? 3 : 0), 228, 12, 22); }
  // Description slides out from under the name once it is typed
  const d = clamp((typed - n * .7) / 12) * (1 - clamp(erase * 2)), de = 1 - (1 - d) ** 3;
  ctx.globalAlpha = de;
  text(o.desc, 46 - (1 - de) * 10, 274, `400 12.5px ${MONO}`, C.role);
  ctx.globalAlpha = 1;
  // One segment per project; the current one fills as its time runs
  items.forEach((it, j) => {
    const x = 46 + j * 40, part = j === k ? clamp(into / (QUARTER - MOVE)) : 0;
    ctx.fillStyle = C.dot; ctx.fillRect(x, 304, 32, 4);
    ctx.globalAlpha = j === k ? 1 - ss(m, .2, .7) : 0; ctx.fillStyle = it.col[light ? 1 : 0];
    ctx.fillRect(x, 304, 32 * part, 4); ctx.globalAlpha = 1;
  });
}

// step: loop time between frames. Fast parts average several moments for motion blur.
window.frame = (t, step = 1 / 350) => {
  const n = clock(t).m > 0 || clock(t + step).m > 0 ? 10 : 1;
  for (let i = 0; i < n; i++) {
    pose(t + (n > 1 ? (i / n - .5) * step * .6 : 0));
    gl.render(scene, cam);
    actx.globalAlpha = 1 / (i + 1);
    actx.drawImage(gl.domElement, 0, 0);
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(.5, .5, W - 1, H - 1, 12); ctx.clip();
  ctx.drawImage(acc, 0, 0, W, H);
  const fade = ctx.createLinearGradient(290, 0, 400, 0); // keep text clear of the stage
  fade.addColorStop(0, C.bg); fade.addColorStop(1, C.bg + '00');
  ctx.fillStyle = fade; ctx.fillRect(0, 0, 400, H);
  ctx.restore();
  ctx.strokeStyle = C.border; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(.5, .5, W - 1, H - 1, 12); ctx.stroke();
  drawText(t);
};

Promise.all([['Chakra Petch', chakra, '700'], ['Martian Mono', martian, '400'], ['Martian Mono', martianBold, '700']]
  .map(([f, src, weight]) => new FontFace(f, `url(${src})`, { weight }).load().then((x) => document.fonts.add(x))))
  .then(() => { window.ready = true; });
