/* Venue kit, shell: the simple solid the photographs are laid on, and the outer
   walls and end walls of the stands (both read the same outline, so they agree).
   A stand is an outline [distance from the field edge, height] carried along a curve. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const pt = (f, i, d) => [f.p[i].x + f.n[i].x * d, f.p[i].y + f.n[i].y * d];
export function sweep(f, shape, from = 0, to = 1) { // shape: an outline, or a function of the place along the curve that gives one
  const full = f.closed && from === 0 && to === 1, i0 = Math.round(from * (f.N - 1)), i1 = Math.round(to * (f.N - 1)), ids = [];
  for (let i = i0; i <= i1; i++) ids.push(i); if (full) ids.push(0);
  const at = typeof shape === 'function' ? shape : () => shape, pos = [], idx = [], m = at(from).length;
  for (const i of ids) for (const [d, y] of at(i / (f.N - 1))) { const [x, z] = pt(f, i, d); pos.push(x, y, z); }
  for (let i = 0; i < ids.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m + 1, d = a + m; idx.push(a, b, c, a, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function cap(f, at, shape) { // a flat wall that closes the end of a stand
  const outline = typeof shape === 'function' ? shape(at) : shape, i = Math.round(at * (f.N - 1)), g = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([d, y]) => new THREE.Vector2(d, y)))), p = g.attributes.position;
  for (let k = 0; k < p.count; k++) { const y = p.getY(k), [x, z] = pt(f, i, p.getX(k)); p.setXYZ(k, x, y, z); }
  g.computeVertexNormals(); return g;
}
export function solid(parts) {
  const clean = parts.map((g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); return g; });
  const g = mergeGeometries(clean); g.computeVertexNormals(); return g;
}
/* the outline of one tier as it looks full of people: t = { d0, rows, tread, rise, h0, drop, wall, roof } */
export function outline(t, { base = 0, heads = 0.95 } = {}) {
  const d1 = t.d0 + t.rows * t.tread, h1 = t.h0 + t.rows * t.rise, y = h1 + (t.wall ?? 2.6), lip = Math.max(base, t.h0 - (t.drop ?? 1.1));
  const seats = [[t.d0 - 0.25, lip], [t.d0 - 0.25, t.h0 + 0.5], [t.d0 + 0.1, t.h0 + heads], [d1 - 0.3, h1 + heads]];
  const D = d1 + (t.back ?? 0.4); // a covered walkway behind the last row
  if (!t.roof) return { faces: [[...seats, [d1, y], [D, y], [D, base]]], end: [[t.d0 - 0.25, lip], [t.d0 - 0.25, t.h0 + 0.12], [d1, h1], [d1, y], [D, y], [D, base], [t.d0 - 0.25, base]], wall: t.back ? [[d1, y], [D, y], [D, base]] : null, d1, h1, y };
  // t.foot(at) and t.edge(at): how far the wall's foot and the roof's outer edge move out along the curve
  const y2 = y + t.roof.rise, inner = d1 - t.roof.depth, E = (a) => d1 + 0.4 + (t.edge?.(a) ?? 0), F = (a) => d1 + 0.4 + (t.foot?.(a) ?? 0);
  return {
    faces: [(a) => [...seats, [Math.min(d1, E(a)), y + 0.6], [inner, y2], [inner, y2 + 0.5], [E(a), y + 1.4], [F(a), base]]],
    end: (a) => [[t.d0 - 0.25, lip], [t.d0 - 0.25, t.h0 + 0.12], [d1, h1], [d1, y + 0.6], [E(a), y + 0.6], [F(a), base], [t.d0 - 0.25, base]],
    wall: (a) => [[E(a) + 0.02, y + 1.4], [F(a) + 0.02, base]], d1, h1, y,
  };
}
