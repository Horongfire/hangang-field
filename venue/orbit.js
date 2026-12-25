/* Venue kit, orbit: a stadium in photographs, all the way round. A handful of
   aerial photos, each taken from a known camera, are projected back onto a plain
   solid of the place (venue/shell.js). Every pixel takes its colour from the photo
   shot closest to where you are looking from, and never from a photo that could not
   see that spot. From a photo's own camera the picture is that photo; in between,
   neighbours melt into each other while the solid gives the depth. Both venues are
   the same left and right (x), so a photo from one side also serves, mirrored, from the other. */
import * as THREE from 'three';
const V3 = THREE.Vector3, C3 = (c) => { const k = new THREE.Color(c).convertLinearToSRGB(); return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`; };
const VERT = `varying vec3 vW; varying vec3 vN;
void main(){ vW = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const frag = (views, photos, o) => `precision highp float; precision highp sampler2D;
varying vec3 vW; varying vec3 vN;
uniform float uT, uA, uTight, uGuide; uniform vec3 uCam;
${photos.map((_, i) => `uniform sampler2D c${i}, d${i}, m${i}; uniform float on${i};`).join('\n')}
uniform mat4 vp[${views.length}]; uniform vec3 vc[${views.length}]; uniform vec4 lens[${views.length}];
float hh(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float L(vec3 c){ return dot(c, vec3(.3,.55,.15)); }
vec3 gP; float gSeen; // the spot asked about, and whether any photo truly saw it
vec4 look(sampler2D c, sampler2D d, sampler2D body, float on, mat4 m, vec3 at, vec4 ln, float flip){
  vec3 P = gP, N = vN; if (flip > .5) { P.x = -P.x; N.x = -N.x; }
  vec4 q = m * vec4(P, 1.); vec3 s = q.xyz / q.w * .5 + .5;
  vec2 e = min(s.xy, 1. - s.xy); float in_ = smoothstep(0., .07, min(e.x, e.y)) * step(0., q.w);
  if (uGuide > .5) in_ = step(0., min(e.x, e.y)) * step(0., q.w);
  vec3 to = normalize(at - P), ca = uCam; if (flip > .5) ca.x = -ca.x;
  float an = acos(clamp(dot(normalize(ca - P), to), -1., 1.));
  float w = in_ * on; if (w <= 0.) return vec4(0.);
  // seen by this camera? compare distances, with room for heads and railings
  float z = texture2D(d, s.xy).r * 2. - 1., zl = 2.*ln.x*ln.y/(ln.y+ln.x-z*(ln.y-ln.x)), zp = q.w;
  float vis = smoothstep(2.6, 1.2, zp - zl);
  float face = smoothstep(.02, .3, abs(dot(normalize(N), to)));
  float rim = 1.; // ground right beside the outline of the stands: this photo's own wall may cover it, unless we stand where it was taken
  if (vW.y < .01 && !(${o.inside})) rim = 1. - smoothstep(.02, .16, max(textureLod(body, s.xy, 6.).r, textureLod(body, s.xy, 5.).r)) * smoothstep(.02, .13, an);
  gSeen = max(gSeen, in_ * on * vis * face * rim);
  w *= mix(.0008, 1., rim);
  w *= mix(1e-9, 1., vis) * mix(.05, 1., face) * (exp(-an*an*uTight) + 1e-4*exp(-an*3.));
  vec3 k = texture2D(c, s.xy).rgb;
  if (vis < .99) k = mix(vW.y < .01 ? ${C3(o.ground)} : ${C3(o.wall)}, k, vis); // no photo saw this spot: plain paving or concrete, never a ghost of the stands
  // cameras flash and lamps glint
  if (w > .01) { float hp = L(k) - L(textureLod(c, s.xy, 4.).rgb); float ph = hh(floor(s.xy*vec2(170.,113.)));
    k *= 1. + smoothstep(.1,.34,hp) * (1.-smoothstep(.34,.5,L(textureLod(c, s.xy, 2.6).rgb))) * (${(o.blink ?? 0.6).toFixed(2)}*pow(.5+.5*sin(uT*(1.2+ph*2.6)+ph*40.),6.)-.12); }
  return vec4(k * w, w);
}
vec4 gather(){ vec4 s = vec4(0.);
${views.map((v, i) => `  s += look(c${v.photo}, d${v.photo}, m${v.photo}, on${v.photo}, vp[${i}], vc[${i}], lens[${i}], ${v.mirror ? '1.' : '0.'});`).join('\n')}
  return s; }
void main(){
  gP = vW; gSeen = 0.; vec4 s = gather(); float seen = gSeen;
  // ground hidden behind the stands in every photo: borrow paving from further out along the same line
  if (vW.y < .01 && seen < .98) { vec4 a = s; vec2 m = vec2(${o.center[0].toFixed(1)}, ${o.center[1].toFixed(1)}); gP = vec3(m.x+(vW.x-m.x)*1.34, vW.y, m.y+(vW.z-m.y)*1.34); gSeen = 0.; vec4 b = gather(); s = vec4(mix(b.rgb/max(b.a,1e-18), a.rgb/max(a.a,1e-18), seen), 1.); }
  float r = length(vW.xz - vec2(${o.center[0].toFixed(1)}, ${o.center[1].toFixed(1)}));
  vec3 c = mix(vW.y < .01 ? ${C3(o.ground)} : ${C3(o.wall)}, s.rgb / max(s.a, 1e-18), smoothstep(0., 1e-15, s.a));
  if (uGuide > .5) { gl_FragColor = vec4(c, 1.) * step(.5, seen); return; }
  c = mix(c, ${C3(o.far)}, smoothstep(${o.fade[0].toFixed(1)}, ${o.fade[1].toFixed(1)}, r)); // the town falls away into the evening
  gl_FragColor = vec4(c * uA, uA); }`;

// photos: [{ name, pos, target, fov, mirror: also use it mirrored }]
export function orbitPhotos({ renderer, geo, photos, look, extra = [], base = 'assets/', small = false, still = false, ratio = 1.5 }) {
  const scene = new THREE.Scene(), views = [];
  photos.forEach((p, i) => {
    const cam = new THREE.PerspectiveCamera(p.fov, ratio, 20, 1200); cam.position.copy(p.pos); cam.lookAt(p.target); cam.updateMatrixWorld();
    p.cam = cam; const v = { photo: i, vp: new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), at: cam.position.clone(), lens: new THREE.Vector4(20, 1200, 0, 0) };
    views.push({ ...v, mirror: false }); if (p.mirror) views.push({ ...v, mirror: true });
  });
  // what each camera saw, as depth
  const ds = new THREE.Scene(); ds.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false })));
  // and the outline of everything that stands up, blurred by its own mipmaps
  const ms = new THREE.Scene(); ms.add(new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: 'varying float y; void main(){ y = position.y; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float y; void main(){ if (y < .05) discard; gl_FragColor = vec4(1.); }', side: THREE.DoubleSide, depthTest: false })));
  const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(); renderer.setClearColor(0, 1);
  photos.forEach((p) => {
    const rt = new THREE.WebGLRenderTarget(1536, 1024, { depthTexture: new THREE.DepthTexture(1536, 1024, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(ds, p.cam); renderer.setRenderTarget(was); p.depth = rt.depthTexture;
    const mt = new THREE.WebGLRenderTarget(1536, 1024, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    renderer.setRenderTarget(mt); renderer.clear(); renderer.render(ms, p.cam); renderer.setRenderTarget(was); p.body = mt.texture;
  });
  renderer.setClearColor(cc, ca);
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
  const U = { uT: { value: 0 }, uA: { value: 0 }, uGuide: { value: 0 }, uTight: { value: 26 }, uCam: { value: new V3() }, vp: { value: views.map((v) => v.vp) }, vc: { value: views.map((v) => v.at) }, lens: { value: views.map((v) => v.lens) } };
  photos.forEach((p, i) => { U[`c${i}`] = { value: black }; U[`d${i}`] = { value: p.depth }; U[`m${i}`] = { value: p.body }; U[`on${i}`] = { value: 0 }; });
  // depth first, with the very same vertex maths, so a fading picture never shows its own inside
  const a = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'void main(){ gl_FragColor = vec4(0.); }', side: THREE.DoubleSide, colorWrite: false }));
  const body = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: frag(views, photos, look), side: THREE.DoubleSide, toneMapped: false, transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  a.renderOrder = -1; body.renderOrder = 1; a.frustumCulled = body.frustumCulled = false; scene.add(a, body);
  // thin upright things (poles) would lie down on the solid: they stand here for real
  for (const m of extra) { m.renderOrder = 2; m.material.transparent = true; scene.add(m); }
  const loader = (name) => fetch(`${base}${name}${small ? '-m' : ''}.webp`).then((r) => { if (!r.ok) throw new Error(name); return r.blob(); }).then((bl) => createImageBitmap(bl, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
  async function put(i) {
    const im = await loader(photos[i].name), t = new THREE.Texture(im); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = small ? 2 : Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true;
    renderer.initTexture(t); U[`c${i}`].value = t; im.close?.();
    const t0 = performance.now(), grow = () => { const k = Math.min((performance.now() - t0) / 500, 1); U[`on${i}`].value = i ? k : 1; if (k < 1 && i) requestAnimationFrame(grow); }; grow(); // later photos arrive softly
  }
  const ready = put(0);
  const all = ready.then(async () => { for (let i = 1; i < photos.length; i++) await put(i).catch((e) => console.warn(e)); });
  return {
    ready, all, U, scene, photos, a: 0,
    render(camera, now) {
      const A = this.a; if (A <= 0.002) return;
      U.uA.value = A; for (const m of extra) m.material.opacity = A; U.uT.value = still ? 3 : now / 1000; U.uCam.value.copy(camera.position);
      const auto = renderer.autoClear, tone = renderer.toneMapping, cs = renderer.outputColorSpace;
      renderer.setRenderTarget(null); renderer.autoClear = false; renderer.toneMapping = THREE.NoToneMapping;
      if (A > 0.995) renderer.clear(); else renderer.clearDepth();
      renderer.render(scene, camera);
      renderer.autoClear = auto; renderer.toneMapping = tone; renderer.outputColorSpace = cs;
    },
  };
}
