/* Hangang Field: a ballpark on the Han river. Home plate at the origin, centre
   field toward +z, right field toward -x. The page opens on aerial photographs shot
   from this model's own cameras and laid back onto it, so the photo itself turns. */
import * as THREE from 'three';
import { photoPage, stood } from './venue/page.js';
import { sweep, cap, outline } from './venue/shell.js';

const V2 = THREE.Vector2, V3 = THREE.Vector3;
const S = Math.SQRT1_2;
const U1 = new V2(-S, S), U3 = new V2(S, S);      // first- and third-base lines
const N1 = new V2(-S, -S), N3 = new V2(S, -S);    // foul side of each line
const fenceR = (a) => 98 + 24 * Math.cos(2 * a);   // 98 m down the lines, 122 m to centre
const MOUND = new V2(0, 18.44);
const LOWER = { d0: 0, rows: 26, tread: 0.85, rise: 0.42, h0: 1.3, drop: 1.3, wall: 2.6 };
const UPPER = { d0: 27.2, rows: 18, tread: 0.92, rise: 0.6, h0: 19.8, drop: 4.2, wall: 2.8, from: 0.137, to: 0.863, roof: { depth: 6.5, rise: 2.2 } };
const out01 = (a) => { const k = Math.min(Math.max((Math.abs(a - 0.5) - 0.02) / 0.14, 0), 1); return k * k * (3 - 2 * k); }; // 0 behind home, 1 along the sides
UPPER.edge = () => 0; UPPER.foot = (a) => -1 + 4.6 * out01(a); // the outer wall leans as in the photographs
const BLEACH = { d0: 0.6, rows: 16, tread: 0.82, rise: 0.5, h0: 3.6, drop: 3.6, wall: 5.4, back: 6.4 };
const SHELL = []; // what the photographs are laid on
/* a stand: its shell for the photographs, and in the model its outer wall and closed ends */
function dress(ctx, f, t) {
  const o = outline(t), a = t.from ?? 0, b = t.to ?? 1;
  SHELL.push(...o.faces.map((p) => sweep(f, p, a, b)), cap(f, a, o.end), cap(f, b, o.end));
  for (const g of [cap(f, a, o.end), cap(f, b, o.end), ...(o.wall ? [sweep(f, o.wall, a, b)] : [])]) { const m = new THREE.Mesh(g, ctx.M.concrete); m.castShadow = m.receiveShadow = true; ctx.group.add(m); }
}

function zone(x, deck) { // x: 0 at the right-field pole, 1 at the left-field pole
  const c = Math.abs(x - 0.5);
  if (c < 0.11) return { zone: deck ? 'Upper deck behind home' : 'Behind home plate', price: deck ? 34 : 68 };
  if (c < 0.27) return { zone: `${deck ? 'Upper deck, f' : 'F'}irst-base side`.replace(...(x < 0.5 ? ['', ''] : deck ? ['first', 'third'] : ['First', 'Third'])), price: deck ? 26 : 48 };
  return { zone: `${x < 0.5 ? 'Right' : 'Left'}-field line`, price: 30 };
}
function specs(n, first, from, to, deck) {
  return Array.from({ length: n }, (_, k) => ({ code: String(first + k), ...zone(from + ((k + 0.5) / n) * (to - from), deck) }));
}

/* ---------- the field, painted on a canvas in world metres ---------- */
function paintField(g, toPx, pxPerM, R) {
  const P = (x, z) => toPx(x, z);
  const path = (pts) => { g.beginPath(); pts.forEach(([x, z], i) => { const [a, b] = P(x, z); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); };
  const circle = (x, z, r) => { const [a, b] = P(x, z); g.beginPath(); g.arc(a, b, r * pxPerM, 0, Math.PI * 2); };
  const W = g.canvas.width, H = g.canvas.height;
  // grass with a crosshatch mow
  g.fillStyle = '#2f5a2a'; g.fillRect(0, 0, W, H);
  const [cx, cy] = P(0, 0), w = 7.5 * pxPerM;
  for (const rot of [Math.PI / 4, -Math.PI / 4]) {
    g.save(); g.translate(cx, cy); g.rotate(rot); g.fillStyle = 'rgba(255,255,255,0.045)';
    for (let k = -80; k < 80; k += 2) g.fillRect(k * w, -W * 2, w, W * 4);
    g.restore();
  }
  // speckle
  for (let i = 0; i < W * H * 0.012; i++) {
    const x = R() * W, y = R() * H, l = R();
    g.fillStyle = l < 0.5 ? `rgba(16,36,14,${0.25 * R()})` : `rgba(140,180,90,${0.12 * R()})`;
    g.fillRect(x, y, 1.6, 1.6);
  }
  // outside the playing field: the dark plaza (the stands cover most of it)
  g.save(); g.beginPath();
  const edge = [];
  for (let i = 0; i <= 40; i++) { const a = -Math.PI / 4 + (i / 40) * (Math.PI / 2), r = fenceR(a) + 1.5; edge.push([Math.sin(a) * r, Math.cos(a) * r]); }
  edge.push([U3.x * 100 + N3.x * 17.5, U3.y * 100 + N3.y * 17.5]);
  for (let i = 0; i <= 20; i++) { const a = Math.PI * 0.75 + (i / 20) * (Math.PI / 2); edge.push([Math.sin(a) * 17.5, Math.cos(a) * 17.5]); }
  edge.push([U1.x * 100 + N1.x * 17.5, U1.y * 100 + N1.y * 17.5]);
  g.rect(0, 0, W, H); edge.forEach(([x, z], i) => { const [a, b] = P(x, z); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath();
  g.fillStyle = '#121417'; g.fill('evenodd'); g.restore();
  const dirt = (fill = true) => { g.fillStyle = '#9a6a45'; if (fill) g.fill(); };
  // warning track inside the fence
  g.beginPath();
  for (let i = 0; i <= 60; i++) { const a = -Math.PI / 4 + (i / 60) * (Math.PI / 2); const r = fenceR(a); const [x, y] = P(Math.sin(a) * r, Math.cos(a) * r); i ? g.lineTo(x, y) : g.moveTo(x, y); }
  for (let i = 60; i >= 0; i--) { const a = -Math.PI / 4 + (i / 60) * (Math.PI / 2); const r = fenceR(a) - 4.6; const [x, y] = P(Math.sin(a) * r, Math.cos(a) * r); g.lineTo(x, y); }
  g.closePath(); dirt();
  // infield dirt: the arc around the mound, kept inside the foul lines
  g.save(); path([[0, -1.5], [-90, 88.5], [90, 88.5]]); g.clip();
  circle(MOUND.x, MOUND.y, 28.96); dirt(); g.restore();
  // infield grass, inside the base paths
  const b1 = [-19.4 + 1.3, 19.4], b2 = [0, 38.8 - 1.9], b3 = [19.4 - 1.3, 19.4], h = [0, 1.9];
  g.fillStyle = '#336128'; path([h, b1, b2, b3]); g.fill();
  // cut-outs at the bases, home circle, mound
  for (const [x, z] of [[-19.4, 19.4], [0, 38.8], [19.4, 19.4]]) { circle(x, z, 2.9); dirt(); }
  circle(0, 0, 3.96); dirt(); circle(MOUND.x, MOUND.y, 2.74); g.fillStyle = '#a5714a'; g.fill();
  // dirt grain
  g.save(); path([[0, -6], [-60, 52], [0, 80], [60, 52]]); g.clip();
  for (let i = 0; i < 9000 * (pxPerM / 7); i++) { const [x, y] = P((R() - 0.5) * 70, R() * 64 - 5); g.fillStyle = `rgba(${R() < 0.5 ? '60,36,20' : '200,160,120'},${0.18 * R()})`; g.fillRect(x, y, 1.4, 1.4); }
  g.restore();
  // chalk
  const lw = Math.max(0.1 * pxPerM, 1.6);
  g.strokeStyle = 'rgba(245,245,240,0.95)'; g.lineWidth = lw;
  for (const u of [U1, U3]) { const [a, b] = P(0, 0), r = fenceR(Math.PI / 4); const [c, d] = P(u.x * r, u.y * r); g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
  for (const sx of [-1, 1]) { path([[sx * 0.45, -0.9], [sx * 1.67, -0.9], [sx * 1.67, 0.9], [sx * 0.45, 0.9]]); g.stroke(); }
  path([[-0.55, -0.9], [0.55, -0.9], [0.55, -3.2], [-0.55, -3.2]]); g.stroke();
  for (const sx of [-1, 1]) { circle(sx * 11, -5.5, 1.5); g.stroke(); }
  // bases, plate, rubber
  g.fillStyle = '#f4f4f0';
  for (const [x, z] of [[-19.4, 19.4], [0, 38.8], [19.4, 19.4]]) { path([[x, z - 0.27], [x + 0.27, z], [x, z + 0.27], [x - 0.27, z]]); g.fill(); }
  path([[-0.22, 0.22], [0.22, 0.22], [0.22, 0], [0, -0.22], [-0.22, 0]]); g.fill();
  path([[-0.3, 18.44 - 0.08], [0.3, 18.44 - 0.08], [0.3, 18.44 + 0.08], [-0.3, 18.44 + 0.08]]); g.fill();
}
function fieldTexture(renderer, size, x0, z0, span, seed) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); const k = size / span;
  paintField(g, (x, z) => [(x - x0) * k, (z - z0) * k], k, seedRand(seed));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
function seedRand(s) { return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

/* ---------- scoreboard ---------- */
function scoreboard(ctx) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 768;
  const g = c.getContext('2d');
  g.fillStyle = '#050607'; g.fillRect(0, 0, 2048, 768);
  g.fillStyle = '#f2b45a'; g.font = '800 120px Archivo, sans-serif'; g.fillText('HANGANG FIELD', 70, 160);
  g.fillStyle = '#e9ecef'; g.font = '600 64px Archivo, sans-serif'; g.fillText('Otters vs Harbor, tonight 6:30 pm', 74, 250);
  g.font = '600 56px "IBM Plex Mono", monospace';
  const cols = ['', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'R', 'H', 'E'];
  cols.forEach((t, i) => { g.fillStyle = '#8f96a0'; g.fillText(t, 520 + i * 112, 380); });
  [['HARBOR', ['0', '0', '', '', '', '', '', '', '', '0', '1', '0']], ['OTTERS', ['0', '', '', '', '', '', '', '', '', '0', '0', '0']]].forEach(([n, r], j) => {
    g.fillStyle = '#e9ecef'; g.fillText(n, 74, 480 + j * 110);
    r.forEach((t, i) => { g.fillStyle = i >= 9 ? '#f2b45a' : '#e9ecef'; g.fillText(t, 632 + i * 112, 480 + j * 110); });
  });
  g.fillStyle = 'rgba(0,0,0,0.38)'; for (let i = 0; i < 2048; i += 5) g.fillRect(i, 0, 1.4, 768); for (let j = 0; j < 768; j += 5) g.fillRect(0, j, 2048, 1.4);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const board = new THREE.Group();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(40, 15), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  face.material.color.setScalar(1.5); face.position.set(0, 24, 0.31);
  const back = new THREE.Mesh(new THREE.BoxGeometry(42, 17, 0.6), ctx.M.roof); back.position.set(0, 24, 0);
  board.add(face, back);
  for (const x of [-14, 14]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 16, 1.4), ctx.M.roof); leg.position.set(x, 8, -0.4); board.add(leg); }
  board.position.set(0, 0, 142); board.rotation.y = Math.PI;
  board.traverse((o) => { o.castShadow = true; });
  ctx.group.add(board);
}

function build(ctx) {
  const { P, group, out, M, renderer, lite } = ctx;
  /* field */
  const big = fieldTexture(renderer, lite ? 2048 : 4096, -150, -40, 300, 5);
  const field = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2).translate(0, 0, 110), new THREE.MeshStandardMaterial({ map: big, roughness: 0.92 }));
  field.receiveShadow = true; group.add(field);
  const fine = fieldTexture(renderer, 2048, -36, -14, 72, 9);
  const infield = new THREE.Mesh(new THREE.PlaneGeometry(72, 72).rotateX(-Math.PI / 2).translate(0, 0.015, 22), new THREE.MeshStandardMaterial({ map: fine, roughness: 0.9 }));
  infield.receiveShadow = true; group.add(infield);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(1600, 64).rotateX(-Math.PI / 2).translate(0, -0.05, 0), new THREE.MeshStandardMaterial({ color: '#3a3336', roughness: 0.95 }));
  plaza.receiveShadow = true; group.add(plaza);
  const mound = new THREE.Mesh(new THREE.SphereGeometry(2.74, 32, 8, 0, Math.PI * 2, 0, 0.32).scale(1, 0.55, 1).translate(0, -2.45, 18.44), new THREE.MeshStandardMaterial({ color: '#9f6c46', roughness: 0.95 }));
  mound.receiveShadow = true; group.add(mound);

  /* grandstand: down the right-field line, round behind home, up the left-field line */
  const raw = [];
  const line = (u, n, a, b) => { for (let i = 0; i <= 20; i++) { const s = a + ((b - a) * i) / 20; raw.push(new V2(u.x * s + n.x * 17, u.y * s + n.y * 17)); } };
  line(U1, N1, 100, 0);
  raw.push(...P.arc(0, 0, 17, -Math.PI * 0.75, -Math.PI * 1.25, 40).slice(1, -1));
  line(U3, N3, 0, 100);
  const stand = P.frame(raw, { center: new V2(0, 40) });
  const fascia = 'LOWER DECK FROM $30      HANGANG OTTERS VS INCHEON HARBOR      TONIGHT 6:30 PM      UPPER DECK FROM $22      ';
  P.tier(stand, { name: 'Lower deck', ...LOWER, sections: specs(26, 101, 0, 1, false), ribbon: { height: 0.85, text: fascia } }, out);
  P.tier(stand, { name: 'Upper deck', ...UPPER, sections: specs(16, 201, UPPER.from, UPPER.to, true), ribbon: { height: 1.3, text: fascia } }, out);
  dress(ctx, stand, LOWER); dress(ctx, stand, UPPER);
  SHELL.push(sweep(stand, [[22.4, 13.4], [27, 13.4]], UPPER.from, UPPER.to)); // the walkway between the decks

  /* outfield wall and bleachers */
  const fencePts = [];
  for (let i = 0; i <= 90; i++) { const a = -Math.PI / 4 + (i / 90) * (Math.PI / 2), r = fenceR(a); fencePts.push(new V3(Math.sin(a) * r, 0, Math.cos(a) * r)); }
  SHELL.push(sweep(P.frame(fencePts.map((p) => new V2(p.x, p.z)), { center: new V2(0, 0) }), [[0, 0], [0, 3], [0.4, 3], [0.4, 0]]));
  const fl = [0]; for (let i = 1; i < fencePts.length; i++) fl.push(fl[i - 1] + fencePts[i].distanceTo(fencePts[i - 1]));
  const fc = document.createElement('canvas'); fc.width = 4096; fc.height = 128; const fg = fc.getContext('2d');
  fg.fillStyle = '#17301f'; fg.fillRect(0, 0, 4096, 128); fg.fillStyle = '#e8c24a'; fg.fillRect(0, 0, 4096, 9);
  fg.fillStyle = '#f2f0e6'; fg.font = '800 84px Archivo, sans-serif'; fg.textAlign = 'center';
  const L = fl[fl.length - 1];
  for (const [a, label] of [[-Math.PI / 4, '98'], [-Math.PI / 8, '113'], [0, '122'], [Math.PI / 8, '113'], [Math.PI / 4, '98']]) {
    const i = Math.round(((a + Math.PI / 4) / (Math.PI / 2)) * 90); const x = (fl[i] / L) * 4096;
    fg.save(); fg.translate(Math.min(Math.max(x, 70), 4026), 84); fg.scale(0.55, 1); fg.fillText(label, 0, 0); fg.restore();
  }
  const ftex = new THREE.CanvasTexture(fc); ftex.colorSpace = THREE.SRGBColorSpace; ftex.anisotropy = 8;
  const fpos = [], fuv = [], fidx = [];
  fencePts.forEach((p, i) => { fpos.push(p.x, 0, p.z, p.x, 3, p.z); fuv.push(1 - fl[i] / L, 0, 1 - fl[i] / L, 1); if (i) { const o = i * 2; fidx.push(o - 2, o - 1, o, o - 1, o + 1, o); } });
  const fgeo = new THREE.BufferGeometry(); fgeo.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3)); fgeo.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2)); fgeo.setIndex(fidx); fgeo.computeVertexNormals();
  const fence = new THREE.Mesh(fgeo, new THREE.MeshStandardMaterial({ map: ftex, roughness: 0.85, side: THREE.DoubleSide })); fence.receiveShadow = true; group.add(fence);
  for (const a of [-Math.PI / 4, Math.PI / 4]) {
    const r = fenceR(a), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 26, 10).translate(0, 13, 0), new THREE.MeshStandardMaterial({ color: '#f2c335', roughness: 0.5 }));
    pole.position.set(Math.sin(a) * (r + 0.6), 0, Math.cos(a) * (r + 0.6)); pole.castShadow = true; group.add(pole);
  }
  const bleach = (a0, a1, first, side) => {
    const pts = []; for (let i = 0; i <= 30; i++) { const a = a0 + ((a1 - a0) * i) / 30, r = fenceR(a) + 1.2; pts.push(new V2(Math.sin(a) * r, Math.cos(a) * r)); }
    const f = P.frame(pts, { center: new V2(0, 0) }), out1 = new V2(Math.sign(a0 + a1) * 0.98, 0.2), flip = Math.abs(a0) > Math.abs(a1);
    f.n.forEach((n, i) => { const u = flip ? 1 - i / (f.N - 1) : i / (f.N - 1), k = Math.max(0, (u - 0.3) / 0.7); n.lerp(out1, k * k * (3 - 2 * k)).normalize(); }); // the pole end is cut square to the street
    P.tier(f, { name: `${side} bleachers`, ...BLEACH, zone: `${side}-field bleachers`, price: 18, sections: Array.from({ length: 5 }, (_, k) => ({ code: String(first + k), zone: `${side}-field bleachers`, price: 18 })), ribbon: { height: 0.6, text: 'BLEACHERS FROM $18      HANGANG FIELD      ' } }, out);
    dress(ctx, f, BLEACH);
  };
  bleach(-Math.PI / 4 + 0.02, -0.17, 161, 'Right');
  bleach(0.17, Math.PI / 4 - 0.02, 151, 'Left');
  const eye = new THREE.Mesh(new THREE.BoxGeometry(34, 9, 1), new THREE.MeshStandardMaterial({ color: '#0f1c14', roughness: 0.95 }));
  eye.position.set(0, 4.5, 124.5); eye.receiveShadow = true; group.add(eye);
  scoreboard(ctx);
  SHELL.push(new THREE.BoxGeometry(34, 9, 1).translate(0, 4.5, 124.5), new THREE.BoxGeometry(42, 17, 0.7).translate(0, 24, 142));

  /* dugouts */
  for (const [u, n] of [[U1, N1], [U3, N3]]) {
    const c = new V3(u.x * 22 + n.x * 15.2, 0.2, u.y * 22 + n.y * 15.2);
    const d = new THREE.Mesh(new THREE.BoxGeometry(16, 1.6, 3.2), M.roof); d.position.copy(c); d.lookAt(c.x + n.x, 0.2, c.z + n.y); d.rotateY(Math.PI / 2); d.position.y = 0.4; group.add(d); d.updateMatrix(); SHELL.push(d.geometry.clone().applyMatrix4(d.matrix));
  }

  /* the river and the city across it */
  const river = new THREE.Mesh(new THREE.PlaneGeometry(4000, 420).rotateX(-Math.PI / 2).translate(0, 0.02, 520), new THREE.MeshStandardMaterial({ color: '#03060b', roughness: 0.12, metalness: 0.9 }));
  group.add(river);
  P.city(group, { fog: '#5c4058', inner: 240, outer: 1300, count: lite ? 700 : 1300, avoid: (x, z) => z > 290 && z < 750 });
  const lamps = [];
  for (const bx of [-520, 380]) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(22, 2, 460), ctx.M.roof); deck.position.set(bx, 9, 520); group.add(deck);
    for (let z = 300; z <= 740; z += 14) for (const sx of [-10, 10]) lamps.push(new V3(bx + sx, 13, z));
  }
  const lampMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.9, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc978').multiplyScalar(4), toneMapped: false }), lamps.length);
  lamps.forEach((p, i) => lampMesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)));
  group.add(lampMesh);
}

// the photographs from the seats: where each was taken
const VIEWS = {
  lowhome: { deck: 'l', at: [3.2, 7, -28.3], horizon: 0.41, cy: 0.56 }, lowbase: { deck: 'l', at: [35.2, 4.2, 2], horizon: 0.43, cx: 0.52, cy: 0.52 }, lowline: { deck: 'l', at: [77.8, 5.1, 42.3], horizon: 0.49, cx: 0.5, cy: 0.55 },
  uphome: { deck: 'u', at: [6.1, 24.6, -51.7], horizon: 0.27, cy: 0.52 }, upbase: { deck: 'u', at: [67.1, 25.8, -9.2], horizon: 0.29, cx: 0.56, cy: 0.52 }, bleach: { deck: 'o', at: [50.2, 11.1, 119.7], horizon: 0.42, cy: 0.55 },
};

await Promise.all(['800 92px Archivo', '600 56px "IBM Plex Mono"', '700 64px Archivo'].map((f) => document.fonts.load(f))).catch(() => {});
const C0 = new V3(0, 0, 40.7);
photoPage({
  kit: {
    build,
    sky: '#5c4058', fog: 0.0011, hemiSky: '#d8b4c4',
    accent: '#f2b45a', seatColor: '#2652ad', takenColor: '#2a2d33', concrete: '#8b847d', roofColor: '#3a4049',
    keyPos: new V3(-70, 170, -90), key: 3.1, keyColor: '#ffeeda', hemi: 0.34, env: 0.24,
    radius: 165, maxDistance: 520, near: 80, far: 300,
    focus: new V3(0, 0.6, 21), freeWord: 'Coloured', code: 'HF',
  },
  shell: () => [new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), ...SHELL],
  extra: () => [-1, 1].map((s) => { const r = 98.6 * S, m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 26, 10).translate(s * r, 13, r), new THREE.MeshBasicMaterial({ color: '#eebb2e' })); return m; }),
  // inside: the field itself, as a test on the spot vW
  look: { inside: 'max(dot(vW.xz, vec2(-.7071)), dot(vW.xz, vec2(.7071, -.7071))) < 17.6 && length(vW.xz) < 99.5 + 24. * cos(2. * atan(vW.x, vW.z))', ground: '#6d625f', wall: '#8d857f', far: '#40313c', center: [0, 41], fade: [380, 800], blink: 0.35 },
  // the aerial photos: where each camera stood, all looking at the same point
  photos: [
    { name: 'aerial', ...stood(C0, -90, 41.3, 213) },
    { name: 'aerial-1', ...stood(C0, -60, 41.3, 213), mirror: true },
    { name: 'aerial-2', ...stood(C0, -30, 41.3, 213), mirror: true },
    { name: 'aerial-3', ...stood(C0, 30, 41.3, 213), mirror: true },
    { name: 'aerial-4', ...stood(C0, 60, 41.3, 213), mirror: true },
  ],
  tiers: [
    ['h', 'Behind home plate', '#ff5d52'], ['b', 'Lower, base side', '#ff9b3d'], ['l', 'Lower, field line', '#ffd257'],
    ['uh', 'Upper, behind home', '#d873ff'], ['u', 'Upper, base side', '#3fc6ff'], ['o', 'Bleachers', '#42e0ad'],
  ],
  tierOf: ({ zone: z }) => (/bleach/.test(z) ? 'o' : /line/.test(z) ? 'l' : /home/.test(z) ? (/Upper/.test(z) ? 'uh' : 'h') : /Upper/.test(z) ? 'u' : 'b'),
  deckOf: (s) => (/bleach/.test(s.section.zone) ? 'o' : /Upper/.test(s.section.zone) ? 'u' : 'l'),
  views: VIEWS,
  words: { place: 'park', part: 'section', view: 'Your view of the field.' },
  crowd: { cloth: ['#e9e6df', '#d8d4c8', '#1f3f86', '#2a55ad', '#22304a', '#f0c070', '#8c2f2b', '#54606e', '#c9ccd2', '#30343c'] },
});
