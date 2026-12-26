/* Venue kit, page: a seat picker that opens on photographs. Aerial photos turn all
   the way round (orbit.js), every section can be picked on them, the section itself
   is live 3D with a crowd, and each seat opens on a photo taken from its angle (shot.js).
   The places are the same left and right (x), so photos also serve mirrored. */
import * as THREE from 'three';
import { venue } from './engine.js';
import { people } from './people.js';
import { solid } from './shell.js';
import { orbitPhotos } from './orbit.js';
import { shotLayer } from './shot.js';
const V3 = THREE.Vector3, $ = (id) => document.getElementById(id), money = (n) => `$${n.toLocaleString('en-US')}`;

/* where an aerial camera stood: angle round the place, height angle, distance */
export function stood(target, az, el, dist, fov = 50) {
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
  return { pos: new V3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).multiplyScalar(dist).add(target), target, fov };
}

/* cfg: { kit: engine settings, shell: () => parts, look, photos, tiers: [key, name, colour], tierOf(section),
          views: { name: { deck, at: [x, y, z], cx, cy } }, deckOf(seat), both: the two sides also mirror (z),
          words: { place, part, view }, crowd } */
export function photoPage(cfg) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer: coarse)').matches;
  const HEX = Object.fromEntries(cfg.tiers.map(([k, , c]) => [k, c])), COLOR = Object.fromEntries(cfg.tiers.map(([k, , c]) => [k, new THREE.Color(c)]));
  const { place, part, view } = cfg.words, OVER = cfg.photos[0], far0 = OVER.pos.distanceTo(OVER.target), T25 = Math.tan((OVER.fov * Math.PI) / 360);
  let shot = null, ring = null, demo = null, folk = null, waiting = null, hot = null;
  try { shot = shotLayer($('shot'), { still }); } catch (e) { console.warn(e); }

  demo = window.venueDemo = venue({
    seatLens: 58, stepBack: 0.25,
    ...cfg.kit,
    overview: { pos: OVER.pos, target: OVER.target },
    freeTint: (s) => COLOR[cfg.tierOf(s.section)],
    covered: () => !!shot?.covers || (ring?.a ?? 0) > 0.995 || (!!ring && !!$('poster')), // and while the first picture stands in front: drawing the model there only froze slow laptops
    over: ({ camera, now }) => ring?.render(camera, now),
    // the photo is 3:2: a wider window crops its top and bottom, as a cover picture does
    overLens: (aspect) => (aspect > 1.5 ? (2 * Math.atan((T25 * 1.5) / aspect) * 180) / Math.PI : aspect < 1 ? 54 : OVER.fov),
    around: { min: far0 * 0.52, max: far0 * 1.12, high: 0.35, low: 0.93, pan: false, turn: 0.42 },
    onHover: (sec) => { hot = sec; },
    onMode: (m) => { folk?.fill(m.section); onMode(m); },
  });
  const { sections, seats } = demo;
  folk = people({ seats, scene: demo.scene, still, ...cfg.crowd }); folk.warm(demo.renderer, demo.camera);

  const noRing = () => { ring = null; $('poster')?.remove(); };
  // a graphics card that cannot run the photo layer falls back to the live model
  demo.renderer.debug.onShaderError = (gl, prog, vs, fs) => { console.error(gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(prog)); if (ring) { ring.a = 0; noRing(); } };
  try {
    ring = demo.ring = orbitPhotos({ renderer: demo.renderer, geo: solid(cfg.shell()), photos: cfg.photos, look: cfg.look, extra: cfg.extra?.() ?? [], small: Math.max(innerWidth * Math.min(devicePixelRatio || 1, 2), innerHeight * 1.5) <= 1300, still });
    ring.ready.then(() => { ring.on = true; if (demo.mode === 'overview') ring.goal = 1; }, noRing);
  } catch (e) { console.warn(e); noRing(); }

  /* where every section and seat falls on the screen right now */
  const v = new V3(), W2 = (p, y = 0) => { v.copy(p); v.y += y; v.project(demo.camera); return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight]; };
  sections.forEach((s) => { s.tier = cfg.tierOf(s); s.turn = (Math.atan2(s.center.z - OVER.target.z, s.center.x) + Math.PI * 2) % (Math.PI * 2); s.open = s.seats.map((i) => seats[i]).filter((x) => x.free); });

  /* legend and steps */
  let lit = null;
  cfg.tiers.forEach(([k, name, hex]) => {
    const list = sections.filter((s) => s.tier === k), li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.innerHTML = `<i style="background:${hex}"></i><span>${name}</span><em>${money(Math.min(...list.filter((s) => s.from).map((s) => s.from)))}</em>`;
    for (const e of ['pointerenter', 'focus']) b.addEventListener(e, () => { lit = k; });
    for (const e of ['pointerleave', 'blur']) b.addEventListener(e, () => { lit = null; });
    b.addEventListener('click', () => { lit = null; demo.toSection(list.reduce((a, s) => (s.free > a.free ? s : a))); });
    li.append(b); $('legend').append(li);
  });
  $('legend').insertAdjacentHTML('beforeend', '<li class="sold"><i></i><span>Sold</span></li>');
  function step(n) { document.querySelectorAll('#steps li').forEach((li, i) => { li.dataset.at = i + 1 < n ? 'done' : i + 1 === n ? 'now' : 'next'; if (i + 1 === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); }); }
  new MutationObserver(() => step($('book').open ? 3 : demo.mode === 'overview' ? 1 : 2)).observe($('book'), { attributes: true, attributeFilter: ['open'] });

  /* the seat photo: drag to look around it */
  const layer = $('shot'), marks = $('marks'), mg = marks.getContext('2d');
  let drag = null, sweep = 0, up = null, push = 0;
  layer.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; shot.hold(true); layer.setPointerCapture(e.pointerId); });
  layer.addEventListener('pointermove', (e) => {
    if (!drag) return;
    shot.turn(e.clientX - drag.x, e.clientY - drag.y, true); drag.x = e.clientX; drag.y = e.clientY; drag.t = performance.now();
  });
  for (const k of ['pointerup', 'pointercancel']) layer.addEventListener(k, () => { if (drag && performance.now() - (drag.t ?? 0) < 80) shot.hold(false); else { shot.hold(true); shot.hold(false); } drag = null; });
  layer.addEventListener('wheel', (e) => {
    e.preventDefault();
    const base = 1.03, at = shot.toPhoto(e.clientX, e.clientY), z0 = shot.st.zoom, z = Math.min(Math.max(z0 * Math.exp(-e.deltaY * 0.0012), base), 2.2);
    if (e.deltaY > 0 && z0 <= base + 0.001) { push += e.deltaY; if (push > 360) { push = 0; up?.(1); } } else push = 0;
    shot.st.zoom = z; if (shot.round) return; shot.st.cx = at[0] + (shot.st.cx - at[0]) * (z0 / z); shot.st.cy = at[1] + (shot.st.cy - at[1]) * (z0 / z);
  }, { passive: false });
  // the place turns slowly by itself until somebody takes hold of it
  demo.orbit.autoRotate = !still; demo.orbit.autoRotateSpeed = 0.35;
  for (const k of ['pointerdown', 'wheel']) $('venue').addEventListener(k, () => { demo.orbit.autoRotate = false; }, { passive: true });

  function drawMarks(now) {
    const d = Math.min(devicePixelRatio || 1, 2), W = Math.round(innerWidth * d), H = Math.round(innerHeight * d);
    if (marks.width !== W || marks.height !== H) { marks.width = W; marks.height = H; }
    mg.setTransform(d, 0, 0, d, 0, 0); mg.clearRect(0, 0, innerWidth, innerHeight);
    const A = ring ? ring.a : 1; if (demo.mode !== 'overview' || demo.flying || A < 0.05) return;
    const r = Math.max(1.5, (innerHeight / 950) * (far0 / demo.camera.position.distanceTo(OVER.target)) * 1.7);
    for (const s of sections) {
      let a = s === hot ? 1 : 0; if (lit) a = Math.max(a, s.tier === lit ? 0.85 : 0);
      // once, on arrival, the tiers light up round the stands: they can be touched
      if (sweep < 1) { const k = sweep * 1.5 - s.turn / 6.283; a = Math.max(a, 0.9 * Math.exp(-((k - 0.18) ** 2) * 46)); }
      s.glow = (s.glow ?? 0) + (a - (s.glow ?? 0)) * (still ? 1 : 0.16); if (s.glow < 0.02) continue;
      mg.fillStyle = mg.strokeStyle = HEX[s.tier]; mg.beginPath(); s.outline.forEach((p, i) => { const [x, y] = W2(p, 0.7); if (i) mg.lineTo(x, y); else mg.moveTo(x, y); }); mg.closePath();
      mg.globalAlpha = s.glow * A * 0.34; mg.fill(); mg.globalAlpha = s.glow * A; mg.lineWidth = 1.6; mg.stroke();
      s.open.forEach((o, i) => { const [x, y] = W2(o.pos, 1); mg.globalAlpha = s.glow * A * (0.7 + 0.3 * Math.sin(now / 240 + i * 2.4)); mg.fillRect(x - r / 2, y - r / 2, r, r); });
    }
  }

  /* the view from a seat: the photograph taken closest to it, turned over when the seat is on the other side */
  function viewOf(s) {
    const p = s.pos, deck = cfg.deckOf(s); let best = null, bd = 1e9;
    for (const [name, V] of Object.entries(cfg.views)) {
      if (V.deck !== deck) continue;
      const z = cfg.both ? Math.abs(p.z) : p.z, dd = Math.hypot(Math.abs(p.x) - Math.abs(V.at[0]), z - (cfg.both ? Math.abs(V.at[2]) : V.at[2]), (p.y - V.at[1]) * 1.5); if (dd < bd) { bd = dd; best = [name, V]; }
    }
    const [name, V] = best, side = (a) => (a[0] < 0 ? -1 : 1) * (cfg.both && a[1] < 0 ? -1 : 1), mirror = side([p.x, p.z]) !== side([V.at[0], V.at[2]]);
    const f = cfg.kit.focus, near = Math.hypot(V.at[0] - f.x, V.at[1] - f.y, V.at[2] - f.z) / s.pos.distanceTo(f); // closer than the photo: a little larger
    return { name, mirror, zoom: Math.min(Math.max(near, 1.03), 1.3), cx: mirror ? 1 - (V.cx ?? 0.5) : V.cx ?? 0.5, cy: V.cy ?? 0.5, depth: 1, horizon: V.horizon };
  }
  demo.viewOf = viewOf;
  let look = 'photo', seatNow = null, began = false;
  const settled = () => new Promise((ok) => { const t = setInterval(() => { if (!demo.flying) { clearInterval(t); ok(); } }, 40); });
  function onMode(m) {
    if (!demo) { waiting = m; return; }
    const { mode, section, seat, hint, actions, button, goUp } = m; up = goUp;
    document.body.dataset.look = ''; step(mode === 'overview' ? 1 : 2);
    $('hudBig').textContent = seat ? seat.section.code : '';
    if (mode === 'overview') {
      const arriving = began; began = true; seatNow = null;
      hint.textContent = coarse ? `Drag to turn. Tap a ${part}.` : `Drag to turn the ${place}, scroll to zoom. Click a ${part} to go there.`;
      shot?.leave({ fade: 420 });
      if (ring) setTimeout(() => { if (ring?.on && demo.mode === 'overview') ring.goal = 1; }, arriving && !still ? 620 : 0);
    } else if (mode === 'section') {
      seatNow = null; hot = null; if (ring) ring.goal = 0;
      if (shot) { shot.leave({ fade: 420 }); const f = section.seats.map((i) => seats[i]).find((x) => x.free); if (f) { const n = viewOf(f); shot.load(n.name).then(() => { if (n.horizon !== undefined) shot.load(`${n.name}-360`, true).catch(() => {}); }, () => {}); } }
      hint.textContent = coarse ? 'Tap a coloured seat to sit in it.' : 'Click a coloured seat to sit in it. Drag to turn, scroll out to go back up.';
    } else if (mode === 'seat' && shot) {
      if (seat !== seatNow) look = 'photo'; seatNow = seat;
      const dress = () => {
        document.body.dataset.look = look;
        hint.textContent = look === 'photo' ? (coarse ? `${view} Drag to look around.` : `${view} Drag to look around, scroll to zoom.`) : 'Drag to look around in 3D.';
        flip.textContent = look === 'photo' ? 'Look around in 3D' : 'Back to the photo';
      };
      const flip = button('', () => { look = look === 'photo' ? '3d' : 'photo'; dress(); if (look === 'photo') put(); else shot.leave({ fade: 450 }); });
      const put = (after) => { const { name, ...o } = viewOf(seat); return shot.show(name, { ...o, from: 1.07, fade: 650, settle: 1800, after, onRound: () => { flip.hidden = true; hint.textContent = `${view} Drag to look all the way round${coarse ? '.' : ', scroll to zoom.'}`; } }); };
      actions.prepend(flip); dress(); if (look === 'photo') put(settled);
    } else shot?.leave({ fade: 420 });
  }
  if (waiting) onMode(waiting);

  /* loop */
  let last = performance.now(), seen = 0;
  (function tick(now) {
    requestAnimationFrame(tick);
    const raw = (now - last) / 1000, dt = raw > 0.25 ? 0.016 : Math.max(raw, 0); last = now;
    shot?.draw(dt, now);
    if (ring?.on) { const g = ring.goal ?? 0; ring.a += Math.sign(g - ring.a) * Math.min(Math.abs(g - ring.a), still ? 1 : dt / (seen ? 0.7 : 0.05)); }
    if (ring?.a > 0.99) { $('poster')?.remove(); seen += dt; if (seen > 0.7 && sweep < 1) sweep = still ? 1 : Math.min(1, sweep + dt / 2.6); }
    layer.dataset.on = shot && shot.st.a > 0.6 && demo.mode === 'seat' && look === 'photo' ? 'yes' : 'no';
    drawMarks(now);
  })(last);
  demo.shot = shot; return demo;
}
