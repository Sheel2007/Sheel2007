// The four objects on the carousel. Each returns { group, update(t) }, where
// t runs 0..1 over the whole loop. Every motion must match at t=0 and t=1.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const TAU = Math.PI * 2;
const V = (a) => new THREE.Vector3(...a);
const std = (color, roughness = 0.6, metalness = 0, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const glow = (color, k = 1.6) =>
  new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: k });

function mesh(geo, mat, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.rotation.set(...rot);
  m.castShadow = m.receiveShadow = true;
  return m;
}
const rbox = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 3, r);

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* ---------- Switch Labs EV: reverse trike, measured off photos, in metres.
   x = forward, y = up, z = driver's side. Rear axle at x=0, front at x=2.3. */
export function makeCar() {
  const g = new THREE.Group();
  const purple = new THREE.MeshPhysicalMaterial({
    color: 0x7d22d6, metalness: 0.45, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 });
  const black = std(0x343841, 0.7, 0.1, { side: THREE.DoubleSide });
  const leather = std(0x25272d, 0.45);
  const rubber = std(0x1f2126, 0.85);
  const alu = std(0xe6e9ee, 0.28, 0.6);
  const orange = std(0xf07a13, 0.5);
  const amber = std(0xff9a1a, 0.3, 0, { emissive: 0xff7a00, emissiveIntensity: 0.5 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x9fb6c8, transparent: true, opacity: 0.2,
    roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });

  const tube = (pts, r = 0.026, mat = purple, smooth = false, closed = false) => {
    const v = pts.map(V);
    let curve;
    if (smooth) {
      curve = new THREE.CatmullRomCurve3(v, closed, 'centripetal');
      for (const p of [v[0], v.at(-1)]) g.add(mesh(new THREE.SphereGeometry(r, 10, 8), mat, p.toArray()));
    } else {
      curve = new THREE.CurvePath();
      for (let i = 1; i < v.length; i++) curve.add(new THREE.LineCurve3(v[i - 1], v[i]));
      for (const p of v) g.add(mesh(new THREE.SphereGeometry(r, 10, 8), mat, p.toArray()));
    }
    g.add(mesh(new THREE.TubeGeometry(curve, smooth ? 64 : (v.length - 1) * 8, r, 10, closed), mat));
  };
  const both = (pts, ...rest) => {
    tube(pts, ...rest);
    tube(pts.map(([x, y, z]) => [x, y, -z]), ...rest);
  };
  const panel = (quads, mat = black) => {
    const p = [];
    for (const [a, b, c, d] of quads) p.push(...a, ...b, ...c, ...a, ...c, ...d);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.computeVertexNormals();
    const m = mesh(geo, mat);
    if (mat === glass) m.castShadow = false;
    g.add(m);
  };

  // Upper rail: one sweep from nose, past the cockpit, round the tail
  both([[2.72, .6, .42], [2.35, .65, .45], [1.85, .68, .47], [1.18, .75, .47], [.5, .86, .4]], .028, purple, true);
  tube([[.5, .86, .4], [.1, .91, .33], [-.28, .94, .2], [-.4, .945, 0], [-.28, .94, -.2], [.1, .91, -.33], [.5, .86, -.4]], .028, purple, true);
  // Nose: two bowed bumpers and their returns
  tube([[2.72, .6, .42], [2.82, .6, .22], [2.85, .6, 0], [2.82, .6, -.22], [2.72, .6, -.42]], .028, purple, true);
  tube([[2.74, .36, .46], [2.86, .36, .23], [2.89, .36, 0], [2.86, .36, -.23], [2.74, .36, -.46]], .028, purple, true);
  both([[2.74, .36, .46], [2.45, .36, .44], [1.9, .29, .42]]);
  both([[2.74, .36, .46], [2.6, .27, .4], [2.4, .27, .36]], .018);
  // Floor rail, sweeping up behind the motor
  both([[1.9, .29, .42], [1.18, .28, .42], [.62, .31, .38], [.4, .4, .35], [.3, .58, .34], [.27, .88, .35]], .028, purple, true);
  // Windscreen hoop
  both([[2.36, .65, .45], [2.0, 1.15, .33], [1.95, 1.19, .27]], .027, purple, true);
  tube([[1.95, 1.19, .27], [1.95, 1.225, 0], [1.95, 1.19, -.27]], .027, purple, true);
  both([[1.97, 1.17, .3], [1.84, .68, .47], [1.88, .29, .42]]);
  // Roll hoop
  tube([[1.18, .28, .42], [1.18, .75, .46], [1.19, 1.18, .4], [1.19, 1.3, .3], [1.19, 1.345, 0],
        [1.19, 1.3, -.3], [1.19, 1.18, -.4], [1.18, .75, -.46], [1.18, .28, -.42]], .028, purple, true);
  // Side bracing and cross members
  both([[1.86, .3, .42], [1.2, .72, .46]], .022);
  both([[1.14, .73, .46], [.6, .31, .38]], .022);
  both([[.95, .78, .45], [.32, .55, .34]], .02);
  for (const [x, y, z] of [[1.88, .29, .42], [1.18, .28, .42], [.62, .31, .38], [.5, .86, .4], [1.84, .68, .47]])
    tube([[x, y, z], [x, y, -z]], .02);

  // Nose box, hood, curved cowl, windscreen
  panel([[[2.8, .57, .36], [2.8, .57, -.36], [2.83, .38, -.38], [2.83, .38, .38]],
         [[2.74, .61, .38], [2.74, .61, -.38], [2.36, .67, -.4], [2.36, .67, .4]],
         [[2.8, .57, .36], [2.83, .38, .38], [2.4, .34, .4], [2.38, .64, .4]],
         [[2.8, .57, -.36], [2.83, .38, -.38], [2.4, .34, -.4], [2.38, .64, -.4]]]);
  const cowl = [], screen = [], N = 12;
  const arch = (u) => Math.sqrt(Math.max(0, 1 - u * u * .92));
  for (let i = 0; i < N; i++) {
    const a = -1 + 2 * i / N, b = -1 + 2 * (i + 1) / N;
    cowl.push([[2.3, .64 + .08 * arch(a), a * .4], [2.3, .64 + .08 * arch(b), b * .4],
               [1.72, .67 + .25 * arch(b), b * .42], [1.72, .67 + .25 * arch(a), a * .42]]);
    screen.push([[2.34, .68, a * .41], [2.34, .68, b * .41],
                 [2.06, 1.04 + .05 * arch(b), b * .34], [2.06, 1.04 + .05 * arch(a), a * .34]]);
  }
  panel(cowl); panel(screen, glass);

  // Floor, seat, steering wheel
  g.add(mesh(new THREE.BoxGeometry(1.3, .015, .78), std(0x22252b, .8, .4), [1.25, .27, 0]));
  g.add(mesh(rbox(.5, .13, .44, .05), leather, [1.42, .39, 0], [0, 0, .12]));
  g.add(mesh(rbox(.13, .64, .42, .06), leather, [1.13, .72, 0], [0, 0, .22]));
  g.add(mesh(rbox(.11, .2, .24, .05), leather, [1.03, 1.1, 0], [0, 0, .18]));
  for (const s of [1, -1]) {
    g.add(mesh(rbox(.16, .48, .07, .03), leather, [1.19, .68, s * .2], [0, 0, .22]));
    g.add(mesh(rbox(.42, .08, .07, .03), leather, [1.44, .46, s * .2], [0, 0, .12]));
  }
  g.add(mesh(new THREE.TorusGeometry(.15, .016, 8, 32), leather, [1.62, .82, 0], [0, Math.PI / 2, 0]));
  g.add(mesh(new THREE.CylinderGeometry(.018, .018, .2), alu, [1.7, .8, 0], [0, 0, Math.PI / 2 - .2]));

  // Battery box with clear lid; the Raspberry Pi sits in it
  g.add(mesh(rbox(.44, .1, .5, .01), std(0x23262d, .6), [.84, .35, 0]));
  g.add(mesh(new THREE.BoxGeometry(.2, .012, .14), std(0x14824a, .5), [.84, .41, .14]));
  g.add(mesh(new THREE.BoxGeometry(.05, .02, .05), glow(0x2dd4bf, 2.2), [.84, .425, .14]));
  for (const z of [-.16, -.1, -.04])
    g.add(mesh(new THREE.BoxGeometry(.34, .02, .02), orange, [.84, .41, z]));
  g.add(mesh(new THREE.BoxGeometry(.44, .05, .5), glass, [.84, .435, 0]));

  // Motor: finned aluminium cylinder lying across the car
  g.add(mesh(new THREE.CylinderGeometry(.125, .125, .34, 32), alu, [.46, .52, 0], [Math.PI / 2, 0, 0]));
  for (let i = 0; i < 9; i++)
    g.add(mesh(new THREE.CylinderGeometry(.136, .136, .012, 32), alu, [.46, .52, -.14 + i * .035], [Math.PI / 2, 0, 0]));
  both([[.46, .58, .18], [.6, .56, .22], [.7, .42, .18]], .014, orange, true);
  // Orange HV conduit below the floor rail, and rear swingarm
  tube([[1.95, .22, .44], [1.2, .215, .45], [.7, .24, .43], [.57, .3, .44], [.62, .36, .42]], .03, orange, true);
  both([[.45, .36, .3], [0, .3, .16]], .026);
  // Coil-over
  g.add(mesh(new THREE.CylinderGeometry(.014, .014, .4), alu, [.28, .7, 0], [0, 0, .25]));
  const coil = [];
  for (let i = 0; i <= 90; i++) {
    const u = i / 90, a = u * TAU * 7;
    coil.push(new THREE.Vector3(.33 - u * .1 + Math.cos(a) * .042, .57 + u * .26, Math.sin(a) * .042));
  }
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 260, .009, 6), alu));

  // Black tail panels beside the rear wheel
  const fin = new THREE.Shape();
  fin.moveTo(.25, .84); fin.lineTo(-.2, .88);
  fin.bezierCurveTo(-.36, .86, -.34, .62, -.1, .58); fin.lineTo(.24, .55); fin.closePath();
  for (const s of [1, -1])
    g.add(mesh(new THREE.ExtrudeGeometry(fin, { depth: .008, bevelEnabled: false }), black, [0, 0, s * .27]));

  // Front fenders, indicators, headlights, mirrors, tail light, wishbones
  for (const s of [1, -1]) {
    const f = [], pts = [[2.62, .63], [2.45, .68], [2.2, .675], [1.95, .6], [1.72, .47]];
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]];
      const w = (j) => [.4, .86, .88, .84, .56][j];
      f.push([[...a, s * .42], [...a, s * w(i - 1)], [...b, s * w(i)], [...b, s * .44]]);
    }
    panel(f);
    const ind = mesh(new THREE.SphereGeometry(.04, 16, 12), amber, [2.6, .66, s * .42]);
    ind.scale.set(1.6, .7, .8); g.add(ind);
    g.add(mesh(new THREE.CylinderGeometry(.07, .06, .07, 24), black, [2.68, .48, s * .47], [0, 0, Math.PI / 2]));
    g.add(mesh(new THREE.CircleGeometry(.06, 24), glow(0xfff3d6, 1.3), [2.717, .48, s * .47], [0, Math.PI / 2, 0]));
    g.add(mesh(new THREE.CylinderGeometry(.075, .075, .02, 24), alu, [1.9, 1.13, s * .36], [0, 0, Math.PI / 2]));
    tube([[2.4, .36, s * .4], [2.3, .28, s * .68]], .016, black);
    tube([[2.1, .34, s * .4], [2.3, .28, s * .68]], .016, black);
    tube([[2.3, .5, s * .42], [2.3, .4, s * .68]], .016, black);
  }
  g.add(mesh(rbox(.04, .08, .16, .01), glow(0xff2020, 1), [-.36, .84, 0]));

  // Wheels: two front, one rear
  const wheels = [];
  const wheel = (x, z) => {
    const w = new THREE.Group();
    const R = .3, W = .105;
    const prof = [[.195, -W], [.265, -W], [.292, -W * .8], [R, -W * .5], [R, W * .5], [.292, W * .8], [.265, W], [.195, W], [.195, -W]]
      .map(([a, b]) => new THREE.Vector2(a, b));
    w.add(mesh(new THREE.LatheGeometry(prof, 56), rubber, [0, 0, 0], [Math.PI / 2, 0, 0]));
    for (const k of [-.055, 0, .055]) w.add(mesh(new THREE.TorusGeometry(R, .004, 4, 56), std(0x050506, 1), [0, 0, k]));
    w.add(mesh(new THREE.CylinderGeometry(.2, .2, .16, 48, 1, true), std(0xb6bcc4, .3, .95, { side: THREE.DoubleSide }), [0, 0, 0], [Math.PI / 2, 0, 0]));
    for (const s of [1, -1]) {
      w.add(mesh(new THREE.TorusGeometry(.196, .009, 8, 48), alu, [0, 0, s * .1]));
      w.add(mesh(new THREE.CylinderGeometry(.19, .19, .008, 48), alu, [0, 0, s * .06], [Math.PI / 2, 0, 0]));
      w.add(mesh(new THREE.CylinderGeometry(.035, .045, .06, 20), alu, [0, 0, s * .085], [Math.PI / 2, 0, 0]));
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * TAU;
        w.add(mesh(new THREE.CylinderGeometry(.013, .013, .03, 8), std(0x50555c, .4, .9), [Math.cos(a) * .085, Math.sin(a) * .085, s * .07], [Math.PI / 2, 0, 0]));
      }
      for (let i = 0; i < 20; i++) {
        const a = i / 20 * TAU;
        w.add(mesh(new THREE.SphereGeometry(.007, 6, 5), std(0x50555c, .4, .9), [Math.cos(a) * .165, Math.sin(a) * .165, s * .066]));
      }
    }
    w.position.set(x, R, z);
    wheels.push(w); g.add(w);
  };
  wheel(2.3, .74); wheel(2.3, -.74); wheel(0, 0);

  // Throttle signal: teal pulses from the Pi to the motor
  const wire = new THREE.CatmullRomCurve3([[.84, .48, .14], [.74, .6, .2], [.58, .7, .16], [.46, .67, .06]].map(V));
  g.add(mesh(new THREE.TubeGeometry(wire, 24, .006, 6), glow(0x2dd4bf, .7)));
  const dots = [0, 1, 2].map(() => { const d = mesh(new THREE.SphereGeometry(.022, 10, 8), glow(0x2dd4bf, 3)); g.add(d); return d; });

  const root = new THREE.Group();
  g.position.x = -1.22;
  root.add(g);
  root.scale.setScalar(.98);
  return { group: root, drives: true, update(t, p, spin) {
    for (const w of wheels) w.rotation.z = -(t * 3 + spin * 5) * TAU;
    dots.forEach((d, i) => d.position.copy(wire.getPoint((t * 10 + i / 3) % 1)));
  } };
}

/* ---------- OrbitTerp: class blocks shuffling into a week, inside an orbit */
export function makeSchedule() {
  const g = new THREE.Group();
  const W = 1.9, H = 1.3, cols = 5, rows = 6, cw = W / cols, rh = H / rows;
  const board = new THREE.Group();
  board.position.y = .98;
  g.add(board);
  board.add(mesh(rbox(W + .14, H + .3, .07, .03), std(0x1a2230, .55, .2), [0, .06, 0]));
  board.add(mesh(new THREE.PlaneGeometry(W + .04, .13), new THREE.MeshBasicMaterial({
    map: canvasTexture(1024, 70, (c, w, h) => {
      c.fillStyle = '#1a2230'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#c9d4e2'; c.font = '600 46px -apple-system, Helvetica'; c.textAlign = 'center'; c.textBaseline = 'middle';
      ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].forEach((d, i) => c.fillText(d, w * (i + .5) / 5, h / 2));
    }) }), [0, H / 2 + .1, .037]));
  const line = std(0x3b4a60, .8);
  for (let i = 0; i <= cols; i++) board.add(mesh(new THREE.BoxGeometry(.008, H, .008), line, [-W / 2 + i * cw, 0, .038]));
  for (let i = 0; i <= rows; i++) board.add(mesh(new THREE.BoxGeometry(W, .008, .008), line, [0, -H / 2 + i * rh, .038]));

  // [final col, final row, height in rows, colour, shuffled col, shuffled row]
  const B = [
    [0, 0, 1, 0x2dd4bf, 1, 4], [2, 0, 1, 0x2dd4bf, 3, 0], [4, 0, 1, 0x2dd4bf, 0, 2],
    [1, 1, 2, 0xf59e0b, 2, 3], [3, 1, 2, 0xf59e0b, 4, 1],
    [0, 2, 1, 0xe0364c, 3, 5], [2, 2, 1, 0xe0364c, 0, 0], [4, 2, 1, 0xe0364c, 1, 2],
    [1, 4, 1, 0x6d8dff, 4, 4], [3, 4, 1, 0x6d8dff, 2, 1], [2, 4, 1, 0x6d8dff, 0, 5],
  ];
  const at = (c, r, h) => [-W / 2 + (c + .5) * cw, H / 2 - (r + h / 2) * rh];
  const blocks = B.map(([c, r, h, color, c2, r2]) => {
    const m = mesh(rbox(cw - .045, h * rh - .04, .1, .025), std(color, .38, .05));
    board.add(m);
    return { m, a: at(c, r, h), b: at(c2, r2, h) };
  });
  // Stand
  g.add(mesh(rbox(.1, .22, .08, .02), std(0x2a3444, .5, .4), [0, .13, 0]));
  g.add(mesh(new THREE.CylinderGeometry(.42, .46, .05, 40), std(0x2a3444, .5, .4), [0, .025, 0]));
  // Qubits on two tilted orbits
  const orbits = [[1.0, .42], [-.9, -.5]].map(([tiltX, tiltZ], i) => {
    const o = new THREE.Group();
    o.position.y = 1.02; o.rotation.set(Math.PI / 2 + tiltX * .38, tiltZ * .6, 0);
    o.add(mesh(new THREE.TorusGeometry(1.34, .009, 8, 120), glow(i ? 0xf59e0b : 0x2dd4bf, .8)));
    const q = [0, 1].map(() => { const s = mesh(new THREE.SphereGeometry(.055, 20, 16), glow(i ? 0xf59e0b : 0x2dd4bf, 1.5)); o.add(s); return s; });
    g.add(o);
    return q;
  });
  return { group: g, update(t, p) {
    // p: this object's own clock, 0 = centred at the front, range -0.5..0.5
    blocks.forEach(({ m, a, b }, i) => {
      const settle = THREE.MathUtils.smootherstep(p, -.105 + i * .009, -.045 + i * .009);
      const reset = THREE.MathUtils.smootherstep(p, .3 + i * .008, .38 + i * .008);
      const k = settle * (1 - reset);
      m.position.set(b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * k, .09 + Math.sin(k * Math.PI) * (.2 + i * .035));
    });
    orbits.forEach((q, i) => q.forEach((s, j) => {
      const a = (t * 4 * (i ? -1 : 1) + j / 2 + i * .2) * TAU;
      s.position.set(Math.cos(a) * 1.34, Math.sin(a) * 1.34, 0);
    }));
  } };
}

/* ---------- Home Board: wall display, Raspberry Pi on its back, smart bulb */
export function makeBoard() {
  const g = new THREE.Group();
  const tilt = new THREE.Group();
  tilt.position.set(-.18, .86, 0); tilt.rotation.x = -.1;
  g.add(tilt);
  const W = 1.95, H = 1.15;
  tilt.add(mesh(rbox(W + .12, H + .12, .09, .04), std(0x191c22, .35, .5)));
  const rr = (c, x, y, w, h, r, f) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const tex = canvasTexture(1400, 826, (c, w, h) => {
    const F = '-apple-system, Helvetica, Arial';
    c.fillStyle = '#101a2c'; c.fillRect(0, 0, w, h);
    const text = (s, x, y, size, col, weight = 600, al = 'left') => {
      c.font = `${weight} ${size}px ${F}`; c.fillStyle = col; c.textAlign = al; c.fillText(s, x, y); };
    text('7:42', 50, 150, 138, '#ffffff', 700);
    // calendar
    rr(c, 50, 200, 760, 576, 34, '#1c2a44');
    text('This week', 90, 268, 44, '#dbe6f5');
    const cols = ['#2dd4bf', '#f59e0b', '#6d8dff', '#f0568a'];
    [[0, 0, 2], [1, 1, 1], [2, 0, 1], [2, 2, 2], [3, 1, 2], [4, 0, 1], [4, 3, 1], [0, 3, 1], [1, 3, 1]].forEach(([x, y, n], i) =>
      rr(c, 90 + x * 138, 305 + y * 110, 124, n * 110 - 14, 16, cols[i % 4]));
    // score
    rr(c, 840, 50, 510, 300, 34, '#175c43');
    text('LIVE', 1095, 112, 38, '#a7f3d0', 700, 'center');
    text('2 – 1', 1095, 262, 132, '#ffffff', 700, 'center');
    // grocery list
    rr(c, 840, 380, 510, 396, 34, '#1c2a44');
    text('Groceries', 882, 450, 44, '#dbe6f5');
    ['Milk', 'Eggs', 'Coffee'].forEach((s, i) => {
      rr(c, 882, 490 + i * 88, 48, 48, 12, i < 2 ? '#2dd4bf' : '#3b4c6b');
      text(s, 956, 530 + i * 88, 46, i < 2 ? '#8497b3' : '#ffffff'); });
  });
  tilt.add(mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), [0, 0, .0465]));
  // Pi on the back
  tilt.add(mesh(rbox(.56, .38, .03, .01), std(0x14824a, .5), [.1, 0, -.08]));
  tilt.add(mesh(new THREE.BoxGeometry(.1, .1, .03), std(0x9aa0a8, .3, .8), [.08, .02, -.105]));
  for (const y of [-.12, 0, .12]) tilt.add(mesh(new THREE.BoxGeometry(.12, .09, .09), std(0xc4c9cf, .3, .9), [.34, y, -.13]));
  // Feet
  for (const s of [1, -1]) g.add(mesh(rbox(.1, .3, .5, .03), std(0x2a2f38, .5, .4), [-.18 + s * .6, .15, 0]));

  // Bulb on a little lamp base
  const lamp = new THREE.Group(); lamp.position.set(1.2, 0, .25); g.add(lamp);
  lamp.add(mesh(new THREE.CylinderGeometry(.17, .2, .06, 32), std(0x2a2f38, .5, .4), [0, .03, 0]));
  lamp.add(mesh(new THREE.CylinderGeometry(.03, .03, .34, 16), std(0x2a2f38, .5, .4), [0, .2, 0]));
  lamp.add(mesh(new THREE.CylinderGeometry(.075, .065, .13, 24), std(0xb8bec6, .3, .9), [0, .41, 0]));
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff1d0, roughness: .25, emissive: 0xffb443, emissiveIntensity: 0 });
  lamp.add(mesh(new THREE.SphereGeometry(.18, 40, 28), bulbMat, [0, .68, 0]));
  lamp.add(mesh(new THREE.CylinderGeometry(.15, .07, .14, 36, 1, true), bulbMat, [0, .52, 0]));
  const light = new THREE.PointLight(0xffb443, 0, 4, 1.6); light.position.set(0, .7, .2); lamp.add(light);
  return { group: g, update(t, p) {
    const on = THREE.MathUtils.smoothstep(p, -.055, -.035) * (1 - THREE.MathUtils.smoothstep(p, .2, .25));
    bulbMat.emissiveIntensity = on * 1.5; light.intensity = on * 5;
  } };
}

/* ---------- World Cup: ball turning over a pitch, win-probability bars behind */
export function makeBall() {
  const g = new THREE.Group();
  // Truncated icosahedron panels: whichever face plane a direction hits first
  const P = (1 + Math.sqrt(5)) / 2, pent = [], hex = [];
  for (const a of [-1, 1]) for (const b of [-P, P]) pent.push([0, a, b], [a, b, 0], [b, 0, a]);
  const ico = pent.map((p) => V(p).normalize());
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++)
    if (ico[i].dot(ico[j]) > .4 && ico[j].dot(ico[k]) > .4 && ico[i].dot(ico[k]) > .4)
      hex.push(ico[i].clone().add(ico[j]).add(ico[k]).normalize());
  const faces = [...ico.map((n) => [n, 2.3274, 1]), ...hex.map((n) => [n, 2.2673, 0])];
  const TW = 1536, TH = 768;
  const colour = document.createElement('canvas'), bump = document.createElement('canvas');
  for (const c of [colour, bump]) { c.width = TW; c.height = TH; }
  const cc = colour.getContext('2d'), bc = bump.getContext('2d');
  const ci = cc.createImageData(TW, TH), bi = bc.createImageData(TW, TH);
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
    const ph = x / TW * TAU, th = y / TH * Math.PI;
    const dx = -Math.cos(ph) * Math.sin(th), dy = Math.cos(th), dz = Math.sin(ph) * Math.sin(th);
    let a = -9, b = -9, isP = 0;
    for (const [n, d, pf] of faces) {
      const v = (n.x * dx + n.y * dy + n.z * dz) / d;
      if (v > a) { b = a; a = v; isP = pf; } else if (v > b) b = v;
    }
    const e = Math.min(1, (a - b) / .012), o = (y * TW + x) * 4;
    const base = isP ? [24, 27, 34] : [240, 243, 246], seam = [70, 76, 86];
    for (let k = 0; k < 3; k++) { ci.data[o + k] = seam[k] + (base[k] - seam[k]) * e; bi.data[o + k] = 255 * Math.sqrt(Math.min(1, (a - b) / .03)); }
    ci.data[o + 3] = bi.data[o + 3] = 255;
  }
  cc.putImageData(ci, 0, 0); bc.putImageData(bi, 0, 0);
  const map = new THREE.CanvasTexture(colour); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const ball = mesh(new THREE.SphereGeometry(.5, 72, 48),
    new THREE.MeshPhysicalMaterial({ map, bumpMap: new THREE.CanvasTexture(bump), bumpScale: 1.2, roughness: .42, clearcoat: .5, clearcoatRoughness: .3 }));
  const axis = new THREE.Group(); axis.rotation.z = .35; axis.position.y = .98; axis.add(ball); g.add(axis);

  const pitch = canvasTexture(1024, 640, (c, w, h) => {
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#1f8a4c' : '#24995a'; c.fillRect(i * w / 8, 0, w / 8, h); }
    c.strokeStyle = '#e9fff2'; c.lineWidth = 8;
    c.strokeRect(34, 34, w - 68, h - 68);
    c.beginPath(); c.moveTo(w / 2, 34); c.lineTo(w / 2, h - 34); c.stroke();
    c.beginPath(); c.arc(w / 2, h / 2, 92, 0, TAU); c.stroke();
    for (const x of [34, w - 34 - 140]) c.strokeRect(x, h / 2 - 150, 140, 300);
  });
  g.add(mesh(rbox(2.5, .1, 1.56, .04), std(0x1d4030, .8), [0, .05, 0]));
  g.add(mesh(new THREE.PlaneGeometry(2.42, 1.48), new THREE.MeshStandardMaterial({ map: pitch, roughness: .9 }), [0, .102, 0], [-Math.PI / 2, 0, 0]));
  // Goals
  const white = std(0xf2f5f7, .4);
  for (const s of [1, -1]) {
    const x = s * 1.14;
    for (const z of [-.22, .22]) g.add(mesh(new THREE.CylinderGeometry(.014, .014, .26, 10), white, [x, .23, z]));
    g.add(mesh(new THREE.CylinderGeometry(.014, .014, .468, 10), white, [x, .36, 0], [Math.PI / 2, 0, 0]));
  }
  // Win-probability bars along the far touchline
  const bars = [.42, 1, .6, .35, .5, .72, .3].map((h, i) => {
    const m = mesh(new THREE.BoxGeometry(.17, 1, .12), h === 1 ? std(0xf59e0b, .35, .1, { emissive: 0xf59e0b, emissiveIntensity: .25 }) : std(0x2dd4bf, .4, .1));
    m.position.set(-.96 + i * .32, 0, -.62); g.add(m);
    return { m, h: h * 1.35 };
  });
  return { group: g, update(t, p) {
    ball.rotation.y = t * TAU * 3;
    axis.position.y = 1 + Math.abs(Math.sin(t * TAU * 4)) * .1;
    bars.forEach(({ m, h }, i) => {
      const k = THREE.MathUtils.smootherstep(p, -.11 + i * .008, -.04 + i * .008) * (1 - THREE.MathUtils.smootherstep(p, .25, .35));
      m.scale.y = h * (.12 + .88 * k); m.position.y = .1 + m.scale.y / 2;
    });
  } };
}
