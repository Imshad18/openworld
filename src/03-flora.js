// ---------------------------------------------------------------- trees, ferns, rocks, leaves
const WIND_V = `
  #ifdef USE_INSTANCING
  { vec3 wp = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz; float g = sin(uTime * .7 + wp.x * .05 + wp.z * .04) * .5 + .5; float a = aX.y * uWind;
    transformed.x += a * ((.25 + g) * .11 * sin(uTime * 1.5 + wp.x * .31 + wp.y * .2) + .022 * sin(uTime * 6.3 + wp.z * 2.9 + wp.y * 2.));
    transformed.z += a * ((.25 + g) * .08 * cos(uTime * 1.2 + wp.z * .27) + .018 * sin(uTime * 7.1 + wp.x * 3.1)); }
  #endif`;
/** leaves: soft crown normals, wind, and sunlight glowing through from behind */
function leafMat(tex, o = {}) {
  const S = tex[0].image.width.toFixed(1), m = new THREE.MeshStandardMaterial({ map: tex[0], normalMap: tex[1], side: THREE.DoubleSide, roughness: o.rough ?? .62, metalness: 0, alphaTest: .5, alphaToCoverage: !!o.a2c, envMapIntensity: o.env ?? 1 }); m.normalScale.set(o.bump ?? .7, o.bump ?? .7);
  const vert = sh => { sh.vertexShader = 'attribute vec3 aX; varying vec3 vX; uniform float uTime, uWind;\n' + inject(sh.vertexShader, 'begin_vertex', 'vX = aX;' + WIND_V); };
  const mip = `diffuseColor.a *= 1. + max(0., .5 * log2(max(dot(dFdx(vMapUv), dFdx(vMapUv)), dot(dFdy(vMapUv), dFdy(vMapUv))) * ${S} * ${S})) * ${(o.keep ?? .28).toFixed(2)};`;
  mk(m, sh => {
    vert(sh); sh.fragmentShader = 'varying vec3 vX; uniform float uTrans;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + mip + (o.green ? 'diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(.36, .52, .12)) * vec3(.80, 1.12, .34), .88);' : ''))
      .replace('#include <normal_fragment_begin>', SC.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
      void RE_Leaf(const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 CN, const in PhysicalMaterial M, inout ReflectedLight R){
        RE_Direct_Physical(L, P, N, V, CN, M, R); float b = saturate(dot(-N, L.direction)) * .55 + .28, s = pow(saturate(dot(-V, L.direction)), 3.);
        R.directDiffuse += L.color * M.diffuseColor * vec3(1.15, 1.02, .5) * (b + s * 1.7) * uTrans * RECIPROCAL_PI; }
      #undef RE_Direct
      #define RE_Direct RE_Leaf`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vX.x * vX.x; reflectedLight.indirectSpecular *= vX.x * vX.x * .55; reflectedLight.directDiffuse *= mix(.55, 1., vX.x);');
  }, { uTrans: { value: o.trans ?? 1.1 } });
  const dm = new THREE.MeshDepthMaterial({ map: tex[0], alphaTest: o.shade ?? .74, side: THREE.DoubleSide });
  mk(dm, sh => { vert(sh); sh.fragmentShader = 'varying vec3 vX;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + mip); }); m.userData.depth = dm; return m;
}
function woodMat(tex, o = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex[0], normalMap: tex[1], roughness: .92, metalness: 0 }); m.normalScale.set(1.5, 1.5);
  return mk(m, sh => {
    sh.vertexShader = 'attribute vec3 aX; varying vec3 vX; varying vec3 vWN; varying float vHt; varying vec3 vWp; uniform float uTime, uWind;\n' + inject(sh.vertexShader, 'begin_vertex', `vX = aX; vHt = position.y; ${WIND_V}
      #ifdef USE_INSTANCING
      vWN = normalize(mat3(instanceMatrix) * normal); vWp = (instanceMatrix * vec4(transformed, 1.)).xyz;
      #else
      vWN = normal; vWp = transformed;
      #endif`);
    sh.fragmentShader = 'varying vec3 vX, vWN, vWp; varying float vHt; uniform sampler2D tMoss, uNoise;\n' + inject(sh.fragmentShader, 'map_fragment', `
      float nz = texture2D(uNoise, vec2(vWp.x + vWp.z, vWp.y) * .35).r, base = exp(-max(vHt, 0.) * ${(o.log ? 0 : 1.1).toFixed(1)});
      float ms = smoothstep(.55, .85, nz * .75 + base * .5 + ${(o.log ? .3 : .16).toFixed(2)} * dot(vWN, normalize(vec3(-.5, ${o.log ? '1.2' : '.35'}, .7)))) * ${(o.moss ?? .85).toFixed(2)};
      vec3 mc = texture2D(tMoss, vec2(atan(vWN.z, vWN.x) * .5, vWp.y * .6)).rgb * 1.15; diffuseColor.rgb = mix(diffuseColor.rgb * mix(.42, 1., ${o.log ? '1.' : 'smoothstep(-.1, 1.1, vHt)'}), mc, ms);`)
      .replace('#include <aomap_fragment>', `float gao = ${o.log ? '1.' : 'mix(.4, 1., smoothstep(0., 1.6, vHt))'}; reflectedLight.indirectDiffuse *= gao; reflectedLight.indirectSpecular *= gao * .6;`);
  }, { tMoss: { value: T.moss[0] } });
}

/** broadleaf tree. lod 0 full, 1 mid, 2 far */
function growBroad(seed, o, lod) {
  const r = rng(seed), W = new Geo, F = new Geo, H = o.h, pts = [], rad = [], K = lod ? lod > 1 ? 5 : 8 : 16, bx = (r() - .5) * o.lean, bz = (r() - .5) * o.lean, ph = r() * 6;
  for (let i = 0; i <= K; i++) { const t = i / K, y = -.5 + (H * .93 + .5) * Math.pow(t, lod ? 1.15 : 1.45); const q = Math.max(y, 0) / H; pts.push(new V3(bx * q * q * H + Math.sin(q * 5 + ph) * .16 * q * 4, y, bz * q * q * H + Math.cos(q * 4 + ph) * .16 * q * 4)); rad.push(o.r * (1 - q * .86)); }
  W.tube(pts, rad, lod ? lod > 1 ? 5 : 8 : 20, .5, t => t * t * .8, o.flare, ph);
  const at = y => { let i = 0; while (i < K - 1 && pts[i + 1].y < y) i++; const t = clamp((y - pts[i].y) / (pts[i + 1].y - pts[i].y)); return [pts[i].clone().lerp(pts[i + 1], t), lerp(rad[i], rad[i + 1], t)]; };
  const cc = new V3(bx * H * .5, H * (o.cs + 1) / 2, bz * H * .5), cR = new V3(o.cr, H * (1 - o.cs) / 2 * 1.1, o.cr), N = new V3, up = new V3(0, 1, 0);
  const card = (p, dir, size) => {
    N.set(r() - .5, r() * .7 + .1, r() - .5).normalize(); const y = dir.clone().normalize(), x = new V3().crossVectors(y, N).normalize(), z = new V3().crossVectors(x, y), rel = p.clone().addScaledVector(y, size * .5).sub(cc), e = clamp(Math.hypot(rel.x / cR.x, rel.y / cR.y, rel.z / cR.z)), ao = clamp(.42 + .62 * e * e + .12 * rel.y / cR.y, .35, 1), n = rel.normalize().multiplyScalar(.9).add(z.multiplyScalar(z.y < 0 ? -.35 : .35)).add(new V3(0, .25, 0)).normalize(), s = size / 2, hu = r();
    const cv = (a, b, sw, bend) => { const q = p.clone().addScaledVector(x, a * s).addScaledVector(y, b * size).addScaledVector(up, bend * size); return F.v(q, n, (a + 1) / 2, b, ao, sw, hu); };
    if (lod === 0) { const a = cv(-1, 0, .3, 0), b = cv(1, 0, .3, 0), c = cv(1, .5, .7, -.02), d = cv(-1, .5, .7, -.02), e2 = cv(1, 1, 1, -.13), f = cv(-1, 1, 1, -.13); F.quad(a, b, c, d); F.quad(d, c, e2, f); } else F.quad(cv(-1, 0, .5, 0), cv(1, 0, .5, 0), cv(1, 1, .9, -.05), cv(-1, 1, .9, -.05));
  };
  if (lod === 2) { for (let i = 0; i < o.far; i++) { const a = i * 2.4 + r(), y = 2 * (i + .5) / o.far - 1, q = Math.sqrt(1 - y * y) * .62, p = cc.clone().add(new V3(Math.cos(a) * q * cR.x, y * cR.y * .72, Math.sin(a) * q * cR.z)), S = o.cr * (1.05 + r() * .35); const d = new V3(Math.cos(a) * .5, .8, Math.sin(a) * .5); p.addScaledVector(d, -S * .45); card(p, d, S); } return [W, F]; }
  const B = lod ? Math.round(o.br * .6) : o.br;
  for (let i = 0; i < B; i++) {
    const t = i / (B - 1), y = H * lerp(o.cs, .92, Math.pow(t, .9)), [p, rr] = at(y), a = i * 2.399 + r() * .6, el = lerp(.25, .95, t) + r() * .25, L = o.cr * (1.05 - .55 * t * t) * (.75 + r() * .45) * (o.low && t < .2 ? .8 : 1), dir = new V3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), S = lod ? 4 : 6, bp = [], brd = [];
    for (let k = 0; k <= S; k++) { const q = k / S; bp.push(p.clone().addScaledVector(dir, L * q).add(new V3((r() - .5) * .22 * L * q * .6, Math.sin(q * 2.2) * L * .1 - q * q * L * o.droop, (r() - .5) * .22 * L * q * .6))); brd.push(Math.max(.012, rr * .42 * (1 - q * .88))); }
    W.tube(bp, brd, lod ? 4 : 7, .5, q => t * t * .8 + q * .3);
    const nC = lod ? o.mid : o.cards;
    for (let k = 0; k < nC; k++) {
      const q = .28 + .72 * Math.sqrt((k + r()) / nC), s = q * S, j = Math.min(S - 1, s | 0), c = bp[j].clone().lerp(bp[j + 1], s - j), dd = dir.clone().multiplyScalar(.7).add(new V3(r() - .5, r() * .5 - .22, r() - .5).multiplyScalar(1.9)).normalize();
      if (!lod && k % 2) { const e = c.clone().addScaledVector(dd, L * .2 * (1.15 - q * .5)); e.y += .05; W.tube([c, c.clone().lerp(e, .5).add(new V3(0, .06, 0)), e], [.024, .015, .007], 3, .5, () => .6); card(e.addScaledVector(dd, -.12), dd, o.size * (.8 + r() * .5)); } else card(c, dd, (lod ? o.size * 1.75 : o.size) * (.8 + r() * .5));
    }
  }
  return [W, F];
}
function growSpruce(seed, o, lod) {
  const r = rng(seed), W = new Geo, F = new Geo, H = o.h, K = lod ? 5 : 12, pts = [], rad = []; for (let i = 0; i <= K; i++) { const t = i / K, y = -.5 + (H + .5) * Math.pow(t, 1.3), q = Math.max(0, y / H); pts.push(new V3(Math.sin(q * 3 + seed) * .12, y, Math.cos(q * 3) * .1)); rad.push(o.r * (1 - q * .96)); }
  W.tube(pts, rad, lod ? lod > 1 ? 5 : 7 : 16, .5, t => t * t * .5, .45, seed);
  if (lod === 2) { for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI, c = Math.cos(a), s = Math.sin(a), w = H * .235, y0 = H * o.cs * .75, y1 = H * 1.03; const q = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([x, y]) => F.v(new V3(x * c * w, lerp(y0, y1, y), x * s * w), new V3(x * c * .7 - s * .35, .4, x * s * .7 + c * .35).normalize(), (x + 1) / 2, 1 - y, .85, y * .6, 0)); F.quad(...q); } return [W, F]; }
  if (!lod) for (let i = 0; i < 26; i++) { const y = H * (.06 + r() * o.cs * 1.1), a = r() * TAU, L = .5 + r() * 1.4, p = new V3(Math.cos(a) * o.r * .8, y, Math.sin(a) * o.r * .8), e = p.clone().add(new V3(Math.cos(a) * L, -L * .25, Math.sin(a) * L)); W.tube([p, p.clone().lerp(e, .5).add(new V3(0, .05, 0)), e], [.026, .014, .004], 4, .5); }
  const whorls = lod ? 15 : 30;
  for (let i = 0; i < whorls; i++) {
    const t = i / (whorls - 1), y = H * lerp(o.cs, .985, t), L = H * .2 * Math.pow(1 - t, .75) * (.85 + r() * .3) + .35, M = lod ? 4 : t > .85 ? 4 : 6;
    for (let k = 0; k < M; k++) {
      const a = k / M * TAU + i * 1.1 + r() * .5, l = L * (.75 + r() * .4), dr = lerp(.38, -.35, t) + r() * .1, side = new V3(-Math.sin(a), 0, Math.cos(a)), w = l * (lod ? .62 : .46), hu = r(), roll = (r() - .5) * .7;
      if (!lod && t < .6) W.tube([new V3(0, y, 0), new V3(Math.cos(a) * l * .5, y - dr * l * .25, Math.sin(a) * l * .5)], [.035 * (1 - t) + .008, .012], 4, .5);
      const row = (q) => { const c = new V3(Math.cos(a) * l * q, y - dr * l * q * (.4 + .6 * q) + .16 * l * Math.pow(q, 3), Math.sin(a) * l * q), n = new V3(Math.cos(a) * .55, .85, Math.sin(a) * .55).normalize(), ao = clamp(.34 + q * .6 + t * .15, 0, 1); return [-1, 1].map(s => F.v(c.clone().addScaledVector(side, s * w).add(new V3(0, s * roll * w - .16 * w, 0)), n, (s + 1) / 2, 1 - q, ao, q * .55 + t * .2, hu)); };
      const S = lod ? 1 : 2; let p = row(0); for (let s = 1; s <= S; s++) { const q = row(s / S); F.quad(p[0], p[1], q[1], q[0]); p = q; }
    }
  }
  return [W, F];
}
function growFern(seed, lod) {
  const r = rng(seed), F = new Geo, n = lod ? 5 : 11; for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * .5, L = .62 + r() * .38, rise = .75 + r() * .55, w = L * .24, S = lod ? 2 : 6, sd = new V3(-Math.sin(a), 0, Math.cos(a)); let p; for (let k = 0; k <= S; k++) { const q = k / S, c = new V3(Math.cos(a) * L * q * .92, L * (rise * q - 1.05 * q * q * rise * .82), Math.sin(a) * L * q * .92), up = new V3(-Math.cos(a) * (rise - 1.7 * q) * .5, 1, -Math.sin(a) * (rise - 1.7 * q) * .5).normalize(); const row = [-1, 0, 1].map(s => F.v(c.clone().addScaledVector(sd, s * w).add(new V3(0, Math.abs(s) * w * .22, 0)), up.clone().addScaledVector(sd, s * .25).normalize(), (s + 1) / 2, 1 - q, .3 + .7 * q, q * .5, r())); if (p) { F.quad(p[0], p[1], row[1], row[0]); F.quad(p[1], p[2], row[2], row[1]); } p = row; } }
  return F;
}
const crossCards = (n, w, h, lean) => { const F = new Geo; for (let i = 0; i < n; i++) { const a = i / n * Math.PI + .3, c = Math.cos(a), s = Math.sin(a), up = new V3(0, 1, 0), o = (i - n / 2) * .03; F.quad(F.v(new V3(-c * w + o, -.03, -s * w), up, 0, 1, .35, 0, 0), F.v(new V3(c * w + o, -.03, s * w), up, 1, 1, .35, 0, 0), F.v(new V3(c * w + o + s * lean, h, s * w - c * lean), up, 1, 0, 1, .35, 0), F.v(new V3(-c * w + o + s * lean, h, -s * w - c * lean), up, 0, 0, 1, .35, 0)); } return F; };
function rockGeo(seed) { const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position, r = rng(seed), ox = r() * 50, v = new V3; const cuts = [...Array(9)].map(() => { const a = r() * TAU, y = r() * 1.6 - .8, q = Math.sqrt(1 - y * y * .99); return [new V3(Math.cos(a) * q, y, Math.sin(a) * q), .62 + r() * .25]; }); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of cuts) { const k = v.dot(n) - d; if (k > 0) v.addScaledVector(n, -k * .88); } const s = 1 + .22 * fbm(v.x * 1.6 + ox, v.y * 1.6 + v.z * 1.3, 4); p.setXYZ(i, v.x * s, v.y * s * .72, v.z * s); } g.deleteAttribute('uv'); g.computeVertexNormals(); const m = BufferMerge(g); m.computeVertexNormals(); const u = new Float32Array(m.attributes.position.count * 3).fill(1); m.setAttribute('aX', new THREE.BufferAttribute(u, 3)); return m; }
const BufferMerge = g => { g.deleteAttribute('normal'); return THREE.mergeVertices(g, 1e-4); };
function rockMat() {
  const m = new THREE.MeshStandardMaterial({ roughness: .86 });
  return mk(m, sh => { sh.vertexShader = 'varying vec3 vWp, vWN;\n' + inject(sh.vertexShader, 'begin_vertex', 'vWp = (instanceMatrix * vec4(position, 1.)).xyz; vWN = normalize(mat3(instanceMatrix) * normal);');
    sh.fragmentShader = 'varying vec3 vWp, vWN; uniform sampler2D uNoise, tMoss, tDirtN;\nvec3 rN;\n' + inject(inject(sh.fragmentShader, 'map_fragment', `vec3 b = pow(abs(vWN), vec3(4.)); b /= b.x + b.y + b.z; vec4 a = texture2D(uNoise, vWp.zy * .7) * b.x + texture2D(uNoise, vWp.xz * .7) * b.y + texture2D(uNoise, vWp.xy * .7) * b.z, f = texture2D(uNoise, vWp.zy * 3.) * b.x + texture2D(uNoise, vWp.xz * 3.) * b.y + texture2D(uNoise, vWp.xy * 3.) * b.z;
      vec3 st = mix(vec3(.10, .092, .08), vec3(.30, .28, .245), a.r * .6 + f.g * .5); st = mix(st, vec3(.42, .41, .33), smoothstep(.62, .7, a.b * .6 + f.r * .45) * .6); float mo = smoothstep(.5, .8, vWN.y * .55 + a.r * .6 + (f.b - .5) * .4); diffuseColor.rgb = mix(st, texture2D(tMoss, vWp.xz * .9 + vWp.y * .5).rgb * 1.2, mo);
      vec4 dn = texture2D(tDirtN, vWp.zy * .5) * b.x + texture2D(tDirtN, vWp.xz * .5) * b.y + texture2D(tDirtN, vWp.xy * .5) * b.z; rN = vec3(dn.xy - .5 + (f.rg - .5) * .5, 0.);`), 'normal_fragment_maps', 'normal = normalize(normal + (viewMatrix * vec4(rN.x, rN.y, -rN.x, 0.)).xyz * .9);'); }, { tMoss: { value: T.moss[0] }, tDirtN: { value: T.dirt[1] } });
}

const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const CS = 10; class Scatter {
  constructor(scene, geo, mat, radius, cap, gen, cast) { this.R = radius; this.cap = cap; this.gen = gen; this.cells = new Map; const m = this.mesh = new THREE.InstancedMesh(geo, mat, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = !!cast; if (mat.userData.depth) m.customDepthMaterial = mat.userData.depth; m.layers.set(1); scene.add(m); this.key = null; }
  update(x, z) { const cx = Math.floor(x / CS), cz = Math.floor(z / CS), k = cx + ',' + cz; if (k === this.key) return; this.key = k; const n = Math.ceil(this.R / CS); let o = 0; const M = this.mesh.instanceMatrix.array, C = this.mesh.instanceColor.array; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { if (i * i + j * j > (n + .3) ** 2) continue; const a = cx + i, b = cz + j, q = a + ',' + b; let c = this.cells.get(q); if (!c) { const r = rng(a * 73856093 ^ b * 19349663 ^ 77), m = [], l = []; if (Math.abs(a * CS) < HALF && Math.abs(b * CS) < HALF) this.gen(a * CS, b * CS, r, m, l); c = [new Float32Array(m), new Float32Array(l)]; this.cells.set(q, c); if (this.cells.size > 500) this.cells.delete(this.cells.keys().next().value); } const w = Math.min(c[0].length / 16, this.cap - o); M.set(c[0].subarray(0, w * 16), o * 16); C.set(c[1].subarray(0, w * 3), o * 3); o += w; } this.mesh.count = o; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; }
}
