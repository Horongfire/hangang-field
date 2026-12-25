/* Venue kit, people: somebody on every sold seat, in the colours of the day. */
import * as THREE from 'three';
const V3 = THREE.Vector3;
export function people({ seats, scene, cloth, skin = '#b98a6c', phones = 0, still = false }) {
  const rnd = (() => { let a = 77; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
  const head = new THREE.SphereGeometry(0.115, 6, 4).translate(0, 1.2, 0.02), body = new THREE.CylinderGeometry(0.17, 0.23, 0.62, 6, 1, true).scale(1, 1, 0.68).translate(0, 0.76, 0);
  const geo = new THREE.BufferGeometry(), off = body.attributes.position.count, n = off + head.attributes.position.count;
  for (const k of ['position', 'normal']) geo.setAttribute(k, new THREE.Float32BufferAttribute([...body.attributes[k].array, ...head.attributes[k].array], 3));
  geo.setAttribute('isHead', new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, i) => (i >= off ? 1 : 0)), 1));
  geo.setIndex([...body.index.array, ...[...head.index.array].map((i) => i + off)]);
  const taken = seats.filter((s) => !s.free), mat = new THREE.MeshStandardMaterial({ roughness: 0.85 }), sk = new THREE.Color(skin);
  // heads take a skin tone, and people right in front of the camera step aside so they never block the view from a seat
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSkin = { value: sk };
    sh.vertexShader = `attribute float isHead; varying float vHead;\n${sh.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHead = isHead;\n#ifdef USE_INSTANCING\n transformed *= step(6.5, distance(cameraPosition, (modelMatrix * instanceMatrix * vec4(0.,1.,0.,1.)).xyz));\n#endif');
    sh.fragmentShader = `varying float vHead; uniform vec3 uSkin;\n${sh.fragmentShader}`.replace('#include <color_fragment>', '#include <color_fragment>\n float lum = dot(vColor, vec3(.33)); diffuseColor.rgb = mix(diffuseColor.rgb, uSkin * (.35 + .65 * fract(lum * 91.7)), vHead);');
  };
  const crowd = new THREE.InstancedMesh(geo, mat, taken.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), c = new THREE.Color(), size = new V3(), lamps = [], phase = [];
  taken.forEach((s, i) => {
    const k = 0.93 + rnd() * 0.16; size.set(k, k, k); q.setFromAxisAngle(up, s.yaw + (rnd() - 0.5) * 0.5);
    m.compose(new V3(s.pos.x + (rnd() - 0.5) * 0.08, s.pos.y, s.pos.z + (rnd() - 0.5) * 0.08), q, size); crowd.setMatrixAt(i, m);
    crowd.setColorAt(i, c.set(cloth[(rnd() * cloth.length) | 0]).multiplyScalar(0.8 + rnd() * 0.4));
    if (rnd() < phones) { lamps.push(s.pos.x + Math.sin(s.yaw) * 0.3, s.pos.y + 1.42, s.pos.z + Math.cos(s.yaw) * 0.3); phase.push(rnd() * 6.28); }
  });
  crowd.frustumCulled = false; scene.add(crowd);
  if (!lamps.length) return;
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(lamps, 3)); pg.setAttribute('phase', new THREE.Float32BufferAttribute(phase, 1));
  const pm = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, px: { value: innerHeight * Math.min(devicePixelRatio, 2) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float phase; uniform float t, px; varying float b; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); b = .45+.55*pow(.5+.5*sin(t*1.4+phase*5.),3.); gl_PointSize = clamp(px*.11/-p.z, 1.5, 16.); gl_Position = projectionMatrix*p; }',
    fragmentShader: 'varying float b; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(vec3(1.,.97,.92)*b*(smoothstep(.5,.0,d)*.55+smoothstep(.2,.1,d)), 1.); }',
  });
  const pts = new THREE.Points(pg, pm); pts.frustumCulled = false; pts.onBeforeRender = () => { pm.uniforms.t.value = still ? 1 : performance.now() / 1000; }; scene.add(pts);
}
