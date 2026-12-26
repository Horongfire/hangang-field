/* Venue kit, shot: the photo layer, a full-window photograph over the 3D canvas.
   Lamps and phones in the stands glint, the crowd in front drifts a little against
   the field; it pans, zooms, and fades to the 3D view underneath. A photo can bring a
   panorama (name-360): then the same view turns all the way round, with the sharp photo
   laid into the front of it. */
/* Slower machines trade a little sharpness, but only if that really makes the picture smoother: when the browser itself is holding the frame rate down, everything is put back. */
function fitter(lower, save, back) { fitter.less = 1; let T = null, hold = 0, best = null, calm = 0, tries = 0; const s = [], slow = (ms) => { if (ms > 200) return; s.push(ms); if (s.length < 45) return; const late = s.filter((x) => x > 21.5).length, mid = s.sort((a, b) => a - b)[22]; s.length = 0; if (T && mid < T.mid * 0.88) T = null; if (T && T.n >= 3) { back(T.was); T = null; hold = 160; return; } if (hold) { hold--; return; } if (late < 12) { T = null; calm = late < 3 ? calm + 1 : 0; if (best && calm > 8 && tries < 2) { tries++; calm = 0; back(best); best = null; } return; } calm = 0; T ??= { mid, was: save(), n: 0 }; best ??= T.was; T.n++; if (!lower()) { back(T.was); T = null; hold = 160; } }; const q = []; let round = 0, was = null, ref = 0, fell = 0;
  /* the first second: a weak graphics card goes straight to the size it can manage, instead of stepping down for half a minute */
  return (ms) => { if (round > 5) { slow(ms); return; } if (ms > 1500) { q.length = 0; return; } q.push(ms); if (q.length < 12) return; const mid = q.slice(2).sort((a, b) => a - b)[5]; q.length = 0; if (round && (mid > ref * 0.92 || mid < ref * 0.76 ** fell * 0.5)) { back(was); round = 9; return; } if (mid < 27) { round = 9; return; } was = save(); ref = mid; fell = 0; let n = Math.min(6, Math.ceil(Math.log(mid / 18) / 0.28)), any = false; while (n > 0 && lower()) { n--; fell++; any = true; } if (n > 0 && mid > 32 && fitter.less === 1) { fitter.less = 0.72; while (n > 0 && lower()) { n--; fell++; any = true; } } round = any ? round + 1 : 9; }; }
const RATIO = 3 / 2, HFOV = 88;
const VERT = `#version 300 es
in vec2 p; out vec2 s; void main(){ s = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float;
in vec2 s; out vec4 o;
uniform sampler2D uTex; uniform vec4 uView; uniform vec2 uRes, uDrift, uTo;
uniform float uT, uA, uBlur, uMirror, uDepth;
uniform sampler2D uPan; uniform float uTurn, uTilt, uF; uniform vec4 uRay; // yaw, pitch, half width, half height
float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float L(vec3 c){ return dot(c,vec3(.3,.55,.15)); }
vec2 T(vec2 u){ return vec2(uMirror>.5?1.-u.x:u.x,u.y); }
// all the way round: a ray for every pixel, the photo where it was taken, the panorama everywhere else
vec3 round_(){
  vec3 r = normalize(vec3((s.x*2.-1.)*uRay.z, (1.-s.y*2.)*uRay.w, 1.));
  float c1=cos(uRay.y), s1=sin(uRay.y); r = vec3(r.x, r.y*c1+r.z*s1, r.z*c1-r.y*s1);
  float c0=cos(uRay.x), s0=sin(uRay.x); r = vec3(r.x*c0+r.z*s0, r.y, r.z*c0-r.x*s0);
  if(uMirror>.5) r.x=-r.x;
  float lat = asin(clamp(r.y,-1.,1.)), lon = atan(r.x,r.z) + uDrift.x*(uMirror>.5?-1.:1.)*2.*mix(.25,1.,smoothstep(.05,-.6,lat))*uDepth;
  vec2 q = vec2(lon/6.2831853+.5, .5-lat/3.14159265);
  vec2 dx=dFdx(q), dy=dFdy(q); dx.x-=floor(dx.x+.5); dy.x-=floor(dy.x+.5); // no seam behind you
  vec3 c = textureGrad(uPan,q,dx,dy).rgb;
  float hp = L(c)-L(textureLod(uPan,q,4.).rgb), k = 0.; vec2 at = floor(q*vec2(620.,310.));
  vec3 d = vec3(sin(lon)*cos(lat), sin(lat), cos(lon)*cos(lat));
  float ct=cos(uTilt), st=sin(uTilt), z=d.z*ct+d.y*st;
  vec2 f = vec2(d.x/max(z,1e-3)*uF+.5, .5-(d.y*ct-d.z*st)/max(z,1e-3)*uF*1.5);
  vec2 e = min(f,1.-f); vec2 fx=dFdx(f), fy=dFdy(f);
  if(z>.05 && min(e.x,e.y)>0.){ k=smoothstep(0.,.05,min(e.x,e.y*.8)); c=mix(c,textureGrad(uTex,f,fx,fy).rgb,k); hp=mix(hp,L(c)-L(textureLod(uTex,f,4.).rgb),k); if(k>.5) at=floor(f*vec2(150.,100.)); }
  float ph=h(at), lo=k>.5?L(textureLod(uTex,f,2.6).rgb):L(textureLod(uPan,q,2.6).rgb);
  return c*(1.+smoothstep(.1,.34,hp)*(1.-smoothstep(.34,.5,lo))*(.5*pow(.5+.5*sin(uT*(1.2+ph*2.6)+ph*40.),6.)-.12));
}
void main(){
  vec2 u = uView.xy + s*uView.zw;
  // the crowd at the bottom of a seat photo sits closer than the stage: it drifts further
  u += uDrift*mix(.25,1.,smoothstep(.45,.95,u.y))*uDepth;
  u = clamp(u,.001,.999);
  vec3 c = texture(uTex,T(u)).rgb;
  if(uBlur>.002){ vec3 a=vec3(0.); for(int i=0;i<12;i++){ float k=float(i)/11.; a+=texture(uTex,T(mix(u,uTo,k*uBlur))).rgb; } c=mix(c,a/12.,smoothstep(0.,.05,uBlur)); }
  // small bright points blink: phones in the stands, lamps in the street
  float hp = L(c)-L(textureLod(uTex,T(u),4.).rgb);
  vec2 cell=floor(u*vec2(150.,100.)); float ph=h(cell);
  float sp = smoothstep(.1,.34,hp)*(1.-smoothstep(.34,.5,L(textureLod(uTex,T(u),2.6).rgb)));
  c *= 1.+sp*(.5*pow(.5+.5*sin(uT*(1.2+ph*2.6)+ph*40.),6.)-.12);
  if(uTurn>0.) c = mix(c, round_(), uTurn);
  float v=length((s-.5)*vec2(1.05,1.)); c*=1.-smoothstep(.42,.95,v)*.35;
  c += (h(s*uRes+fract(uT)*61.)-.5)*.02;
  o = vec4(c*uA,uA);
}`;

export function shotLayer(canvas, { base = 'assets/', still = false } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (t, src) => { const x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = {}; 'uView uRes uDrift uTo uT uA uBlur uMirror uDepth uPan uTurn uTilt uF uRay uTex'.split(' ').forEach((k) => { U[k] = gl.getUniformLocation(pr, k); });

  gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uPan, 1);

  const small = Math.max(innerWidth * Math.min(devicePixelRatio || 1, 2), innerHeight * RATIO) <= 1300;
  const tex = new Map();
  function load(name, wrap) {
    if (!tex.has(name)) tex.set(name, (async () => {
      // decoded off the main thread, so a photo arriving never stops the 3D view
      const res = await fetch(`${base}${name}${small ? '-m' : ''}.webp`); if (!res.ok) throw new Error(name);
      const im = await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); im.close(); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    })());
    return tex.get(name);
  }

  const st = { tex: null, name: null, mirror: false, depth: 0, zoom: 1, cx: 0.5, cy: 0.5, a: 0, blur: 0, to: [0.5, 0.5], pan: null, turn: 0, yaw: 0, tip: 0 };
  const F = 0.5 / Math.tan((HFOV / 2) * Math.PI / 180); // focal length, in photo widths
  let tilt = 0, spin = [0, 0];
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  let anims = [], token = 0, held = false;
  const ease = { out: (k) => 1 - (1 - k) ** 3, in: (k) => k * k * k, io: (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2) };
  function tween(to, dur, e = 'out', delay = 0) {
    anims = anims.filter((a) => !Object.keys(to).some((k) => k in a.to));
    return new Promise((done) => anims.push({ to, from: null, t: -delay, dur: still ? 1 : dur, e: ease[e], done }));
  }
  // which part of the photo fills the window: cover fit, zoom, a centre kept inside the edges
  function view() {
    const W = innerWidth, H = innerHeight, k = Math.max(W / RATIO, H) * st.zoom; // photo height in screen px
    const du = W / (k * RATIO), dv = H / k, lim = (c, d) => Math.min(Math.max(c, d / 2), 1 - d / 2);
    st.cx = lim(st.cx, du); st.cy = lim(st.cy, dv);
    return { u: st.cx - du / 2, v: st.cy - dv / 2, du, dv };
  }
  // turn the view by some screen pixels; it carries on a little when let go
  function turn(dx, dy, throwing) {
    const w = view();
    if (st.turn < 0.5 || !st.pan) { st.cx -= (dx / innerWidth) * w.du; st.cy -= (dy / innerHeight) * w.dv; return; }
    const a = (-dx / innerWidth) * w.du / F, b = (dy / innerHeight) * w.dv / F / RATIO;
    st.yaw += a; st.tip = Math.min(Math.max(st.tip + b, -0.95), 1.1); if (throwing) spin = [a, b];
  }
  const toScreen = ([u, v]) => { const w = view(); return [((u - w.u) / w.du) * innerWidth, ((v - w.v) / w.dv) * innerHeight]; };
  const toPhoto = (x, y) => { const w = view(); return [w.u + (x / innerWidth) * w.du, w.v + (y / innerHeight) * w.dv]; };

  // sharp enough for the photo, then lower if this machine cannot keep up
  let q = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.7e6 / (innerWidth * innerHeight)));
  const pace = fitter(() => { if (q <= 0.55) return false; q = Math.max(0.55 * fitter.less, q * 0.86); return true; }, () => q, (v) => { q = v; });
  function size() {
    const d = q, W = Math.round(innerWidth * d), H = Math.round(innerHeight * d);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  }
  function draw(dt, now) {
    anims = anims.filter((a) => {
      a.t += dt * 1000; if (a.t < 0) return true;
      if (!a.from) { a.from = {}; for (const k in a.to) a.from[k] = st[k]; }
      const k = Math.min(a.t / a.dur, 1), e = a.e(k);
      for (const p in a.to) st[p] = a.from[p] + (a.to[p] - a.from[p]) * e;
      if (k >= 1) { a.done(); return false; } return true;
    });
    const on = st.a > 0.003 && st.tex;
    canvas.style.visibility = on ? 'visible' : 'hidden';
    if (!on) return;
    if (st.a > 0.995) pace(dt * 1000);
    size(); gl.viewport(0, 0, canvas.width, canvas.height);
    mouse.sx += (mouse.x - mouse.sx) * 0.06; mouse.sy += (mouse.y - mouse.sy) * 0.06;
    const w = view();
    if (st.pan && !held && (Math.abs(spin[0]) > 1e-5 || Math.abs(spin[1]) > 1e-5)) { const f = Math.exp(-dt * 4.2); st.yaw += spin[0] * dt * 60; st.tip = Math.min(Math.max(st.tip + spin[1] * dt * 60, -0.95), 1.1); spin[0] *= f; spin[1] *= f; }
    gl.uniform1f(U.uTurn, st.pan ? st.turn : 0); gl.uniform1f(U.uTilt, tilt); gl.uniform1f(U.uF, F); gl.uniform4f(U.uRay, st.yaw, st.tip, w.du / 2 / F, w.dv / 2 / F / RATIO);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, st.pan ?? st.tex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, st.tex);
    gl.uniform4f(U.uView, w.u, w.v, w.du, w.dv); gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform2f(U.uDrift, still ? 0 : mouse.sx * 0.012, still ? 0 : mouse.sy * 0.006); gl.uniform2f(U.uTo, st.to[0], st.to[1]);
    gl.uniform1f(U.uT, still ? 3 : now / 1000); gl.uniform1f(U.uA, st.a); gl.uniform1f(U.uBlur, st.blur); gl.uniform1f(U.uMirror, st.mirror ? 1 : 0); gl.uniform1f(U.uDepth, st.depth);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  addEventListener('pointermove', (e) => { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });

  return {
    st, load, tween, view, toScreen, toPhoto, draw, turn,
    hold(on) { held = on; if (on) spin = [0, 0]; },
    get round() { return !!st.pan && st.turn > 0.5; },
    get covers() { return st.a > 0.995 && !!st.tex; },
    // put a photo up; a later call or leave() wins over one still loading
    async show(name, o = {}) {
      const mine = ++token, t = await load(name).catch(() => null);
      if (!t || mine !== token) return false;
      if (o.after) { await o.after(); if (mine !== token) return false; }
      Object.assign(st, { tex: t, name, mirror: !!o.mirror, depth: o.depth ?? 0, cx: o.cx ?? 0.5, cy: o.cy ?? 0.5, blur: o.blur ?? 0, to: [o.cx ?? 0.5, o.cy ?? 0.5], zoom: (o.zoom ?? 1) * (o.from ?? 1), pan: null, turn: 0 });
      spin = [0, 0];
      if (o.horizon !== undefined) load(`${name}-360`, true).then((pan) => {
        if (mine !== token) return;
        // take over exactly where the flat photo is looking
        view(); tilt = Math.atan((o.horizon - 0.5) / RATIO / F); const m = st.mirror ? 1 : 1;
        st.yaw = Math.atan((st.cx - 0.5) / F) * m; st.tip = tilt - Math.atan((st.cy - 0.5) / RATIO / F);
        st.pan = pan; tween({ turn: 1 }, 700, 'io'); o.onRound?.();
      }).catch(() => {});
      tween({ a: 1 }, o.fade ?? 600, 'out'); tween({ zoom: o.zoom ?? 1, blur: 0 }, o.settle ?? 1400, 'out');
      return true;
    },
    // dive into a point of the photo and hand over to the 3D view
    leave({ at, zoom = 2.1, fade = 620, dive = 900 } = {}) {
      token++;
      if (st.a <= 0) return;
      if (at) { st.to = at; tween({ cx: at[0], cy: at[1], zoom: st.zoom * zoom, blur: 0.16 }, dive, 'in'); }
      tween({ a: 0 }, fade, 'io', at ? dive - fade : 0);
    },
  };
}
