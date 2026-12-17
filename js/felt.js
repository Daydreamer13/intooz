/* felt.js: bộ máy dựng đồ nỉ 3D (nỉ xù, mũi chỉ, cườm) bằng three.js.
   Mọi chi tiết được đặt trên mặt phẳng trải (x ngang, y cao) rồi uốn quanh vương miện. */
(function () {
  'use strict';
  const T = window.THREE;
  const Felt = (window.Felt = { ok: false });
  if (!T) return;

  const LITE = matchMedia('(max-width: 760px)').matches || (navigator.hardwareConcurrency || 8) <= 4;
  const TAU = Math.PI * 2;

  function rng(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  const V2 = (x, y) => new T.Vector2(x, y);

  /* ---------- Chất liệu ---------- */
  let TEX = null;
  function textures() {
    if (TEX) return TEX;
    const S = 512, r = rng(7);
    const bump = mk(S, S), tint = mk(S, S);
    const b = bump.getContext('2d'), t = tint.getContext('2d');
    b.fillStyle = '#808080'; b.fillRect(0, 0, S, S);
    t.fillStyle = '#efefef'; t.fillRect(0, 0, S, S);
    b.lineCap = t.lineCap = 'round';
    for (let i = 0; i < 6500; i++) {
      const x = r() * S, y = r() * S, a = r() * TAU, l = 8 + r() * 30, k = (r() - 0.5) * 16, up = r() > 0.5;
      const ex = Math.cos(a) * l, ey = Math.sin(a) * l, mx = ex / 2 - Math.sin(a) * k, my = ey / 2 + Math.cos(a) * k;
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        const X = x + ox, Y = y + oy;
        if (X < -50 || X > S + 50 || Y < -50 || Y > S + 50) continue;
        b.strokeStyle = up ? 'rgba(255,255,255,.20)' : 'rgba(0,0,0,.20)'; b.lineWidth = 1.6;
        b.beginPath(); b.moveTo(X, Y); b.quadraticCurveTo(X + mx, Y + my, X + ex, Y + ey); b.stroke();
        t.strokeStyle = up ? 'rgba(255,255,255,.22)' : 'rgba(150,140,150,.13)'; t.lineWidth = 1.2;
        t.beginPath(); t.moveTo(X, Y); t.quadraticCurveTo(X + mx, Y + my, X + ex, Y + ey); t.stroke();
      }
    }
    const F = 256, fz = mk(F, F), f = fz.getContext('2d');
    f.fillStyle = '#000'; f.fillRect(0, 0, F, F);
    for (let i = 0; i < 5200; i++) {
      const g = 60 + Math.floor(r() * 195), x = r() * F, y = r() * F, rad = 0.8 + r() * 0.9;
      f.fillStyle = `rgb(${g},${g},${g})`;
      f.beginPath(); f.arc(x, y, rad, 0, TAU); f.fill();
    }
    const tex = (c, srgb, rep) => {
      const q = new T.CanvasTexture(c);
      q.wrapS = q.wrapT = T.RepeatWrapping; q.repeat.set(rep, rep); q.anisotropy = 8;
      if (srgb) q.colorSpace = T.SRGBColorSpace;
      return q;
    };
    const fuzz = tex(fz, false, 2.4); fuzz.generateMipmaps = false; fuzz.minFilter = T.LinearFilter;
    return (TEX = { bump: tex(bump, false, 1.5), tint: tex(tint, true, 1.5), fuzz });
  }
  function feltMat(color, o) {
    const t = textures(), c = new T.Color(color);
    return new T.MeshPhysicalMaterial(Object.assign({
      color: c, map: t.tint, bumpMap: t.bump, bumpScale: 1.6, roughness: 1, metalness: 0,
      sheen: 0.55, sheenRoughness: 0.55, sheenColor: c.clone().lerp(new T.Color('#fff'), 0.45), envMapIntensity: 0.55
    }, o || {}));
  }
  const threadMat = () => new T.MeshPhysicalMaterial({ color: '#fff', roughness: 0.52, sheen: 0.6, sheenRoughness: 0.35, sheenColor: new T.Color('#fff'), envMapIntensity: 0.8 });
  const beadMat = () => new T.MeshPhysicalMaterial({ color: '#fff', roughness: 0.16, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.5 });
  const metalMat = (c) => new T.MeshPhysicalMaterial({ color: c, roughness: 0.22, metalness: 0.95, envMapIntensity: 1.7 });
  const satinMat = (c) => new T.MeshPhysicalMaterial({ color: c, roughness: 0.38, metalness: 0.05, sheen: 1, sheenRoughness: 0.3, sheenColor: new T.Color('#fff'), envMapIntensity: 0.9, side: T.DoubleSide });

  /* Lớp lông xù: nhiều bản sao phồng dần của bề mặt, mỗi lớp thưa hơn */
  function fuzz(geo, color, layers, len) {
    const g = new T.Group(), base = new T.Color(color), p = geo.attributes.position, n = geo.attributes.normal; g.name = 'xu';
    for (let k = 1; k <= layers; k++) {
      const q = geo.clone(), a = q.attributes.position, d = (len * k) / layers;
      for (let i = 0; i < a.count; i++) a.setXYZ(i, p.getX(i) + n.getX(i) * d, p.getY(i) + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d);
      const m = feltMat(base.clone().lerp(new T.Color('#fff'), 0.03 + (0.1 * k) / layers), { alphaMap: textures().fuzz, alphaTest: 0.3 + (0.6 * k) / layers, bumpMap: null });
      const mesh = new T.Mesh(q, m); mesh.receiveShadow = true; g.add(mesh);
    }
    return g;
  }

  /* ---------- Hình học ---------- */
  function smooth(geo, cos) {
    const p = geo.attributes.position, n = geo.attributes.normal, map = new Map(), out = new Float32Array(n.count * 3);
    const key = (i) => Math.round(p.getX(i) * 2e4) + '_' + Math.round(p.getY(i) * 2e4) + '_' + Math.round(p.getZ(i) * 2e4);
    for (let i = 0; i < p.count; i++) { const k = key(i); (map.get(k) || map.set(k, []).get(k)).push(i); }
    for (const ids of map.values()) for (const i of ids) {
      let x = 0, y = 0, z = 0; const a = n.getX(i), b = n.getY(i), c = n.getZ(i);
      for (const j of ids) { const u = n.getX(j), v = n.getY(j), w = n.getZ(j); if (a * u + b * v + c * w > cos) { x += u; y += v; z += w; } }
      const l = Math.hypot(x, y, z) || 1; out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l;
    }
    geo.setAttribute('normal', new T.BufferAttribute(out, 3));
  }
  function subdivide(geo) {
    const r = new T.BufferGeometry();
    for (const name of ['position', 'normal', 'uv']) {
      const A = geo.attributes[name], s = A.itemSize, src = A.array, n = A.count / 3, out = new Float32Array(n * 12 * s);
      let o = 0; const put = (a, b) => { for (let k = 0; k < s; k++) out[o++] = (src[a * s + k] + src[b * s + k]) / 2; };
      for (let t = 0; t < n; t++) { const a = t * 3, b = a + 1, c = a + 2; put(a, a); put(a, b); put(a, c); put(a, b); put(b, b); put(b, c); put(a, c); put(b, c); put(c, c); put(a, b); put(b, c); put(a, c); }
      r.setAttribute(name, new T.BufferAttribute(out, s));
    }
    return r;
  }
  function makeWrap(R, flare) {
    const p = new T.Vector3(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), m = new T.Matrix4(), q = new T.Quaternion(), out = { p, q };
    return function (x, y, z) {
      if (!R) { p.set(x, y, z); q.identity(); return out; }
      const a = x / R, s = Math.sin(a), c = Math.cos(a);
      const r = R + 0.011 * Math.sin(x * 3.1 + 0.8) + 0.006 * Math.sin(x * 7.3) + flare * y;
      Z.set(s, -flare, c).normalize(); X.set(c, 0, -s); Y.crossVectors(Z, X);
      p.set(r * s, y, r * c).addScaledVector(Z, z);
      m.makeBasis(X, Y, Z); q.setFromRotationMatrix(m);
      return out;
    };
  }
  const polar = (f, n) => { const a = []; for (let i = 0; i < n; i++) { const t = (i / n) * TAU, r = f(t); a.push(V2(r * Math.cos(t), r * Math.sin(t))); } return new T.Shape(a); };
  function roundPoly(pts, k) {
    const s = new T.Shape(), n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], p = b.clone().lerp(a, k), q = b.clone().lerp(c, k);
      if (i === 0) s.moveTo(p.x, p.y); else s.lineTo(p.x, p.y);
      s.quadraticCurveTo(b.x, b.y, q.x, q.y);
    }
    s.closePath(); return s;
  }
  function blob(cs) {
    return polar((t) => {
      const dx = Math.cos(t), dy = Math.sin(t); let best = 0.02;
      for (const [x, y, r] of cs) { const b = dx * x + dy * y, d = b * b - (x * x + y * y - r * r); if (d >= 0) best = Math.max(best, b + Math.sqrt(d)); }
      return best;
    }, 90);
  }
  const SH = {
    flower: (n) => polar((t) => 0.27 + 0.23 * Math.pow(Math.abs(Math.cos((t * n) / 2)), 0.65), n * 14),
    disc: (n) => (n ? polar((t) => 0.46 + 0.045 * Math.pow(Math.abs(Math.cos((t * n) / 2)), 0.6), n * 8) : polar(() => 0.5, 60)),
    oval: (a, b) => polar((t) => (a * b) / Math.hypot(b * Math.cos(t), a * Math.sin(t)), 48),
    star: (n, inner, k) => { const a = []; for (let i = 0; i < n * 2; i++) { const r = i % 2 ? inner : 0.5, t = Math.PI / 2 + (i * Math.PI) / n; a.push(V2(r * Math.cos(t), r * Math.sin(t))); } return roundPoly(a, k == null ? 0.18 : k); },
    heart: () => { const s = new T.Shape(); s.moveTo(0, -0.46); s.bezierCurveTo(-0.2, -0.26, -0.52, -0.04, -0.5, 0.18); s.bezierCurveTo(-0.48, 0.46, -0.12, 0.5, 0, 0.24); s.bezierCurveTo(0.12, 0.5, 0.48, 0.46, 0.5, 0.18); s.bezierCurveTo(0.52, -0.04, 0.2, -0.26, 0, -0.46); return s; },
    moon: () => { const a = []; for (let i = 0; i <= 26; i++) { const t = 0.75 + (i / 26) * (TAU - 1.5); a.push(V2(0.5 * Math.cos(t), 0.5 * Math.sin(t))); } for (let i = 1; i < 22; i++) { const t = TAU - 1.18 - (i / 22) * (TAU - 2.36); a.push(V2(0.2 + 0.37 * Math.cos(t), 0.37 * Math.sin(t))); } return new T.Shape(a); },
    cloud: () => blob([[0, 0.05, 0.27], [-0.27, -0.05, 0.2], [0.28, -0.04, 0.21], [-0.1, -0.1, 0.17], [0.12, -0.1, 0.17]]),
    leaf: () => { const s = new T.Shape(); s.moveTo(-0.5, 0); s.quadraticCurveTo(-0.05, 0.36, 0.5, 0); s.quadraticCurveTo(-0.05, -0.36, -0.5, 0); return s; },
    whale: () => { const s = new T.Shape(); s.moveTo(-0.5, -0.02); s.bezierCurveTo(-0.48, 0.3, 0.08, 0.36, 0.24, 0.04); s.bezierCurveTo(0.3, -0.03, 0.35, 0.04, 0.33, 0.14); s.bezierCurveTo(0.24, 0.18, 0.2, 0.28, 0.24, 0.36); s.bezierCurveTo(0.33, 0.36, 0.38, 0.3, 0.4, 0.25); s.bezierCurveTo(0.45, 0.31, 0.54, 0.33, 0.6, 0.29); s.bezierCurveTo(0.6, 0.18, 0.52, 0.13, 0.46, 0.11); s.bezierCurveTo(0.48, -0.18, 0.22, -0.3, -0.08, -0.29); s.bezierCurveTo(-0.34, -0.28, -0.5, -0.2, -0.5, -0.02); return s; },
    drop: () => { const s = new T.Shape(); s.moveTo(0, 0.5); s.bezierCurveTo(0.1, 0.22, 0.3, 0.06, 0.28, -0.18); s.bezierCurveTo(0.26, -0.42, -0.26, -0.42, -0.28, -0.18); s.bezierCurveTo(-0.3, 0.06, -0.1, 0.22, 0, 0.5); return s; },
    bar: (w, h) => roundPoly([V2(-w / 2, -h / 2), V2(w / 2, -h / 2), V2(w / 2, h / 2), V2(-w / 2, h / 2)], 0.08),
    pennant: () => roundPoly([V2(-0.36, 0.5), V2(0.36, 0.5), V2(0.36, -0.52), V2(0, -0.3), V2(-0.36, -0.52)], 0.05)
  };

  /* Thêu sa-tanh: quét chéo mặt chữ, mỗi đoạn nằm trong nét chữ thành một mũi chỉ */
  function satin(text, font, o) {
    o = Object.assign({ px: 170, weight: 400, grow: 9, step: 4.2, max: 34 }, o);
    const m = mk(8, 8).getContext('2d'); m.font = `${o.weight} ${o.px}px ${font}`;
    const b = m.measureText(text), pad = 26, L = Math.ceil(b.actualBoundingBoxLeft) + pad, up = Math.ceil(b.actualBoundingBoxAscent) + pad;
    const W = L + Math.ceil(b.actualBoundingBoxRight) + pad, H = up + Math.ceil(b.actualBoundingBoxDescent) + pad;
    const c = mk(Math.max(W, 4), Math.max(H, 4)), g = c.getContext('2d', { willReadFrequently: true });
    g.font = m.font; g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = g.lineCap = 'round'; g.lineWidth = o.grow;
    g.fillText(text, L, up); if (o.grow) g.strokeText(text, L, up);
    const d = g.getImageData(0, 0, c.width, c.height).data, at = (x, y) => x >= 0 && y >= 0 && x < c.width && y < c.height && d[(y * c.width + x) * 4 + 3] > 120;
    const r = rng(11), list = []; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, line = 0;
    for (let k = -c.height; k < c.width; k += o.step, line++) {
      let s = -1;
      for (let y = 0; y <= c.height; y++) {
        const on = y < c.height && at(Math.round(y + k), y);
        if (on && s < 0) s = y;
        if (!on && s >= 0) {
          const e = y - 1; let len = e - s;
          if (len > 3) {
            const parts = Math.max(1, Math.ceil((len * 1.414) / o.max)); let a = s; const off = parts > 1 && line % 2 ? 0.5 / parts : 0;
            for (let i = 0; i < parts; i++) {
              const z = i === parts - 1 ? e : s + len * ((i + 1) / parts - off) + (r() - 0.5) * 2;
              const j = (r() - 0.5) * 1.4;
              list.push([a + k + j, a, z + k + j, z]); a = z;
            }
            x0 = Math.min(x0, s + k); x1 = Math.max(x1, e + k); y0 = Math.min(y0, s); y1 = Math.max(y1, e);
          }
          s = -1;
        }
      }
    }
    if (!list.length) return { list: [], w: 0, h: 0, step: o.step };
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const out = list.map(([a, e, f, h]) => [a - cx, cy - e, f - cx, cy - h]).sort((p, q) => p[0] + p[2] - q[0] - q[2]);
    return { list: out, w: x1 - x0, h: y1 - y0, step: o.step };
  }

  /* ---------- Hộp đồ khâu ---------- */
  let GEO = null;
  function geos() {
    if (GEO) return GEO;
    const st = new T.CapsuleGeometry(0.5, 1, 2, LITE ? 5 : 7), p = st.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.55 * (1 - p.getY(i) * p.getY(i)));
    st.computeVertexNormals();
    const star = new T.ExtrudeGeometry(SH.star(5, 0.24, 0.05), { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 1, curveSegments: 2 });
    return (GEO = { stitch: st, ball: new T.SphereGeometry(1, LITE ? 10 : 14, LITE ? 7 : 10), tube: new T.CapsuleGeometry(0.5, 1, 2, LITE ? 6 : 8), star });
  }
  const _q = new T.Quaternion(), _m = new T.Matrix4(), _s = new T.Vector3(), _c = new T.Color(), AX = new T.Vector3(0, 0, 1);
  function instanced(geo, mat, items, wrap) {
    const mesh = new T.InstancedMesh(geo, mat, Math.max(items.length, 1));
    items.forEach((i, n) => {
      const { p, q } = wrap(i.x, i.y, i.z); _q.copy(q).multiply(new T.Quaternion().setFromAxisAngle(AX, i.a || 0));
      _s.set(i.sx, i.sy, i.sz); _m.compose(p, _q, _s); mesh.setMatrixAt(n, _m); mesh.setColorAt(n, _c.set(i.c));
    });
    mesh.count = items.length; mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    return mesh;
  }
  function asStitch(ax, ay, bx, by, z, w, c) {
    const dx = bx - ax, dy = by - ay;
    return { x: (ax + bx) / 2, y: (ay + by) / 2, z, a: Math.atan2(dy, dx) - Math.PI / 2, sx: w, sy: Math.hypot(dx, dy) / 2 + w * 0.2, sz: w * 0.8, c };
  }
  function Kit(wrap, z0) {
    const group = new T.Group(), st = [], bd = { ball: [], tube: [], star: [] }, k = { group, z0 };
    k.stitch = (ax, ay, bx, by, c, w, z) => st.push(asStitch(ax, ay, bx, by, z0 + (z || 0), w || 0.016, c));
    k.run = (pts, c, o) => {
      o = Object.assign({ len: 0.05, gap: 0.03, w: 0.016, z: 0 }, o);
      let acc = 0, start = null, pen = true;
      for (let i = 1; i < pts.length; i++) {
        let [x, y] = pts[i - 1]; const [X, Y] = pts[i]; let d = Math.hypot(X - x, Y - y); if (!start) start = [x, y];
        while (d > 1e-6) {
          const need = (pen ? o.len : o.gap) - acc, s = Math.min(need, d), t = s / d; x += (X - x) * t; y += (Y - y) * t; d -= s; acc += s;
          if (acc >= (pen ? o.len : o.gap) - 1e-6) { if (pen) k.stitch(start[0], start[1], x, y, c, o.w, o.z); start = [x, y]; pen = !pen; acc = 0; }
        }
      }
    };
    k.bead = (x, y, r, c, z) => bd.ball.push({ x, y, z: z0 + (z || 0) + r * 0.7, sx: r, sy: r, sz: r * 0.85, c });
    k.tube = (ax, ay, bx, by, r, c, z) => { const s = asStitch(ax, ay, bx, by, z0 + (z || 0) + r, r * 2, c); s.sz = r * 2; bd.tube.push(s); };
    k.sequin = (x, y, s, c, a, z) => bd.star.push({ x, y, z: z0 + (z || 0) + 0.004, a: a || 0, sx: s, sy: s, sz: s, c });
    k.piece = (shape, o) => {
      o = Object.assign({ x: 0, y: 0, s: 0.3, rot: 0, d: 0.016, b: 0.012, z: 0, color: '#fff', edge: null, edgeColor: '#fff', ew: 0.012 }, o);
      const inv = 1 / o.s;
      let g = new T.ExtrudeGeometry(shape, { depth: o.d * inv, bevelEnabled: true, bevelThickness: o.b * inv, bevelSize: o.b * inv, bevelOffset: -o.b * inv, bevelSegments: LITE ? 2 : 3, curveSegments: LITE ? 5 : 8 });
      smooth(g, 0.35); if (o.s > 0.16) g = subdivide(g); if (o.s > 0.4 && !LITE) g = subdivide(g);
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, cs = Math.cos(o.rot), sn = Math.sin(o.rot), N = new T.Vector3();
      const top = z0 + o.z + o.d + o.b * 2;
      for (let i = 0; i < p.count; i++) {
        const a = p.getX(i) * o.s, b = p.getY(i) * o.s, x = o.x + a * cs - b * sn, y = o.y + a * sn + b * cs, h = wrap(x, y, z0 + o.z + o.b + p.getZ(i) * o.s);
        N.set(n.getX(i) * cs - n.getY(i) * sn, n.getX(i) * sn + n.getY(i) * cs, n.getZ(i)).applyQuaternion(h.q);
        p.setXYZ(i, h.p.x, h.p.y, h.p.z); n.setXYZ(i, N.x, N.y, N.z); u.setXY(i, x, y);
      }
      const mesh = new T.Mesh(g, o.mat || feltMat(o.color)); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
      if (o.edge) {
        const per = shape.getLength() * o.s, cnt = Math.max(8, Math.round(per / (o.edge === 'run' ? 0.034 : 0.05)));
        const pts = shape.getSpacedPoints(cnt).map((v) => [o.x + (v.x * cs - v.y * sn) * o.s, o.y + (v.x * sn + v.y * cs) * o.s]);
        const sg = T.ShapeUtils.area(shape.getPoints(8)) > 0 ? 1 : -1, zt = o.z + o.d + o.b * 2 - 0.004;
        const ins = pts.map((q, i) => { const A = pts[(i + cnt - 1) % cnt], B = pts[(i + 1) % cnt], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1; return [(-dy / l) * sg, (dx / l) * sg]; });
        for (let i = 0; i < cnt; i++) {
          const q = pts[i], v = ins[i], e = o.in || 0.022;
          if (o.edge === 'run') { if (i % 2) continue; const q2 = pts[(i + 1) % cnt], v2 = ins[(i + 1) % cnt]; k.stitch(q[0] + v[0] * e, q[1] + v[1] * e, q2[0] + v2[0] * e, q2[1] + v2[1] * e, o.edgeColor, o.ew, zt); }
          else k.stitch(q[0] + v[0] * 0.002, q[1] + v[1] * 0.002, q[0] + v[0] * 0.034, q[1] + v[1] * 0.034, o.edgeColor, o.ew, zt - 0.002);
        }
      }
      return top - z0;
    };
    k.satin = (res, x, y, s, c, z) => { for (const [a, b, d, e] of res.list) k.stitch(x + a * s, y + b * s, x + d * s, y + e * s, c, res.step * s * 1.15, z); };
    k.finish = (plain) => {
      if (st.length) group.add(instanced(geos().stitch, threadMat(), st, wrap));
      if (bd.ball.length) group.add(instanced(geos().ball, plain ? threadMat() : beadMat(), bd.ball, wrap));
      if (bd.tube.length) group.add(instanced(geos().tube, beadMat(), bd.tube, wrap));
      if (bd.star.length) group.add(instanced(geos().star, new T.MeshPhysicalMaterial({ color: '#fff', roughness: 0.25, metalness: 0.45, clearcoat: 1, envMapIntensity: 1.8 }), bd.star, wrap));
      return group;
    };
    return k;
  }

  /* ---------- Họa tiết ---------- */
  const MO = {
    flower(k, x, y, s, c, c2, n, dot) { const t = k.piece(SH.flower(n || 5), { x, y, s, color: c, rot: x * 3 }); for (let i = 0; i < (n || 5); i++) { const a = x * 3 + (i / (n || 5)) * TAU; k.stitch(x + Math.cos(a) * s * 0.16, y + Math.sin(a) * s * 0.16, x + Math.cos(a) * s * 0.34, y + Math.sin(a) * s * 0.34, c2, 0.011, t); } k.piece(SH.disc(), { x, y, s: s * 0.32, color: c2, z: t - 0.006, d: 0.012 }); if (dot) k.bead(x, y, s * 0.085, dot, t + 0.03); },
    butterfly(k, x, y, s, c, c2, dot) {
      for (const d of [-1, 1]) { const t = k.piece(SH.oval(0.5, 0.36), { x: x + d * s * 0.27, y: y + s * 0.14, s: s * 0.66, rot: d * 0.65, color: c, edge: 'run', edgeColor: c2, in: 0.018, ew: 0.009 }); k.piece(SH.oval(0.5, 0.38), { x: x + d * s * 0.21, y: y - s * 0.2, s: s * 0.46, rot: -d * 0.7, color: c2 }); if (dot) k.bead(x + d * s * 0.3, y + s * 0.16, s * 0.05, dot, t); }
      for (let i = 0; i < 5; i++) k.bead(x, y + s * (0.22 - i * 0.12), s * 0.065, i % 2 ? '#FFD23F' : '#D61F5C', 0.03);
      k.stitch(x, y + s * 0.28, x - s * 0.14, y + s * 0.48, c2, 0.009); k.stitch(x, y + s * 0.28, x + s * 0.14, y + s * 0.48, c2, 0.009);
    },
    sun(k, x, y, s, c, c2) { const t = k.piece(SH.disc(), { x, y, s: s * 0.56, color: c, edge: 'run', edgeColor: c2, in: 0.026 }); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, r = i % 2 ? 0.58 : 0.48; k.stitch(x + Math.cos(a) * s * 0.34, y + Math.sin(a) * s * 0.34, x + Math.cos(a) * s * r, y + Math.sin(a) * s * r, c2, 0.016); } k.run(arc(x, y - s * 0.02, s * 0.12, Math.PI * 1.15, Math.PI * 1.85), '#B3261E', { len: 0.02, gap: 0.004, w: 0.011, z: t }); k.bead(x - s * 0.09, y + s * 0.06, s * 0.028, '#5B2333', t); k.bead(x + s * 0.09, y + s * 0.06, s * 0.028, '#5B2333', t); },
    moon(k, x, y, s, c, c2) { k.piece(SH.moon(), { x, y, s, rot: 0.35, color: c, edge: 'run', edgeColor: c2, in: 0.02 }); },
    star(k, x, y, s, c, c2, n) { const t = k.piece(SH.star(n || 5, n === 4 ? 0.17 : 0.25), { x, y, s, rot: x * 0.7, color: c }); const m = n || 5; for (let i = 0; i < m; i++) { const a = Math.PI / 2 + x * 0.7 + (i / m) * TAU; k.stitch(x + Math.cos(a) * s * 0.05, y + Math.sin(a) * s * 0.05, x + Math.cos(a) * s * 0.33, y + Math.sin(a) * s * 0.33, c2, 0.011, t); } },
    cloud(k, x, y, s, c, c2) { k.piece(SH.cloud(), { x, y, s, color: c, edge: 'run', edgeColor: c2, in: 0.022 }); },
    heart(k, x, y, s, c, c2) { k.piece(SH.heart(), { x, y, s, rot: -0.2, color: c, edge: 'run', edgeColor: c2, in: 0.022 }); },
    whale(k, x, y, s, c, c2) { const t = k.piece(SH.whale(), { x, y, s, color: c, edge: 'run', edgeColor: c2, in: 0.02 }); k.bead(x - s * 0.28, y + s * 0.02, s * 0.035, '#16213A', t); for (let i = 0; i < 4; i++) k.stitch(x - s * (0.34 - i * 0.1), y - s * 0.15, x - s * (0.31 - i * 0.1), y - s * 0.24, '#fff', 0.01, t); k.run(arc(x - s * 0.28, y + s * 0.42, s * 0.09, 0, Math.PI), '#fff', { len: 0.018, gap: 0.006, w: 0.011 }); k.run(arc(x - s * 0.1, y + s * 0.42, s * 0.09, 0, Math.PI), '#fff', { len: 0.018, gap: 0.006, w: 0.011 }); },
    candle(k, x, y, s, c, c2) { const t = k.piece(SH.bar(0.26, 0.72), { x, y: y - s * 0.14, s, color: c }); for (let i = 0; i < 4; i++) k.stitch(x - s * 0.1, y - s * (0.4 - i * 0.16), x + s * 0.1, y - s * (0.32 - i * 0.16), c2, 0.012, t); k.stitch(x, y + s * 0.23, x, y + s * 0.3, '#5B2333', 0.01); k.piece(SH.drop(), { x, y: y + s * 0.44, s: s * 0.32, color: '#FFC21A' }); k.piece(SH.drop(), { x, y: y + s * 0.41, s: s * 0.16, color: '#F0502D', z: 0.03 }); },
    weed(k, x, y, s, c) { for (const d of [-0.09, 0.07]) { const a = []; for (let i = 0; i <= 18; i++) a.push([x + d * s + Math.sin(i * 0.62 + d * 9) * 0.022, y + (i / 18) * s * (d < 0 ? 0.95 : 0.66)]); k.run(a, c, { len: 0.036, gap: 0.003, w: 0.02 }); } },
    sprig(k, x, y, s, c) { k.run([[x, y - s * 0.5], [x + s * 0.06, y], [x, y + s * 0.42]], c, { len: 0.034, gap: 0.004, w: 0.015 }); for (let i = 0; i < 4; i++) { const d = i % 2 ? 1 : -1; k.piece(SH.leaf(), { x: x + d * s * 0.17, y: y - s * 0.26 + i * s * 0.18, s: s * 0.32, rot: d > 0 ? 0.6 : Math.PI - 0.6, color: c, b: 0.008, d: 0.008 }); } },
    rainbow(k, x, y, s) { ['#E8384F', '#FF9F1C', '#FFD93D', '#3DBE6C', '#3E8EE0'].forEach((c, i) => k.run(arc(x, y - s * 0.2, s * (0.5 - i * 0.07), 0, Math.PI), c, { len: 0.034, gap: 0.002, w: s * 0.075 })); }
  };
  function arc(x, y, r, a, b) { const o = []; for (let i = 0; i <= 24; i++) { const t = a + ((b - a) * i) / 24; o.push([x + r * Math.cos(t), y + r * Math.sin(t)]); } return o; }

  /* ---------- Vương miện ---------- */
  const R = 1, FL = 0.07, E = 0.03, X1 = 2.62, GAP = 0.75;
  const PEAK = [1.14, 0.94, 0.86, 0.8, 0.74];
  function outline(shape) {
    return function (x) {
      const i = Math.round(x / GAP), t = (x - i * GAP) / (GAP / 2), p = PEAK[Math.min(4, Math.abs(i))], v = 0.6;
      const f = shape === 'may' ? Math.pow(Math.max(0, Math.cos((t * Math.PI) / 2)), 0.62) : Math.pow(1 - Math.abs(t), 1.28);
      return v + (p - v) * f * (shape === 'may' ? 0.9 : 1);
    };
  }
  function crownGeo(h, wrap) {
    const Nu = LITE ? 260 : 560, prof = [], rd = 3, mid = LITE ? 6 : 9;
    for (let i = 0; i <= rd; i++) prof.push([0, -Math.PI / 2 + (i / rd) * (Math.PI / 2)]);
    for (let i = 1; i < mid; i++) prof.push([i / mid, 0]);
    for (let i = 0; i <= rd; i++) prof.push([1, (i / rd) * (Math.PI / 2)]);
    const half = prof.length, loop = half * 2, pos = [], uv = [], idx = [];
    for (let u = 0; u <= Nu; u++) {
      const x = -X1 + (2 * X1 * u) / Nu, H = h(x);
      for (let j = 0; j < loop; j++) {
        const inner = j >= half, [t, a] = prof[inner ? loop - 1 - j : j];
        const y = t === 0 ? E + E * Math.sin(a) : t === 1 ? H - E + E * Math.sin(a) : E + t * (H - 2 * E), z = E * Math.cos(a) * (inner ? -1 : 1);
        const { p } = wrap(x, y, z); pos.push(p.x, p.y, p.z); uv.push(x + (inner ? 0.37 : 0), y);
      }
    }
    for (let u = 0; u < Nu; u++) for (let j = 0; j < loop; j++) { const a = u * loop + j, b = u * loop + ((j + 1) % loop), c = a + loop, d = b + loop; idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  function pompom(c, r) {
    const g = new T.SphereGeometry(r, LITE ? 18 : 26, LITE ? 12 : 18), m = new T.Mesh(g, feltMat(c)), o = new T.Group(); m.castShadow = true; o.add(m);
    const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 0.7, u.getY(i) * 0.35);
    o.add(fuzz(g, c, LITE ? 6 : 10, r * 0.42)); return o;
  }
  const THEME = {
    vuon: { set: (k, i, d, x, y, c) => { const j = (i + (d > 0 ? 0 : 3)) % 5; if (j === 0) MO.flower(k, x, y, 0.36, c.a, c.b, 5, c.bead); else if (j === 1) MO.butterfly(k, x, y + 0.06, 0.34, c.c, c.a, c.bead); else if (j === 2) MO.sprig(k, x, y, 0.42, '#3F9B4B'); else if (j === 3) MO.flower(k, x, y - 0.02, 0.33, '#FFFDF6', '#FFC21A', 8, c.bead); else MO.heart(k, x, y, 0.22, c.a, c.b); }, top: (k, c) => MO.flower(k, 0, 0.84, 0.23, c.c, c.b, 5, c.bead), low: (k, half) => vine(k, '#3F9B4B', half) },
    bien: { set: (k, i, d, x, y, c) => { const j = (i + (d > 0 ? 0 : 2)) % 4; if (j === 0) MO.whale(k, x, y, 0.4, '#63C5EA', '#FFFFFF'); else if (j === 1) { k.piece(SH.star(5, 0.23, 0.3), { x, y, s: 0.3, rot: 0.3, color: '#FF8A5B', edge: 'run', edgeColor: '#FFE3C2', in: 0.03 }); } else if (j === 2) MO.weed(k, x, 0.08, 0.5, '#4CC38A'); else { MO.weed(k, x - 0.06, 0.08, 0.4, '#F2698B'); k.piece(SH.oval(0.5, 0.34), { x: x + 0.1, y: y + 0.08, s: 0.2, color: '#FFD23F', edge: 'run', edgeColor: '#F0502D', in: 0.02 }); k.piece(SH.star(3, 0.2, 0.2), { x: x + 0.215, y: y + 0.08, s: 0.12, rot: 0.52, color: '#FFD23F' }); } }, top: (k) => k.piece(SH.star(5, 0.23, 0.3), { x: 0, y: 0.83, s: 0.24, color: '#FFD98A', edge: 'run', edgeColor: '#F0704A', in: 0.026 }), low: (k) => wave(k, '#EAF8FF') },
    troi: { set: (k, i, d, x, y, c) => { const j = (i + (d > 0 ? 0 : 2)) % 5; if (j === 0) MO.moon(k, x, y, 0.32, '#FFF0B8', '#E9A400'); else if (j === 1) MO.cloud(k, x, y, 0.4, '#FFFFFF', '#8EC9EE'); else if (j === 2) MO.star(k, x, y + 0.04, 0.3, '#FFD23F', '#F0502D'); else if (j === 3) { MO.rainbow(k, x, y + 0.02, 0.42); MO.cloud(k, x - 0.17, y - 0.09, 0.17, '#FFFFFF', '#8EC9EE'); } else MO.star(k, x, y, 0.22, '#FFFFFF', '#7A5CC8', 4); }, top: (k) => MO.sun(k, 0, 0.83, 0.3, '#FFC21A', '#F0502D'), low: () => {} },
    sinhnhat: { set: (k, i, d, x, y, c) => { const cs = ['#F2698B', '#63C5EA', '#FFC21A', '#7A5CC8', '#4CC38A'], j = (i * 2 + (d > 0 ? 0 : 1)) % 5; MO.candle(k, x - 0.1, y, 0.42, cs[j], '#FFFFFF'); MO.candle(k, x + 0.1, y - 0.02, 0.38, cs[(j + 2) % 5], '#FFFFFF'); }, top: (k, c, s) => { const t = k.piece(SH.disc(14), { x: 0, y: 0.83, s: 0.3, color: '#FFFDF6', edge: 'run', edgeColor: c.a, in: 0.03 }), r = satin(String(s.tuoi), '"Sansita Swashed"', { grow: 0, weight: 800, step: 5 }); k.satin(r, 0, 0.83, 0.15 / Math.max(r.h, r.w * 0.9, 1), c.a, t); }, low: (k) => confetti(k) }
  };
  function vine(k, c, half) { for (const d of [-1, 1]) { const a = []; for (let i = 0; i <= 70; i++) { const x = d * i * 0.0365; a.push([x, 0.115 + 0.028 * Math.sin(x * 9)]); } k.run(a, c, { len: 0.044, gap: 0.006, w: 0.015 }); for (let i = 3; i < 68; i += 7) { const [x, y] = a[i]; if (Math.abs(x) < half + 0.1) continue; k.piece(SH.leaf(), { x: x + d * 0.02, y: y + (i % 2 ? 0.045 : -0.03), s: 0.1, rot: d > 0 ? (i % 2 ? 0.9 : -0.8) : Math.PI - (i % 2 ? 0.9 : -0.8), color: c, b: 0.006, d: 0.006 }); } } }
  function wave(k, c) { for (const o of [0, 1]) { const a = []; for (let i = 0; i <= 240; i++) { const x = -2.5 + (5 * i) / 240; a.push([x, 0.1 + o * 0.045 + 0.02 * Math.sin(x * 8 + o * 1.4)]); } k.run(a, o ? '#9BE3F5' : c, { len: 0.05, gap: 0.022, w: 0.014 }); } }
  function confetti(k) { const r = rng(5), cs = ['#F2698B', '#63C5EA', '#FFC21A', '#4CC38A', '#FFFFFF']; for (let i = 0; i < 46; i++) { const x = -2.45 + (4.9 * i) / 46, y = 0.1 + r() * 0.05, a = r() * 3; k.stitch(x, y, x + Math.cos(a) * 0.045, y + Math.sin(a) * 0.045, cs[i % 5], 0.018); } }

  const FONT_TEN = '"Playwrite VN"';
  function buildCrown(s) {
    const wrap = makeWrap(R, FL), h = outline(s.dang), g = new T.Group(), z0 = E, small = s.tuoi < 3;
    const geo = crownGeo(h, wrap), body = new T.Mesh(geo, feltMat(s.mau)); body.castShadow = body.receiveShadow = true; g.add(body);
    g.add(fuzz(geo, s.mau, LITE ? 4 : 7, 0.015));
    const pal = { a: s.phu[0], b: s.phu[1], c: s.phu[2], bead: small ? null : '#FFE27A' }, k = Kit(wrap, z0);

    // Viền khâu mũi chăn (blanket stitch)
    let last = null, acc = 0; const step = 0.075; let px = -X1, py = h(-X1);
    for (let x = -X1; x <= X1; x += 0.004) {
      const y = h(x); acc += Math.hypot(x - px, y - py); px = x; py = y;
      if (acc >= step) {
        acc = 0; const sl = (h(x + 0.01) - h(x - 0.01)) / 0.02, l = Math.hypot(1, sl), nx = sl / l, ny = -1 / l;
        k.stitch(x, y - 0.004, x + nx * 0.075, y + ny * 0.075, s.chi, 0.018, 0.012);
        if (last) k.stitch(last[0], last[1] + 0.006, x, y + 0.006, s.chi, 0.017, -E * 0.7); last = [x, y];
      }
    }
    for (let x = -X1 + 0.04; x < X1; x += 0.1) k.stitch(x, 0.004, x, 0.06, s.chi, 0.017, 0.012);

    // Tên thêu
    const res = s.ten ? satin(s.ten, FONT_TEN, { grow: 10 }) : { list: [], w: 0, h: 0, step: 4 };
    const sc = res.w ? Math.min(1.92 / res.w, 0.42 / res.h, 0.0026) : 0, half = (res.w * sc) / 2, cy = 0.375;
    const items = res.list.map(([a, b, c, d]) => asStitch(a * sc, cy + b * sc, c * sc, cy + d * sc, z0 + 0.016, res.step * sc * 1.25, s.chi));
    const name = instanced(geos().stitch, threadMat(), items, wrap); g.add(name);

    // Họa tiết hai bên
    const th = THEME[s.chude] || THEME.vuon, taken = []; let x = Math.max(half + 0.27, 0.5), i = 0;
    while (x < 2.4) { for (const d of [-1, 1]) { th.set(k, i, d, d * x, 0.37, pal); taken.push([d * x, 0.37, 0.25]); } x += 0.47; i++; }
    th.top(k, pal, s); taken.push([0, 0.84, 0.19]); th.low(k, half);

    // Cườm rải: bé dưới 3 tuổi thì thay bằng nút chỉ, không đính hạt
    const r = rng(21), cs = ['#FFE27A', '#FF6F91', '#7ED6F2', '#FFFFFF', '#B79CFF', '#7BE0A7']; let n = 0;
    for (let t = 0; t < 1600 && n < (LITE ? 60 : 92); t++) {
      const X = (r() * 2 - 1) * 2.5, Y = 0.18 + r() * 0.85; if (Y > h(X) - 0.11) continue;
      if (Math.abs(X) < half + 0.07 && Y > cy - 0.25 && Y < cy + 0.27) continue;
      if (taken.some(([a, b, q]) => Math.hypot(X - a, Y - b) < q)) continue;
      taken.push([X, Y, 0.075]); const c = cs[n % 6], kind = r();
      if (small) k.bead(X, Y, 0.013, c); else if (kind < 0.55) k.bead(X, Y, 0.017 + r() * 0.008, c); else if (kind < 0.8) { const a = r() * 3; k.tube(X, Y, X + Math.cos(a) * 0.055, Y + Math.sin(a) * 0.055, 0.009, c); } else k.sequin(X, Y, 0.072, ['#F2C14E', '#E98BB1', '#8FD3E8'][n % 3], r() * 3);
      n++;
    }
    // Chóp
    const chop = small ? 'tron' : s.chop;
    if (chop !== 'tron') for (let j = -3; j <= 3; j++) {
      const X = j * GAP, Y = h(X);
      if (chop === 'pompom') { const p = pompom(s.bong, 0.08); p.position.copy(wrap(X, Y + 0.045, 0).p); p.rotation.set(j, j * 2, 0); g.add(p); }
      else { const b = new T.Mesh(geos().ball, beadMat()); b.material.color.set(cs[(j + 6) % 6]); b.scale.setScalar(0.042); b.position.copy(wrap(X, Y + 0.035, 0).p); b.castShadow = true; g.add(b); }
    }
    g.add(k.finish(small));

    // Ruy băng buộc sau
    for (const d of [-1, 1]) {
      const A = wrap(d * (X1 - 0.05), 0.2, 0).p.clone(), cv = new T.CatmullRomCurve3([A, new T.Vector3(d * 0.2, 0.16, -1.1), new T.Vector3(d * 0.3, 0.09, -1.38), new T.Vector3(d * 0.56, 0.07, -1.5), new T.Vector3(d * 0.74, 0.065, -1.24)]);
      const pos = [], idx = [], N = 60; for (let j = 0; j <= N; j++) { const q = cv.getPoint(j / N), w = 0.06, b = Math.sin(j * 0.32) * 0.02; pos.push(q.x, q.y + w, q.z + b, q.x, q.y - w, q.z - b); if (j < N) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); rg.setIndex(idx); rg.computeVertexNormals();
      const m = new T.Mesh(rg, satinMat(s.bong)); m.castShadow = true; g.add(m);
    }
    g.userData = { name, items, wrap, half };
    return g;
  }

  /* ---------- Món đi kèm ---------- */
  function strip(w, l, o) { const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, -l); s.lineTo(0, -l + w * 0.45); s.lineTo(-w / 2, -l); s.closePath(); const m = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false, steps: 1 }), o.felt ? feltMat(o.c) : satinMat(o.c)); m.position.set(o.x, o.y, o.z); m.rotation.z = o.r; m.castShadow = m.receiveShadow = true; return m; }
  function letterBead(ch, c) {
    const cv = mk(128, 128), g = cv.getContext('2d'); g.fillStyle = '#fffaf2'; g.fillRect(0, 0, 128, 128); g.fillStyle = c; g.font = '800 88px "Sansita Swashed"'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(ch, 64, 94);
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; const side = new T.MeshPhysicalMaterial({ color: '#fffaf2', roughness: 0.25, clearcoat: 0.8 });
    const f = side.clone(); f.map = t; const m = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.34, 28), [side, f, side]); m.rotation.set(Math.PI / 2, Math.PI / 2, 0); m.castShadow = true; const o = new T.Group(); o.add(m); return o;
  }
  const flat = makeWrap(0);
  const PROD = {
    huyhieu(s) {
      const k = Kit(flat, 0), g = new T.Group();
      [['#DFE67E', -0.27, 0.3, 1], ['#F2698B', -0.13, 0.14, 0], ['#B79CFF', 0, 0, 0], ['#FFC21A', 0.13, -0.14, 0], ['#8ED8E8', 0.27, -0.3, 1]].forEach(([c, x, r, f], i) => g.add(strip(0.17, 0.82 + (i % 2) * 0.08, { c, x, y: 0.0, z: -0.05 + (i % 2) * 0.014, r: -r, felt: f })));
      const t1 = k.piece(SH.disc(22), { y: 0.22, s: 1.12, color: '#C9155B', d: 0.03, edge: 'run', edgeColor: '#DFE67E', in: 0.07, ew: 0.024 });
      const t2 = k.piece(SH.disc(), { y: 0.22, s: 0.8, color: '#F79AC0', z: t1, d: 0.025, edge: 'run', edgeColor: '#C9155B', in: 0.045, ew: 0.02 }) ;
      const ten = (s.ten || 'INTO OZ').toUpperCase().split(/\s+/).filter(Boolean).slice(0, 3), rows = ten.length, cols = ['#E3263D', '#1F7FC4', '#E08A00', '#3F9B4B', '#7A5CC8'];
      ten.forEach((w, j) => { const ls = [...w.slice(0, 8)], sz = Math.min(rows > 1 ? 0.14 : 0.2, 0.62 / ls.length); ls.forEach((ch, i) => { const b = letterBead(ch, cols[(i + j) % 5]); b.scale.setScalar(sz); b.position.set((i - (ls.length - 1) / 2) * sz * 1.08, 0.24 + ((rows - 1) / 2 - j) * 0.15 - Math.pow((i - (ls.length - 1) / 2) / ls.length, 2) * 0.1, t2 + 0.03); b.rotation.z = (((i * 37) % 5) - 2) * 0.05; g.add(b); }); });
      const r = rng(4); for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + r() * 0.2, q = 0.26 + r() * 0.06; const x = Math.cos(a) * q, y = 0.22 + Math.sin(a) * q; if (Math.abs(y - 0.24) < 0.1 * rows && Math.abs(x) > 0.2) continue; if (i % 4 === 0) k.sequin(x, y, 0.1, '#F2C14E', a, t2); else k.bead(x, y, 0.018, ['#FFE27A', '#7ED6F2', '#fff', '#B79CFF'][i % 4], t2); }
      g.add(k.finish()); return g;
    },
    duaphep() {
      const g = new T.Group(), k = Kit(flat, 0.07), sh = SH.star(5, 0.26, 0.16);
      const puff = new T.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.13, bevelSize: 0.11, bevelOffset: -0.11, bevelSegments: 9, curveSegments: 10 }); smooth(puff, 0.2);
      const m = new T.Mesh(puff, feltMat('#7A5CC8')); m.scale.setScalar(1.02); m.position.set(0, 0.36, 0); m.castShadow = m.receiveShadow = true; const st = new T.Group(); st.add(m); st.add(fuzz(puff, '#7A5CC8', LITE ? 3 : 5, 0.016)); st.children[1].position.copy(m.position); st.children[1].scale.setScalar(1.02); g.add(st);
      const pts = sh.getSpacedPoints(64).map((v) => [v.x * 1.0, 0.36 + v.y * 1.0]); for (let i = 0; i < 64; i++) { const [x, y] = pts[i], dx = x, dy = y - 0.36, l = Math.hypot(dx, dy); k.stitch(x, y, x - (dx / l) * 0.05, y - (dy / l) * 0.05, '#E9A3F0', 0.016, -0.02); }
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, q = i % 2 ? 0.2 : 0.13; k.tube(Math.cos(a) * 0.045, 0.36 + Math.sin(a) * 0.045, Math.cos(a) * q, 0.36 + Math.sin(a) * q, 0.011, i % 2 ? '#FF6F91' : '#FFC21A', 0.1); } k.bead(0, 0.36, 0.034, '#FFE27A', 0.1);
      for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + (i / 5) * TAU, b = new T.Mesh(geos().ball, metalMat('#E8B23A')); b.scale.setScalar(0.04); b.position.set(Math.cos(a) * 0.5, 0.36 + Math.sin(a) * 0.5, 0.02); b.castShadow = true; g.add(b); }
      const rod = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 1.05, 16), new T.MeshPhysicalMaterial({ color: '#D9B184', roughness: 0.7 })); rod.position.set(0, -0.44, 0); rod.castShadow = true; g.add(rod);
      [['#DDF1F5', -0.5, 0.62], ['#E9A3F0', -0.25, 0.8], ['#DFE67E', 0.24, 0.76], ['#8ED8E8', 0.48, 0.6]].forEach(([c, r, l], i) => g.add(strip(0.085, l, { c, x: 0, y: 0.02, z: 0.05 + i * 0.012, r })));
      for (const d of [-1, 1]) { const b = new T.Mesh(new T.TorusGeometry(0.085, 0.026, 8, 24), satinMat('#F2698B')); b.scale.set(1.25, 0.72, 1); b.position.set(d * 0.1, 0.02, 0.11); b.rotation.z = d * 0.35; b.castShadow = true; g.add(b); } const kn = new T.Mesh(geos().ball, satinMat('#F2698B')); kn.scale.setScalar(0.042); kn.position.set(0, 0.02, 0.13); g.add(kn);
      g.add(k.finish()); g.rotation.z = -0.22; g.scale.setScalar(0.84); g.position.y = 0.04; return g;
    },
    charm() {
      const g = new T.Group(), k = Kit(flat, 0), t = k.piece(SH.pennant(), { y: -0.1, s: 1.08, color: '#FFC21A', d: 0.03, edge: 'whip', edgeColor: '#B79CFF', ew: 0.02 });
      const q = Kit(flat, t); MO.heart(q, 0.16, -0.26, 0.24, '#E3263D', '#FFFFFF'); MO.flower(q, 0.0, 0.17, 0.28, '#7BC47F', '#F2698B', 5, '#FFE27A'); MO.star(q, -0.18, -0.27, 0.27, '#C9155B', '#FFB3CC', 4); q.piece(SH.leaf(), { x: -0.2, y: 0.04, s: 0.24, rot: 2.2, color: '#F79AC0', edge: 'run', edgeColor: '#C9155B', in: 0.02 }); MO.flower(q, 0.21, 0.04, 0.2, '#F0702D', '#FFD23F', 5, '#fff');
      [[-0.27, 0.3], [0.27, 0.32], [0.05, -0.08], [-0.05, -0.2], [0.29, -0.12], [-0.3, -0.1], [-0.28, -0.46], [0.29, -0.46]].forEach(([x, y], i) => q.bead(x, y, 0.022, ['#FF6F91', '#7ED6F2', '#fff', '#B79CFF'][i % 4]));
      const pin = new T.CatmullRomCurve3([[-0.52, 0.46], [-0.3, 0.455], [0.35, 0.45], [0.5, 0.455], [0.585, 0.5], [0.585, 0.585], [0.5, 0.61], [0.46, 0.55], [0.4, 0.55], [0.1, 0.6], [-0.42, 0.62]].map(([x, y]) => new T.Vector3(x, y, y > 0.5 ? 0.06 : 0.085))), gold = metalMat('#E2B04A');
      const pm = new T.Mesh(new T.TubeGeometry(pin, 120, 0.017, 10), gold); pm.castShadow = true; g.add(pm); const cap = new T.Mesh(new T.CapsuleGeometry(0.055, 0.12, 6, 14), gold); cap.position.set(-0.49, 0.54, 0.07); cap.rotation.z = 0.06; cap.scale.z = 0.6; cap.castShadow = true; g.add(cap);
      g.add(k.finish()); g.add(q.finish()); g.rotation.z = 0.1; return g;
    },
    keonhung() {
      const g = new T.Group(), one = (c, x, y, z, r, s) => {
        const Nu = 90, Nv = 72, pos = [], idx = [], uv = [];
        for (let i = 0; i <= Nu; i++) { const u = (i / Nu) * 2 - 1, a = Math.abs(u); let q, rf = 0; if (a < 0.58) q = 0.31 * Math.pow(Math.max(0, 1 - Math.pow(a / 0.62, 2.6)), 0.5) + 0.0; else q = 0; const neck = 0.062, t = Math.max(0, (a - 0.6) / 0.4); q = Math.max(q, neck); if (a > 0.6) { q = neck + 0.17 * Math.pow(t, 0.8); rf = 0.34 * t; }
          for (let j = 0; j <= Nv; j++) { const p = (j / Nv) * TAU, w = q * (1 + rf * Math.cos(p * 8 + u) + (a < 0.6 ? 0.07 * Math.pow(a / 0.6, 3) * Math.cos(p * 14) : 0)); pos.push(u * 0.62 + (a > 0.6 ? Math.sign(u) * 0.03 * Math.cos(p * 8) * t : 0), w * Math.cos(p), w * Math.sin(p)); uv.push(u, j / Nv); if (i < Nu && j < Nv) { const A = i * (Nv + 1) + j, B = A + Nv + 1; idx.push(A, A + 1, B, B, A + 1, B + 1); } } }
        const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); b.setIndex(idx); b.computeVertexNormals();
        const col = new T.Color(c), m = new T.Mesh(b, new T.MeshPhysicalMaterial({ color: col, roughness: 0.75, sheen: 1, sheenRoughness: 0.28, sheenColor: col.clone().lerp(new T.Color('#fff'), 0.55), bumpMap: textures().bump, bumpScale: 0.5, side: T.DoubleSide })); m.castShadow = m.receiveShadow = true;
        const o = new T.Group(); o.add(m); for (const d of [-1, 1]) { const to = new T.Mesh(new T.TorusGeometry(0.066, 0.014, 8, 24), threadMat()); to.rotation.y = Math.PI / 2; to.position.x = d * 0.375; to.material.color.set('#FFF6EA'); o.add(to); }
        o.position.set(x, y, z); o.rotation.set(0.2, 0.15, r); o.scale.setScalar(s); g.add(o);
      };
      one('#C39A1E', -0.1, 0.36, 0.16, 0.45, 0.8); one('#F0789B', 0.12, 0, 0.26, -0.3, 0.86); one('#1E6E7A', -0.12, -0.38, 0.16, 0.2, 0.8);
      g.scale.setScalar(0.82); g.position.y = 0.07; return g;
    }
  };

  /* ---------- Ánh sáng, sân khấu ---------- */
  function env(renderer) {
    const s = new T.Scene(); s.background = new T.Color('#8d7f80');
    const lamp = (x, y, z, w, h, i) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(i, i * 0.97, i * 0.92), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    lamp(-4, 5, 4, 4, 3, 9); lamp(5, 3, 3, 2, 4, 4); lamp(0, 6, -3, 6, 2, 5); lamp(0, -5, 2, 8, 8, 0.5);
    const p = new T.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture; p.dispose(); return t;
  }
  function lights(scene, sz) {
    scene.add(new T.HemisphereLight('#fff6ee', '#e7a3a8', 1.15));
    const d = new T.DirectionalLight('#fff3e2', 2.5); d.position.set(-2.6, 4.6, 4.2); d.castShadow = true; d.shadow.mapSize.set(LITE ? 1024 : 2048, LITE ? 1024 : 2048);
    Object.assign(d.shadow.camera, { left: -sz, right: sz, top: sz, bottom: -sz, near: 0.5, far: 14 }); d.shadow.bias = -0.0006; d.shadow.normalBias = 0.012; d.shadow.radius = 5; scene.add(d);
    const f = new T.DirectionalLight('#ffd9e4', 0.55); f.position.set(4, 1.5, 2); scene.add(f);
  }
  function dispose(o) { o.traverse((m) => { if (m.isMesh) { if (!GEO || !Object.values(GEO).includes(m.geometry)) m.geometry.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach((q) => q.dispose()); if (m.isInstancedMesh) m.dispose(); } }); }
  function makeRenderer(canvas) {
    const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.setClearColor(0, 0); return r;
  }
  function needle(color) {
    const g = new T.Group(), m = metalMat('#E9EDF2'), sh = new T.Mesh(new T.CylinderGeometry(0.011, 0.002, 0.6, 12), m); sh.position.y = 0.3; g.add(sh);
    const eye = new T.Mesh(new T.TorusGeometry(0.018, 0.006, 8, 18), m); eye.scale.set(0.7, 1.9, 1); eye.position.y = 0.62; g.add(eye);
    const c = new T.CatmullRomCurve3([[0, 0.62, 0], [0.1, 0.72, 0.05], [0.26, 0.55, 0.08], [0.36, 0.3, 0.02], [0.52, 0.28, -0.04], [0.66, 0.46, 0]].map((v) => new T.Vector3(...v)));
    const tm = threadMat(); tm.color.set(color); const t = new T.Mesh(new T.TubeGeometry(c, 50, 0.0085, 7), tm); g.add(t); g.traverse((o) => (o.castShadow = true)); g.userData.tail = tm; return g;
  }

  Felt.stage = function (canvas, opt) {
    const renderer = makeRenderer(canvas), scene = new T.Scene(), cam = new T.PerspectiveCamera(25, 1, 0.1, 40), still = matchMedia('(prefers-reduced-motion: reduce)');
    scene.environment = env(renderer); lights(scene, 2.2);
    const floor = new T.Mesh(new T.PlaneGeometry(14, 14), new T.ShadowMaterial({ opacity: 0.3, color: '#4B0716' })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const pivot = new T.Group(); scene.add(pivot); const nd = needle('#fff'); nd.visible = false; pivot.add(nd);
    let crown = null, yaw = -0.18, vel = 0, drag = null, sew = null, spin = null, alive = true, seen = true, t0 = performance.now(), tilt = 0, goal = null, slow = 0, ms = 16, cnt = 0, wake = performance.now(), quiet = false;
    function swap(s) { if (crown) { pivot.remove(crown); dispose(crown); } crown = buildCrown(s); pivot.add(crown); thin(); nd.userData.tail.color.set(s.chi); }
    function size() {
      quiet = false;
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, LITE ? 1.75 : 2) * [1, 0.75, 0.6][slow]); renderer.setSize(w, h, false); cam.aspect = w / h;
      const need = 2.4, vfov = (cam.fov * Math.PI) / 180, dist = Math.max(need / 2 / Math.tan(vfov / 2) / cam.aspect, 1.75 / 2 / Math.tan(vfov / 2)) + 0.7;
      cam.position.set(0, 0.5 + dist * 0.2, dist); cam.lookAt(0, 0.56, 0); cam.updateProjectionMatrix();
    }
    const total = () => crown.userData.items.length;
    // Máy yếu: giảm độ nét trước, sau đó bớt lớp lông xù. Bỏ qua khung > 250ms vì đó là tab bị ẩn.
    function thin() { if (crown && slow > 1) crown.traverse((o) => { if (o.name === 'xu') o.children.forEach((m, i) => (m.visible = i < 2)); }); }
    function pace(d) { if (d > 250) return; ms += (d - ms) * 0.06; if (++cnt > 50 && ms > 30 && slow < 2) { slow++; cnt = 0; ms = 16; size(); thin(); } }
    function draw(now) {
      pace(now - t0); const dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
      if (!drag) { yaw += vel * dt; vel *= Math.exp(-2.6 * dt); if (goal !== null) { yaw += (goal - yaw) * Math.min(1, dt * 5); if (Math.abs(goal - yaw) < 0.004) goal = null; } }
      let extra = 0;
      if (spin) { const p = Math.min(1, (now - spin.t) / spin.d), e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; extra = e * TAU; if (p >= 0.5 && spin.s) { swap(spin.s); if (spin.sew) { crown.userData.name.count = 0; } spin.s = null; } if (p >= 1) { const d = spin.done; spin = null; extra = 0; d && d(); } }
      const idle = LITE && now - wake > 9000, sway = still.matches || drag || sew ? 0 : Math.sin((idle ? wake + 9000 : now) / 1900) * 0.1;
      pivot.rotation.y = yaw + extra + sway; pivot.rotation.x = tilt;
      if (sew) {
        const p = Math.min(1, (now - sew.t) / sew.d), n = Math.floor(p * total()), it = crown.userData.items[Math.min(n, total() - 1)];
        crown.userData.name.count = n;
        if (it) { const b = Math.abs(Math.sin(now / 46)), w = crown.userData.wrap(it.x, it.y, 0.05 + b * 0.16); nd.visible = p < 1; nd.position.lerp(w.p, 0.55); nd.quaternion.copy(w.q); nd.rotateX(0.95 - b * 0.15); nd.rotateZ(-0.5); }
        if (p >= 1) { crown.userData.name.count = total(); nd.visible = false; sew = null; opt && opt.onSewn && opt.onSewn(); }
      }
      // Điện thoại: đứng yên quá 9 giây thì ngừng vẽ để đỡ tốn pin
      const rest = (idle || still.matches) && !drag && !sew && !spin && goal === null && Math.abs(vel) < 0.01;
      if (rest && quiet) return; quiet = rest;
      renderer.render(scene, cam);
    }
    function loop(now) { if (!alive) return; if (seen && !document.hidden) draw(now); else t0 = now; requestAnimationFrame(loop); }
    function startSew() { wake = performance.now(); if (!total()) { opt && opt.onSewn && opt.onSewn(); return; } if (still.matches) { crown.userData.name.count = total(); opt && opt.onSewn && opt.onSewn(); return; } goal = -0.1; crown.userData.name.count = 0; sew = { t: performance.now(), d: 900 + Math.min(2200, total() * 2.6) }; }
    canvas.addEventListener('pointerdown', (e) => { wake = performance.now(); drag = { x: e.clientX, y: yaw, l: e.clientX, t: performance.now() }; vel = 0; goal = null; canvas.setPointerCapture(e.pointerId); canvas.classList.add('is-drag'); });
    canvas.addEventListener('pointermove', (e) => { if (!drag) return; const n = performance.now(); vel = (((e.clientX - drag.l) * 0.0075) / Math.max(8, n - drag.t)) * 1000; drag.l = e.clientX; drag.t = n; yaw = drag.y + (e.clientX - drag.x) * 0.0075; });
    const end = () => { wake = performance.now(); drag = null; canvas.classList.remove('is-drag'); }; canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    new ResizeObserver(size).observe(canvas); new IntersectionObserver((e) => (seen = e[0].isIntersecting)).observe(canvas);
    size(); requestAnimationFrame(loop);
    return {
      set(s, how) {
        wake = performance.now(); quiet = false;
        s = Object.assign({}, s); yaw = ((yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
        if (how === 'spin' && crown && !still.matches) { sew = null; nd.visible = false; spin = { t: performance.now(), d: 1050, s, done: null }; goal = -0.1; return; }
        spin = null; sew = null; nd.visible = false; swap(s); if (how === 'sew') startSew(); else opt && opt.onSewn && opt.onSewn();
      },
      turn(d) { wake = performance.now(); goal = yaw + d; vel = 0; },
      speed: () => ({ lite: LITE, ms: Math.round(ms * 10) / 10, slow, tris: renderer.info.render.triangles, calls: renderer.info.render.calls }),
      photo(target, bg) {
        if (!crown) return; const y = pivot.rotation.y, c = crown.userData.name.count, v = nd.visible; pivot.rotation.y = -0.12; crown.userData.name.count = total(); nd.visible = false; renderer.render(scene, cam);
        const g = target.getContext('2d'), W = target.width, H = target.height, cw = canvas.width, ch = canvas.height, k = Math.max(W / cw, H / ch) * 1.02; g.fillStyle = bg; g.fillRect(0, 0, W, H); g.drawImage(canvas, (W - cw * k) / 2, (H - ch * k) / 2, cw * k, ch * k);
        pivot.rotation.y = y; crown.userData.name.count = c; nd.visible = v; quiet = false;
      }
    };
  };

  Felt.shelf = function () {
    const cv = mk(16, 16), renderer = makeRenderer(cv), scene = new T.Scene(), cam = new T.PerspectiveCamera(22, 1, 0.1, 30), items = {};
    scene.environment = env(renderer); lights(scene, 1.4); cam.position.set(0, 0, 4.6); cam.lookAt(0, 0, 0);
    const back = new T.Mesh(new T.PlaneGeometry(9, 9), new T.ShadowMaterial({ opacity: 0.22, color: '#5A0B22' })); back.position.z = -0.12; back.receiveShadow = true; scene.add(back);
    function paint(id) {
      const i = items[id]; if (!i) return; const w = i.el.clientWidth, h = i.el.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w) return;
      const W = Math.round(w * d), H = Math.round(h * d); if (cv.width !== W || cv.height !== H) { renderer.setPixelRatio(1); renderer.setSize(W, H, false); } cam.aspect = W / H; cam.position.z = cam.aspect < 1 ? 4.6 / cam.aspect : 4.6; cam.updateProjectionMatrix();
      if (i.el.width !== W || i.el.height !== H) { i.el.width = W; i.el.height = H; }
      for (const k in items) items[k].g.visible = k === id; i.g.rotation.x = i.rx; i.g.rotation.y = i.ry; renderer.render(scene, cam);
      const c = i.el.getContext('2d'); c.clearRect(0, 0, W, H); c.drawImage(cv, 0, 0);
    }
    return {
      put(id, el, s) {
        const old = items[id], g = new T.Group(); g.add(PROD[id](s || {})); scene.add(g);
        if (old) { scene.remove(old.g); dispose(old.g); old.g = g; } else {
          const i = (items[id] = { el, g, rx: 0, ry: 0, tx: 0, ty: 0, on: false });
          const tick = () => { i.rx += (i.tx - i.rx) * 0.14; i.ry += (i.ty - i.ry) * 0.14; paint(id); if (Math.abs(i.tx - i.rx) + Math.abs(i.ty - i.ry) > 0.002) requestAnimationFrame(tick); else i.on = false; };
          const go = () => { if (!i.on) { i.on = true; requestAnimationFrame(tick); } };
          el.addEventListener('pointermove', (e) => { const b = el.getBoundingClientRect(); i.ty = ((e.clientX - b.left) / b.width - 0.5) * 1.1; i.tx = ((e.clientY - b.top) / b.height - 0.5) * 0.7; go(); });
          el.addEventListener('pointerleave', () => { i.tx = i.ty = 0; go(); });
          new ResizeObserver(() => paint(id)).observe(el);
        }
        paint(id);
      }
    };
  };
  Felt.ok = true;
})();
