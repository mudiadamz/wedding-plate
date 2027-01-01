'use strict';
// The food, the plate, the hand and the trays in 3D, made from shapes and painted textures: no model or picture files.
// Units are the rules' pixels (one is about 3 mm). A dish stands on (0, 0, 0): x to the right, y up, z towards the camera.
// Each kind is one geometry and one material, so every dish of a kind on screen is one draw call (World3D instances them).
const Food3D = (() => {
  const T = THREE;

  // ----- noise and helpers -----
  function hash(x, y, z) {
    let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x, y, z) { // smooth value noise, 0..1
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const s = t => t * t * (3 - 2 * t), u = s(x - xi), v = s(y - yi), w = s(z - zi), L = (a, b, t) => a + (b - a) * t;
    const c = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz);
    return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v),
      L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
  }
  // One point where faces meet, so that pushing points never opens cracks. Normals and uvs are made again afterwards.
  function welded(geo) {
    geo.deleteAttribute('normal'); geo.deleteAttribute('uv');
    geo = THREE.mergeVertices(geo); geo.computeVertexNormals();
    return geo;
  }
  // Pushes each point along its normal by noise: lumpy rice, rough meat.
  function displace(geo, amount, freq, seed = 0, keep = () => 1) {
    if (!geo.index) throw new Error('displace needs shared points: weld the geometry first');
    geo.computeVertexNormals();
    const p = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const d = (noise(x * freq + seed, y * freq, z * freq) * .7 + noise(x * freq * 2.7, y * freq * 2.7 + seed, z * freq * 2.7) * .3 - .5) * 2 * amount * keep(x, y, z);
      p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
    }
    geo.computeVertexNormals();
    return geo;
  }
  const color = c => new T.Color(c);
  // Every part gets the same attributes, so that the parts of a dish can be merged into one geometry.
  function part(geo, { region, tint = '#ffffff', at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], vary = 0, seed = 1 }) {
    geo = geo.index ? geo.toNonIndexed() : geo;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    const uv = geo.attributes.uv.array, [u0, v0, u1, v1] = region, clamp = t => t < 0 ? 0 : t > 1 ? 1 : t;
    for (let i = 0; i < uv.length; i += 2) { uv[i] = u0 + clamp(uv[i]) * (u1 - u0); uv[i + 1] = v0 + clamp(uv[i + 1]) * (v1 - v0); }
    const base = color(tint), random = Rules.makeRandom(seed), colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 9) { // one shade a triangle
      const k = vary ? 1 - vary * random() : 1;
      colors[i] = colors[i + 3] = colors[i + 6] = base.r * k; colors[i + 1] = colors[i + 4] = colors[i + 7] = base.g * k;
      colors[i + 2] = colors[i + 5] = colors[i + 8] = base.b * k;
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    place(geo, at, turn, size);
    return geo;
  }
  // Scales, turns and moves in one pass over the plain arrays: three.js takes one for each, too slow for a cheap phone's start.
  function place(geo, [x0, y0, z0], turn, [sx, sy, sz]) {
    const p = geo.attributes.position.array, n = geo.attributes.normal.array;
    const [a, b, c, , d, e, f, , g, h, k] = new T.Matrix4().makeRotationFromEuler(new T.Euler(...turn)).elements;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i] * sx, y = p[i + 1] * sy, z = p[i + 2] * sz;
      p[i] = a * x + d * y + g * z + x0; p[i + 1] = b * x + e * y + h * z + y0; p[i + 2] = c * x + f * y + k * z + z0;
      const u = n[i] / sx, v = n[i + 1] / sy, w = n[i + 2] / sz, l = Math.sqrt(u * u + v * v + w * w) || 1; // a normal goes by one over the size
      n[i] = (a * u + d * v + g * w) / l; n[i + 1] = (b * u + e * v + h * w) / l; n[i + 2] = (c * u + f * v + k * w) / l;
    }
  }
  // What geo.computeBoundingSphere() sets, from the plain array. The renderer asks for it, so it is made here and not in the first frame.
  function boundingSphere(geo) {
    const p = geo.attributes.position.array;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, far = 0;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i] - cx, y = p[i + 1] - cy, z = p[i + 2] - cz, d = x * x + y * y + z * z;
      if (d > far) far = d;
    }
    // our three.js has no Sphere to call: the box's two corners give one with the right center
    const box = new T.BufferGeometry(); box.setAttribute('position', new T.Float32BufferAttribute([x0, y0, z0, x1, y1, z1], 3)); box.computeBoundingSphere();
    geo.boundingSphere = box.boundingSphere; geo.boundingSphere.radius = Math.sqrt(far);
  }
  const merge = parts => { const geo = THREE.mergeGeometries(parts); boundingSphere(geo); return geo; };
  // A flat shape's texture is laid on from above: x and z give u and v.
  function planarUv(geo, size) {
    const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / size + .5; uv[i * 2 + 1] = -p.getZ(i) / size + .5; }
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    return geo;
  }
  const lathe = (points, segments = 32) => new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), segments);
  const blob = (radius, detail = 2) => planarUv(welded(new T.IcosahedronGeometry(radius, detail)), radius * 2);

  // ----- painted textures: one canvas per kind, cut into regions -----
  // region(x, y, w, h) in canvas pixels -> [u0, v0, u1, v1]. A region's top is the top of the uv square (v = 1).
  function atlas(size, paint) {
    const art = document.createElement('canvas'), rough = document.createElement('canvas');
    art.width = art.height = rough.width = rough.height = size;
    const c = art.getContext('2d'), r = rough.getContext('2d');
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, size, size);
    r.fillStyle = '#808080'; r.fillRect(0, 0, size, size);
    const regions = {};
    const region = (name, x, y, w, h, roughness, draw) => {
      c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); draw(c, w, h); c.restore();
      const g = Math.round(roughness * 255); r.fillStyle = `rgb(${g},${g},${g})`; r.fillRect(x, y, w, h);
      const m = 2; // pixels kept off the edge, against bleeding from the next region
      regions[name] = [(x + m) / size, 1 - (y + h - m) / size, (x + w - m) / size, 1 - (y + m) / size];
    };
    region('plain', size - 64, size - 64, 64, 64, .45, (c2, w, h) => { c2.fillStyle = '#ffffff'; c2.fillRect(0, 0, w, h); });
    paint(region);
    const bump = document.createElement('canvas'); bump.width = bump.height = size;
    const b = bump.getContext('2d'); b.filter = 'grayscale(1) contrast(1.4)'; b.drawImage(art, 0, 0);
    const texture = (canvas, srgb) => {
      const t = new T.CanvasTexture(canvas);
      if (srgb) t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
    return { regions, map: texture(art, true), roughnessMap: texture(rough, false), bumpMap: texture(bump, false) };
  }
  function speckle(c, w, h, n, colors, sizes, seed, shape = 'dot') {
    const random = Rules.makeRandom(seed);
    for (let i = 0; i < n; i++) {
      c.fillStyle = colors[Math.floor(random() * colors.length)];
      const x = random() * w, y = random() * h, s = sizes[0] + random() * (sizes[1] - sizes[0]);
      c.beginPath();
      if (shape === 'grain') c.ellipse(x, y, s, s * .42, random() * Math.PI, 0, 7); else c.arc(x, y, s, 0, 7);
      c.fill();
    }
  }
  function gradient(c, w, h, stops, vertical = true) {
    const g = vertical ? c.createLinearGradient(0, 0, 0, h) : c.createLinearGradient(0, 0, w, 0);
    stops.forEach(([at, col]) => g.addColorStop(at, col));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }

  // ----- the dishes: Indonesian food only -----
  const KINDS = {};

  KINDS.nasi = () => { // a scoop of white rice with fried shallots on its flat top
    const a = atlas(512, region => {
      region('rice', 0, 0, 512, 160, .78, (c, w, h) => {
        c.fillStyle = '#b9b19c'; c.fillRect(0, 0, w, h); // the shade between the grains
        for (let pass = 0; pass < 4; pass++) {
          speckle(c, w, h, 1100, ['#d6cfbb', '#cbc3ad'], [4.4, 5.2], 11 + pass, 'grain');
          speckle(c, w, h, 1100, ['#fdfcf6', '#ffffff', '#f3efe2'], [3.6, 4.4], 21 + pass, 'grain');
        }
      });
    });
    const profile = [[0, 0], [34, 0], [37.5, 3], [37.2, 8], [33.5, 14], [26.5, 19.4], [17, 22.8], [7, 24], [0, 24.2]];
    const mound = displace(lathe(profile, 36), 1.4, .16, 3, (x, y) => (y > .5 ? 1 : 0));
    const parts = [part(mound, { region: a.regions.rice, size: [1, 1, .92] })];
    const random = Rules.makeRandom(5);
    for (let i = 0; i < 14; i++) { // bawang goreng
      const angle = random() * 6.28, r = random() * 17;
      parts.push(part(blob(1.9, 0), { region: a.regions.plain, tint: random() < .5 ? '#9a4d12' : '#c06a22', vary: .25, seed: i,
        at: [Math.cos(angle) * r, 23.3 - r * r * .006, Math.sin(angle) * r * .9], size: [1.2, .45, 1], turn: [random(), random() * 3, random()] }));
    }
    return { geometry: merge(parts), atlas: a };
  };

  KINDS.kerupuk = () => { // a big white cracker and a pink prawn one leaning on it
    const bubbles = (base, dark, light, seed) => (c, w, h) => { // puffed: rings of shadow round lighter blisters
      c.fillStyle = base; c.fillRect(0, 0, w, h);
      const random = Rules.makeRandom(seed);
      for (let i = 0; i < 420; i++) {
        const x = random() * w, y = random() * h, r = 3 + random() * 10;
        c.fillStyle = dark; c.beginPath(); c.arc(x + 1.5, y + 1.5, r, 0, 7); c.fill();
        c.fillStyle = light; c.beginPath(); c.arc(x, y, r * .8, 0, 7); c.fill();
      }
      speckle(c, w, h, 300, [base], [1.5, 4], seed + 2);
    };
    const a = atlas(512, region => {
      region('white', 0, 0, 256, 256, .86, bubbles('#f2e6c8', '#d8c094', '#fffaea', 7));
      region('pink', 256, 0, 256, 256, .84, bubbles('#f4b49a', '#d9826a', '#ffd9c8', 17));
    });
    function cracker(radius, wobble, seed) {
      const random = Rules.makeRandom(seed), shape = new T.Shape(), n = 26;
      for (let i = 0; i <= n; i++) {
        const angle = i / n * Math.PI * 2, r = radius * (1 + (random() - .5) * wobble);
        i ? shape.lineTo(Math.cos(angle) * r, Math.sin(angle) * r) : shape.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
      }
      const g = new T.ExtrudeGeometry(shape, { depth: 2.2, bevelEnabled: true, bevelThickness: 1.6, bevelSize: 1.8, bevelSegments: 2, curveSegments: 4 });
      g.rotateX(-Math.PI / 2); g.translate(0, -1, 0);
      const puffed = displace(welded(g), 1.1, .2, seed);
      return planarUv(puffed, radius * 2.4);
    }
    return { geometry: merge([
      part(cracker(31, .14, 3), { region: a.regions.white, at: [-8, 3.4, -2], turn: [0, .4, .08] }),
      part(cracker(23, .26, 9), { region: a.regions.pink, at: [15, 8.5, 5], turn: [.2, 1.1, .3] }),
    ]), atlas: a };
  };

  KINDS.sate = () => { // three skewers of chicken satay in peanut sauce, with sliced shallots
    const a = atlas(512, region => {
      region('meat', 0, 0, 512, 256, .34, (c, w, h) => {
        gradient(c, w, h, [[0, '#7a3114'], [.5, '#a2501f'], [1, '#6e2b10']]);
        speckle(c, w, h, 900, ['#4b1a08', '#5c220a', '#2e0f04'], [2, 7], 4);
        speckle(c, w, h, 500, ['#c4692c', '#d98a45'], [1.5, 4], 5);
      });
      region('sauce', 0, 256, 256, 160, .2, (c, w, h) => {
        c.fillStyle = '#8d5a26'; c.fillRect(0, 0, w, h);
        speckle(c, w, h, 600, ['#a87336', '#6e4219', '#b88445'], [1, 3.5], 8);
      });
      region('wood', 256, 256, 160, 160, .85, (c, w, h) => {
        c.fillStyle = '#d9b27a'; c.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 6) { c.fillStyle = x % 12 ? '#c99f66' : '#e6c592'; c.fillRect(x, 0, 2, h); }
      });
    });
    const parts = [], random = Rules.makeRandom(12);
    [-12, 0, 12].forEach((z, k) => {
      const stick = new T.CylinderGeometry(1.1, 1.1, 104, 6, 1);
      parts.push(part(stick, { region: a.regions.wood, at: [-2, 5.6, z], turn: [0, 0, Math.PI / 2] }));
      parts.push(part(new T.ConeGeometry(1.1, 6, 6), { region: a.regions.wood, at: [53, 5.6, z], turn: [0, 0, -Math.PI / 2] }));
      for (let i = 0; i < 4; i++) {
        const x = -33 + i * 17 + (random() - .5) * 3;
        const meat = displace(new T.SphereGeometry(1, 10, 8), .14, 1.6, k * 9 + i);
        parts.push(part(meat, { region: a.regions.meat, at: [x, 6, z], size: [8.4, 5.6, 6.6], turn: [random() * .4, random(), 0], vary: .18, seed: i + k * 7 }));
        const sauce = displace(new T.SphereGeometry(1, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), .12, 1.4, i + k);
        parts.push(part(sauce, { region: a.regions.sauce, at: [x + 1, 9.4, z], size: [7.8, 3.4, 6], turn: [0, random(), 0] }));
      }
    });
    for (let i = 0; i < 7; i++) { // shallots and a few chilli rings on top
      const chilli = i > 4, ring = new T.TorusGeometry(chilli ? 2.2 : 2.8, chilli ? .9 : .7, 5, 10);
      parts.push(part(ring, { region: a.regions.plain, tint: chilli ? '#d4201b' : '#e9c8d8', at: [-30 + random() * 60, 12.4, -14 + random() * 28], turn: [Math.PI / 2 + random() * .5, 0, random()] }));
    }
    return { geometry: merge(parts), atlas: a };
  };

  KINDS.bakso = () => { // meatballs in broth, in the bowl with the red rooster
    const a = atlas(512, region => {
      region('bowl', 0, 0, 512, 200, .14, (c, w, h) => {
        // v of the lathe: the outside wall is y 92-170 here, the rim about 80, the inside above it stays white
        c.fillStyle = '#fbfbf6'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#2f5fb3'; c.fillRect(0, 95, w, 4); c.fillRect(0, 164, w, 3);
        // the rooster faces the camera at u = 0.5, between banana leaves and a pink flower
        c.save(); c.translate(w / 2, 136); c.scale(.62, .62);
        c.fillStyle = '#3e8d3a';
        for (const [dx, turn] of [[-70, -.5], [-52, -.2], [66, .4]]) { c.beginPath(); c.ellipse(dx, -10, 10, 40, turn, 0, 7); c.fill(); }
        c.fillStyle = '#e46a8a'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(48 + Math.cos(i) * 9, 22 + Math.sin(i) * 9, 8, 0, 7); c.fill(); }
        c.fillStyle = '#1c1c1c'; c.beginPath(); c.moveTo(-30, -6); c.quadraticCurveTo(-62, -48, -22, -50); c.quadraticCurveTo(-34, -20, -18, -6); c.fill(); // tail
        c.fillStyle = '#d42a1f'; c.beginPath(); c.ellipse(-8, 2, 26, 18, -.2, 0, 7); c.fill(); // body
        c.beginPath(); c.ellipse(16, -20, 9, 13, .3, 0, 7); c.fill(); // neck
        c.beginPath(); c.arc(20, -32, 7, 0, 7); c.fill(); // head
        c.fillStyle = '#f2b021'; c.beginPath(); c.moveTo(26, -33); c.lineTo(34, -30); c.lineTo(26, -28); c.fill(); // beak
        c.fillStyle = '#ff3b2f'; c.beginPath(); c.arc(18, -41, 4, 0, 7); c.arc(23, -40, 3.4, 0, 7); c.fill(); // comb
        c.fillStyle = '#1c1c1c'; c.beginPath(); c.ellipse(-12, 0, 14, 7, -.3, 0, 7); c.fill(); // wing
        c.strokeStyle = '#f2b021'; c.lineWidth = 3; c.beginPath(); c.moveTo(-6, 18); c.lineTo(-8, 34); c.moveTo(4, 18); c.lineTo(6, 34); c.stroke();
        c.restore();
      });
      region('broth', 0, 208, 256, 256, .06, (c, w, h) => {
        const g = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
        g.addColorStop(0, '#c99a5b'); g.addColorStop(1, '#9e7037'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        speckle(c, w, h, 120, ['rgba(255,220,140,.55)'], [2, 7], 3); // drops of fat
      });
      region('ball', 256, 208, 256, 180, .48, (c, w, h) => {
        c.fillStyle = '#a99382'; c.fillRect(0, 0, w, h);
        speckle(c, w, h, 1400, ['#8b7563', '#c4b2a3', '#7a6352', '#d3c4b6'], [1, 3], 6);
      });
    });
    const outer = [[0, 0], [13, 0], [14.5, 1.4], [15.5, 3.2], [22, 8.5], [28, 14], [31.8, 18.6], [33.2, 20.4], [32.4, 21]];
    const inner = [[30.6, 19.4], [25.5, 13.5], [18, 8], [9, 5.6], [0, 5.2]];
    const bowl = lathe([...outer, ...inner], 40); bowl.rotateY(Math.PI); // its rooster towards the camera
    // only the outside carries the picture; the inside is plain white (v past the rim is squeezed into the rim line)
    const parts = [part(bowl, { region: a.regions.bowl })];
    const broth = new T.CircleGeometry(29.5, 32); broth.rotateX(-Math.PI / 2);
    parts.push(part(planarUv(broth, 60), { region: a.regions.broth, at: [0, 16.2, 0] }));
    for (const [x, y, z, r] of [[-11, 15.5, -4, 8.2], [10, 15.8, -6, 8], [0, 16, 7, 8.4]]) {
      parts.push(part(displace(new T.SphereGeometry(r, 16, 12), .7, .45, x), { region: a.regions.ball, at: [x, y, z] }));
    }
    const random = Rules.makeRandom(31);
    for (let i = 0; i < 3; i++) { // yellow noodles on the broth
      const points = Array.from({ length: 5 }, (_, k) => new T.Vector3(-22 + k * 11 + random() * 4, 16.6, -14 + random() * 28));
      parts.push(part(new T.TubeGeometry(new T.CatmullRomCurve3(points), 16, .9, 5), { region: a.regions.plain, tint: '#f3cf55' }));
    }
    for (let i = 0; i < 12; i++) { // spring onion and fried shallots
      const onion = i < 7, angle = random() * 6.28, r = 6 + random() * 18;
      const g = onion ? new T.TorusGeometry(1.8, .55, 4, 8) : blob(1.6, 0);
      parts.push(part(g, { region: a.regions.plain, tint: onion ? '#4fae3a' : '#a85a1a', at: [Math.cos(angle) * r, onion ? 17.2 : 17.4, Math.sin(angle) * r], turn: [Math.PI / 2 + random() * .4, random(), 0], size: onion ? [1, 1, 1] : [1.2, .5, 1] }));
    }
    return { geometry: merge(parts), atlas: a };
  };

  KINDS.rendang = () => { // dark, dry beef rendang with a chilli and a lime leaf
    const a = atlas(512, region => {
      region('meat', 0, 0, 512, 360, .28, (c, w, h) => {
        gradient(c, w, h, [[0, '#4a1d0b'], [.5, '#5e2810'], [1, '#3a1607']]);
        c.globalAlpha = .55;
        for (let i = 0; i < 260; i++) { // fibres
          const random = hash(i, 3, 9), y = hash(i, 5, 1) * h;
          c.strokeStyle = random < .5 ? '#2a0e04' : '#7a3a18'; c.lineWidth = 1 + random * 2.5;
          c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * .3, y + 8, w * .6, y - 8, w, y + 4); c.stroke();
        }
        c.globalAlpha = 1;
        speckle(c, w, h, 900, ['#7b3c17', '#9a5422', '#2a0d03'], [1.2, 3.2], 13); // the toasted coconut and spices
      });
    });
    const parts = [], random = Rules.makeRandom(41);
    for (const [x, y, z, sx, sy, sz] of [[-17, 7.6, -1, 13, 8.5, 11], [15, 7.4, -4, 12.5, 8, 11.5], [0, 8.2, 8, 13.5, 8.6, 10], [2, 15.5, -5, 11, 7, 9.5]]) {
      parts.push(part(displace(blob(1, 2), .2, 1.3, x + z), { region: a.regions.meat, at: [x, y, z], size: [sx, sy, sz], turn: [random() * .6, random() * 3, random() * .5], vary: .12, seed: x }));
    }
    const chilli = new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(-22, 14, 9), new T.Vector3(-6, 19.5, 12), new T.Vector3(12, 17, 13), new T.Vector3(24, 12, 8)]), 16, 2.3, 7);
    parts.push(part(chilli, { region: a.regions.plain, tint: '#d61e14' }));
    const leaf = new T.SphereGeometry(1, 10, 6); // a lime leaf
    parts.push(part(leaf, { region: a.regions.plain, tint: '#3d7d2a', at: [14, 19.5, 2], size: [10, .8, 5], turn: [.3, .6, .2] }));
    for (let i = 0; i < 16; i++) {
      const angle = random() * 6.28, r = 20 + random() * 14;
      parts.push(part(blob(1.5, 0), { region: a.regions.plain, tint: '#5a2a10', vary: .3, seed: i, at: [Math.cos(angle) * r, 1, Math.sin(angle) * r * .7], size: [1, .6, 1] }));
    }
    return { geometry: merge(parts), atlas: a };
  };

  KINDS.escampur = () => { // es campur in a footed glass: syrup, jellies and fruit seen through it, shaved ice on top
    const a = atlas(512, region => {
      region('glass', 0, 0, 512, 240, .06, (c, w, h) => { // v runs up the glass: the foot at the bottom, the rim at the top
        gradient(c, w, h, [[0, '#fbeef3'], [.3, '#f27aa0'], [.62, '#e2386f'], [.82, '#f6a5bf'], [1, '#fdf3f6']]);
        const random = Rules.makeRandom(71);
        for (let i = 0; i < 70; i++) { // jellies, nangka, kolang-kaling and cincau behind the glass
          const x = random() * w, y = h * (.3 + random() * .48), s = 7 + random() * 11;
          c.fillStyle = ['#4cb84a', '#ef3b4f', '#f6f1e4', '#f5b331', '#2b1b12', '#9fd36a'][Math.floor(random() * 6)];
          c.globalAlpha = .9; c.fillRect(x, y, s, s * (.7 + random() * .5)); c.globalAlpha = 1;
        }
        c.globalAlpha = .45; c.fillStyle = '#ffffff';
        for (const x of [.18, .22, .62]) c.fillRect(w * x, h * .12, w * .02, h * .76); // the shine of the glass
        c.globalAlpha = 1;
      });
      region('ice', 0, 250, 256, 256, .32, (c, w, h) => {
        c.fillStyle = '#f4f8fb'; c.fillRect(0, 0, w, h);
        speckle(c, w, h, 1600, ['#ffffff', '#dfe9f1', '#e9f0f6', '#fbe3ea'], [1.5, 4], 72);
      });
    });
    const glass = lathe([[0, 0], [11.5, 0], [12, 1.2], [4, 3], [3, 7.5], [6, 9.5], [15, 12], [21, 17], [24.5, 23], [25, 26.6], [24, 27], [22.5, 23.5], [0, 22.5]], 40);
    const parts = [part(glass, { region: a.regions.glass })];
    const ice = displace(new T.SphereGeometry(24.5, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), 1.5, .38, 3);
    parts.push(part(planarUv(ice, 50), { region: a.regions.ice, at: [0, 25.5, 0], size: [1, .42, 1] }));
    const random = Rules.makeRandom(73), onIce = (x, z) => 25.5 + 10.3 * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / 600));
    for (const [tint, n, r] of [['#e3204f', 4, 1.3], ['#fff2d6', 2, 1.1]]) { // pink syrup and condensed milk running down the ice
      for (let k = 0; k < n; k++) {
        const angle = random() * 6.28, points = [];
        for (let s = 0; s <= 5; s++) {
          const d = s * 4.2, x = Math.cos(angle + s * .25) * d, z = Math.sin(angle + s * .25) * d * .9;
          points.push(new T.Vector3(x, onIce(x, z) + .6, z));
        }
        parts.push(part(new T.TubeGeometry(new T.CatmullRomCurve3(points), 18, r, 6), { region: a.regions.plain, tint }));
      }
    }
    for (const [x, z, tint] of [[-7, 4, '#4cb84a'], [5, 7, '#ef3b4f'], [8, -4, '#f5b331'], [-4, -7, '#f6f1e4']]) {
      parts.push(part(new T.BoxGeometry(4.2, 3.6, 4.2), { region: a.regions.plain, tint, at: [x, onIce(x, z) + 1, z], turn: [random(), random(), random()] }));
    }
    parts.push(part(blob(4, 1), { region: a.regions.plain, tint: '#a9cf54', at: [-1, onIce(0, 0) + 1.5, 1], size: [1.4, .7, 1] })); // avocado
    parts.push(part(new T.SphereGeometry(3.2, 14, 10), { region: a.regions.plain, tint: '#d8102e', at: [2, onIce(0, 0) + 3.8, -1] })); // the cherry
    return { geometry: merge(parts), atlas: a };
  };

  KINDS.ayam = () => { // fried chicken: two drumsticks and a thigh, crisp and golden, kremesan and sambal by them
    const a = atlas(512, region => {
      region('crust', 0, 0, 512, 320, .38, (c, w, h) => {
        gradient(c, w, h, [[0, '#a95a17'], [.5, '#d08a2c'], [1, '#9a4c12']]);
        speckle(c, w, h, 1500, ['#7a3a0c', '#5e2a07', '#b5661c'], [1.5, 6], 81);
        speckle(c, w, h, 1300, ['#efb555', '#f7cd74', '#e39b3a'], [1.2, 4.5], 82);
      });
      region('sambal', 0, 330, 256, 160, .14, (c, w, h) => {
        c.fillStyle = '#c8200f'; c.fillRect(0, 0, w, h);
        speckle(c, w, h, 700, ['#8f1206', '#ef5a2b', '#f3a03a'], [1.2, 4], 83);
      });
    });
    const parts = [], random = Rules.makeRandom(84);
    function drumstick(x, y, z, turn, seed) {
      const meat = displace(blob(1, 3), .22, 1.9, seed);
      parts.push(part(meat, { region: a.regions.crust, at: [x, y, z], size: [15, 8.5, 10], turn: [0, turn, .12], vary: .1, seed }));
      const dx = Math.cos(turn) * 17, dz = -Math.sin(turn) * 17;
      parts.push(part(new T.CylinderGeometry(1.7, 2.2, 11, 8), { region: a.regions.plain, tint: '#f1e6d2', at: [x - dx * .82, y + 1, z - dz * .82], turn: [0, turn, Math.PI / 2] }));
      for (const s of [-1.6, 1.6]) parts.push(part(new T.SphereGeometry(2.4, 8, 6), { region: a.regions.plain, tint: '#f4ebda', at: [x - dx * 1.12 - Math.sin(turn) * s, y + 1, z - dz * 1.12 - Math.cos(turn) * s] }));
    }
    drumstick(-6, 7.5, 2, .35, 1); drumstick(8, 8, -4, Math.PI - .5, 2);
    parts.push(part(displace(blob(1, 3), .24, 1.7, 3), { region: a.regions.crust, at: [2, 13, 1], size: [12, 7, 11], turn: [.2, 1, .1], vary: .1, seed: 3 })); // the thigh on top
    for (let i = 0; i < 22; i++) { // kremesan: crisp crumbs
      const angle = random() * 6.28, r = 8 + random() * 22;
      parts.push(part(blob(1.6, 0), { region: a.regions.crust, at: [Math.cos(angle) * r, 1 + random() * 3, Math.sin(angle) * r * .8], size: [1.4, .6, 1.2], turn: [random(), random() * 3, random()] }));
    }
    parts.push(part(displace(blob(1, 2), .2, 1.4, 9), { region: a.regions.sambal, at: [17, 3, 13], size: [8, 4, 7] })); // sambal
    for (const [x, z] of [[-20, 12], [-12, 16]]) { // cucumber
      parts.push(part(new T.CylinderGeometry(4.6, 4.6, 1.4, 16), { region: a.regions.plain, tint: '#d9f0bf', at: [x, 1.2, z], turn: [.2, 0, .15] }));
      parts.push(part(new T.TorusGeometry(4.6, .6, 4, 16), { region: a.regions.plain, tint: '#2f7a2a', at: [x, 1.4, z], turn: [Math.PI / 2 + .2, 0, .15] }));
    }
    return { geometry: merge(parts), atlas: a };
  };

  KINDS.pete = () => { // pete: two long green pods, and peeled beans in glossy red sambal with a few prawns
    const a = atlas(256, region => {
      region('pod', 0, 0, 256, 120, .42, (c, w, h) => {
        gradient(c, w, h, [[0, '#2f6e1f'], [.5, '#4f9a2f'], [1, '#2a5f1b']]);
        speckle(c, w, h, 400, ['#6cb447', '#24561a'], [1, 3], 91);
      });
      region('sambal', 0, 128, 128, 120, .1, (c, w, h) => {
        c.fillStyle = '#c11d10'; c.fillRect(0, 0, w, h);
        speckle(c, w, h, 500, ['#8a1005', '#f0602d', '#ffb04a'], [1, 3.5], 92);
      });
    });
    const parts = [], random = Rules.makeRandom(93);
    for (const [z, turn, seed] of [[-9, .1, 1], [-2, -.12, 2]]) { // a pod: beans bulging along a gentle curve
      for (let i = 0; i < 9; i++) {
        const t = i / 8, x = -34 + t * 52, y = 3.2 + Math.sin(t * Math.PI) * 1.6;
        parts.push(part(displace(blob(1, 2), .1, 2, seed * 10 + i), { region: a.regions.pod, at: [x, y + .4, z + Math.sin(t * 3) * 2 + turn * x], size: [5.4, 2.3, 3.8], vary: .1, seed: i }));
      }
      const pod = [0, .25, .5, .75, 1].map(t => new T.Vector3(-36 + t * 56, 2.6 + Math.sin(t * Math.PI) * 1.6, z + Math.sin(t * 3) * 2 + turn * (-36 + t * 56)));
      parts.push(part(new T.TubeGeometry(new T.CatmullRomCurve3(pod), 20, 3.2, 8), { region: a.regions.pod, size: [1, .7, 1.2] })); // the flat pod that holds them
    }
    parts.push(part(displace(blob(1, 2), .22, 1.2, 5), { region: a.regions.sambal, at: [10, 3, 9], size: [17, 4.6, 12] }));
    for (let i = 0; i < 9; i++) { // the peeled beans poking out
      const angle = random() * 6.28, r = random() * 10;
      parts.push(part(new T.SphereGeometry(1, 10, 8), { region: a.regions.plain, tint: random() < .5 ? '#b9d66a' : '#d6e48c', at: [10 + Math.cos(angle) * r * 1.3, 6.2 + random() * 1.2, 9 + Math.sin(angle) * r * .8], size: [3, 2.1, 2.5], turn: [random(), random() * 3, 0] }));
    }
    for (const [x, z] of [[2, 14], [20, 6]]) { // prawns: curled orange
      parts.push(part(new T.TorusGeometry(3.4, 1.7, 6, 12, Math.PI * 1.3), { region: a.regions.plain, tint: '#f2753a', at: [x, 7, z], turn: [Math.PI / 2 - .3, 0, random() * 3] }));
    }
    return { geometry: merge(parts), atlas: a };
  };

  KINDS.telur = () => { // telur balado: boiled eggs under chunky red balado, one cut open to its yolk
    const a = atlas(256, region => {
      region('balado', 0, 0, 256, 160, .1, (c, w, h) => {
        c.fillStyle = '#c9200e'; c.fillRect(0, 0, w, h);
        speckle(c, w, h, 900, ['#8c1004', '#e8401e', '#f47a2c', '#ffb24a', '#6b0b02'], [1.2, 5], 101);
      });
      region('white', 0, 168, 128, 80, .3, (c, w, h) => { c.fillStyle = '#fbf6ea'; c.fillRect(0, 0, w, h); speckle(c, w, h, 120, ['#f1e6cf'], [2, 5], 102); });
    });
    const parts = [];
    parts.push(part(displace(blob(1, 2), .14, 1.3, 7), { region: a.regions.balado, at: [0, 1.8, 0], size: [27, 3, 20] })); // the sauce pooled below
    for (const [x, z, turn] of [[-11, -3, .4], [9, -6, -.3]]) { // whole eggs, sambal over their backs
      parts.push(part(new T.SphereGeometry(1, 18, 12), { region: a.regions.white, at: [x, 7.4, z], size: [10, 7, 7.6], turn: [0, turn, 0] }));
      parts.push(part(displace(new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI * .45), .14, 1.6, x), { region: a.regions.balado, at: [x, 8.2, z], size: [10.6, 7.8, 8.2], turn: [0, turn, 0] }));
    }
    const half = new T.SphereGeometry(1, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); // the cut egg, its flat side up
    parts.push(part(half, { region: a.regions.white, at: [0, 9, 8], size: [9.5, 6.5, 7.2] }));
    parts.push(part(new T.CircleGeometry(1, 20), { region: a.regions.white, at: [0, 9.02, 8], size: [9.4, 7.1, 1], turn: [-Math.PI / 2, 0, 0] }));
    parts.push(part(new T.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), { region: a.regions.plain, tint: '#f5a915', at: [0, 9, 8], size: [5, 2.2, 4] })); // the yolk
    const random = Rules.makeRandom(104);
    for (let i = 0; i < 6; i++) { // chilli rings and torn lime leaves
      const leaf = i > 3;
      parts.push(part(leaf ? new T.SphereGeometry(1, 8, 5) : new T.TorusGeometry(1.8, .7, 5, 10), { region: a.regions.plain, tint: leaf ? '#3d7d2a' : '#e8331b',
        at: [-16 + random() * 32, 13 + random() * 2, -6 + random() * 14], size: leaf ? [4.5, .6, 2.4] : [1, 1, 1], turn: [Math.PI / 2 + random(), random(), 0] }));
    }
    return { geometry: merge(parts), atlas: a };
  };

  KINDS.mie = () => { // mie goreng: a heap of glossy noodles, a fried egg on top, greens, carrot and fried shallots
    const a = atlas(512, region => {
      region('noodle', 0, 0, 512, 256, .3, (c, w, h) => {
        c.fillStyle = '#9a5a1f'; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 420; i++) { // strands
          const y = hash(i, 1, 7) * h, x = hash(i, 2, 7) * w, k = hash(i, 3, 7);
          c.strokeStyle = k < .33 ? '#d79a45' : k < .66 ? '#c27f30' : '#7a3f12'; c.lineWidth = 2.5 + hash(i, 4, 7) * 2.5;
          c.beginPath(); c.moveTo(x - 40, y); c.bezierCurveTo(x - 15, y - 14, x + 15, y + 14, x + 40, y); c.stroke();
        }
      });
      region('egg', 0, 264, 256, 200, .28, (c, w, h) => {
        const g = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
        g.addColorStop(0, '#fffdf6'); g.addColorStop(.75, '#fbf3df'); g.addColorStop(1, '#c98b3e'); // browned lace at the edge
        c.fillStyle = g; c.fillRect(0, 0, w, h);
      });
    });
    const parts = [], random = Rules.makeRandom(111);
    parts.push(part(displace(blob(1, 3), .16, 1.6, 4), { region: a.regions.noodle, at: [0, 4, 0], size: [28, 9, 21] }));
    for (let i = 0; i < 52; i++) { // the strands make the heap; the middle is left for the egg
      const angle = random() * 6.28, r = 9 + random() * 17, points = [];
      for (let s = 0; s < 5; s++) {
        const aa = angle + s * .5, rr = r * (1 - s * .05), x = Math.cos(aa) * rr, z = Math.sin(aa) * rr * .78;
        points.push(new T.Vector3(x, 4 + 9.6 * Math.sqrt(Math.max(0, 1 - (x * x / 841 + z * z / 484))) + 1 + Math.sin(s * 2.4 + i) * 1.6, z));
      }
      parts.push(part(new T.TubeGeometry(new T.CatmullRomCurve3(points), 18, 1.35, 6), { region: a.regions.noodle, tint: ['#ffd38a', '#ffffff', '#e8a85a'][i % 3] }));
    }
    const white = displace(welded(new T.CylinderGeometry(12, 12.5, 1.6, 22, 1)), .5, .4, 2);
    parts.push(part(planarUv(white, 26), { region: a.regions.egg, at: [2, 15.6, 1], size: [1, 1, .9], turn: [.08, 0, -.06] })); // the fried egg
    parts.push(part(new T.SphereGeometry(4.6, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), { region: a.regions.plain, tint: '#f6a011', at: [3, 16.2, 2], size: [1, .62, 1] }));
    for (let i = 0; i < 14; i++) { // sawi, carrot, tomato, fried shallots
      const k = i % 4, angle = random() * 6.28, r = 14 + random() * 12;
      const at = [Math.cos(angle) * r, 7 + random() * 4, Math.sin(angle) * r * .75];
      if (k === 0) parts.push(part(new T.SphereGeometry(1, 8, 5), { region: a.regions.plain, tint: '#3f9a32', at, size: [6, .8, 3.4], turn: [random() * .6, random() * 3, 0] }));
      else if (k === 1) parts.push(part(new T.CylinderGeometry(2.2, 2.2, .8, 10), { region: a.regions.plain, tint: '#f07a1e', at, turn: [random(), 0, random()] }));
      else if (k === 2) parts.push(part(new T.CylinderGeometry(3.2, 3.2, 1, 12, 1, false, 0, Math.PI), { region: a.regions.plain, tint: '#e2321e', at, turn: [random(), random() * 3, 0] }));
      else parts.push(part(blob(1.5, 0), { region: a.regions.plain, tint: '#a85a1a', at, size: [1.3, .5, 1] }));
    }
    return { geometry: merge(parts), atlas: a };
  };

  KINDS.martabak = () => { // martabak manis: thick slices, honeycomb inside, chocolate sprinkles, cheese and butter between
    const a = atlas(512, region => {
      region('crumb', 0, 0, 256, 256, .55, (c, w, h) => {
        c.fillStyle = '#f2c24f'; c.fillRect(0, 0, w, h);
        const random = Rules.makeRandom(121);
        for (let i = 0; i < 260; i++) { // the honeycomb: tall holes
          const x = random() * w, y = random() * h, r = 2 + random() * 5;
          c.fillStyle = '#c98a1e'; c.beginPath(); c.ellipse(x, y, r * .7, r * 1.6, 0, 0, 7); c.fill();
          c.fillStyle = '#ffe08a'; c.beginPath(); c.ellipse(x - 1, y - 1, r * .4, r * .9, 0, 0, 7); c.fill();
        }
      });
      region('crust', 256, 0, 256, 256, .22, (c, w, h) => {
        gradient(c, w, h, [[0, '#7c3d10'], [.5, '#a35a1d'], [1, '#86430f']]);
        speckle(c, w, h, 500, ['#c27a33', '#5e2c0a'], [2, 6], 122);
        c.globalAlpha = .35; speckle(c, w, h, 60, ['#ffe0a0'], [6, 16], 123); c.globalAlpha = 1; // butter shining on it
      });
      region('filling', 0, 264, 256, 120, .35, (c, w, h) => {
        c.fillStyle = '#3a2014'; c.fillRect(0, 0, w, h);
        speckle(c, w, h, 900, ['#24120a', '#5a321e', '#f5d76e', '#fff3c4'], [1.5, 4], 124, 'grain'); // meses, cheese, condensed milk
      });
    });
    const parts = [];
    function slice(x, y, z, turn) {
      for (const [dy, h, region] of [[0, 3.6, 'crumb'], [3.6, 1.8, 'filling'], [5.4, 3.4, 'crumb'], [8.8, .9, 'crust']]) {
        parts.push(part(new T.BoxGeometry(26, h, 17), { region: a.regions[region], at: [x, y + dy + h / 2, z], turn: [0, turn, 0] }));
      }
      for (let i = 0; i < 10; i++) { // sprinkles and cheese falling out at the cut
        const s = hash(i, x | 0, 9);
        parts.push(part(new T.BoxGeometry(2.4, .9, .9), { region: a.regions.plain, tint: s < .6 ? '#2a140a' : '#f6d763',
          at: [x + (hash(i, 2, 3) - .5) * 24, y + 9.9, z + (hash(i, 4, 5) - .5) * 14], turn: [0, hash(i, 6, 7) * 3, 0] }));
      }
    }
    slice(-14, 0, 0, .05); slice(14, 0, 1, -.08); slice(0, 9.6, -1, .35);
    return { geometry: merge(parts), atlas: a };
  };

  // ----- the dishes of 29 Dec 2026: they share one set of textures, so that thirteen more cost a phone little memory -----
  let shared = null;
  function sharedAtlas() {
    if (shared) return shared;
    const flat = color2 => (c, w, h) => { c.fillStyle = color2; c.fillRect(0, 0, w, h); };
    const cell = (i, roughness, draw) => [i % 4 * 192, Math.floor(i / 4) * 192, 192, 192, roughness, draw];
    shared = atlas(768, region => {
      const add = (name, i, roughness, draw) => region(name, ...cell(i, roughness, draw));
      add('fried', 0, .36, (c, w, h) => { // lumpia skin: golden, blistered
        gradient(c, w, h, [[0, '#b8671c'], [.5, '#e0a040'], [1, '#b06018']]);
        speckle(c, w, h, 310, ['#a85a14', '#c77a26'], [2, 6], 201); speckle(c, w, h, 260, ['#f3c468', '#f9d98a'], [1.5, 4.5], 202);
      });
      add('batter', 1, .4, (c, w, h) => { // mendoan: pale, floppy batter, tempe seen through it, spring onion in it
        flat('#eec373')(c, w, h);
        speckle(c, w, h, 80, ['#fbe6b4', '#f7dba0'], [7, 13], 203); speckle(c, w, h, 100, ['#dca44c', '#f6d48c'], [1.5, 4], 204);
        speckle(c, w, h, 70, ['#3f8f2e', '#5cb040'], [4, 8], 205, 'grain');
      });
      add('dough', 2, .42, (c, w, h) => { // siomay: pleats of a thin skin
        flat('#f7e3b4')(c, w, h);
        for (let x = 0; x < w; x += 21) { c.fillStyle = '#d9b674'; c.fillRect(x, 0, 6, h); c.fillStyle = '#fff6da'; c.fillRect(x + 8, 0, 6, h); }
        speckle(c, w, h, 120, ['#e6c88c', '#fff8e2'], [1.5, 4], 206);
      });
      add('peanut', 3, .18, (c, w, h) => {
        flat('#a9662a')(c, w, h);
        speckle(c, w, h, 430, ['#c98a45', '#7c4417', '#dba561'], [1.5, 5], 207); speckle(c, w, h, 40, ['#d8301a'], [2, 4], 208);
      });
      add('roast', 4, .24, (c, w, h) => { // kambing guling: glazed and charred
        gradient(c, w, h, [[0, '#6b2a0d'], [.45, '#b05a20'], [1, '#6e2c0e']]);
        speckle(c, w, h, 430, ['#4a1a07', '#83380f', '#d58238'], [2, 6], 209);
        for (let i = 0; i < 8; i++) { c.fillStyle = 'rgba(40,14,4,.7)'; c.fillRect(i * 24 + 5, 0, 7, h); }
      });
      add('fish', 5, .3, (c, w, h) => { // ikan bakar: scales under a sweet soy glaze, pale at the belly
        gradient(c, w, h, [[0, '#7a3c12'], [.4, '#c8782a'], [.7, '#eab466'], [1, '#f4d6a0']]);
        c.strokeStyle = 'rgba(110,50,12,.5)'; c.lineWidth = 2;
        for (let y = 40; y < 140; y += 16) for (let x = (y / 16 % 2) * 4; x < w; x += 8) { c.beginPath(); c.ellipse(x, y, 4, 9, 0, 0, Math.PI); c.stroke(); }
      });
      add('klepon', 6, .5, (c, w, h) => { // green, rolled in grated coconut
        flat('#54ad38')(c, w, h); speckle(c, w, h, 160, ['#469a2d', '#6cc24a'], [3, 8], 211);
        speckle(c, w, h, 200, ['#ffffff', '#f4f8ea'], [3.5, 7], 212, 'grain');
      });
      add('sesame', 7, .45, (c, w, h) => {
        flat('#cf8d3c')(c, w, h); speckle(c, w, h, 160, ['#b87428', '#dca052'], [3, 8], 213);
        speckle(c, w, h, 260, ['#fff3d0', '#f6e2b2'], [3, 5], 214, 'grain');
      });
      add('greens', 8, .4, (c, w, h) => {
        flat('#3f8f30')(c, w, h); speckle(c, w, h, 260, ['#5fb548', '#2f7424', '#86cf62'], [4, 12], 215, 'grain');
      });
      add('weave', 9, .5, (c, w, h) => { // ketupat: strips of young palm leaf over and under
        const n = 8, s = w / n;
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          const over = (i + j) % 2; c.fillStyle = over ? '#d3e06c' : '#7fae38'; c.fillRect(i * s, j * s, s, s);
          c.fillStyle = 'rgba(40,70,10,.45)'; if (over) c.fillRect(i * s, j * s, s, 3); else c.fillRect(i * s, j * s, 3, s);
          c.fillStyle = 'rgba(255,255,220,.35)'; if (over) c.fillRect(i * s, j * s + s * .4, s, 3); else c.fillRect(i * s + s * .4, j * s, 3, s);
        }
      });
      add('prawn', 10, .22, (c, w, h) => { // bands across the tail
        for (let x = 0; x < w; x += 32) { c.fillStyle = '#ee5f24'; c.fillRect(x, 0, 32, h); c.fillStyle = '#ffb487'; c.fillRect(x, 0, 11, h); c.fillStyle = '#b93a10'; c.fillRect(x + 28, 0, 4, h); }
        speckle(c, w, h, 100, ['#ff8a4e', '#d64a16'], [2, 4], 216);
      });
      add('layers', 11, .34, (c, w, h) => { // kue lapis: seven steamed layers
        ['#e0245e', '#fff1ea', '#35a552', '#fff1ea', '#f0568a', '#fff1ea', '#35a552'].forEach((fill, i) => { c.fillStyle = fill; c.fillRect(0, i * h / 7, w, h / 7 + 1); });
      });
      add('fishcake', 12, .34, (c, w, h) => { // pempek: pale, fried in patches
        flat('#e9bf80')(c, w, h); speckle(c, w, h, 150, ['#f6dcab', '#fbe8c4'], [4, 12], 217); speckle(c, w, h, 100, ['#c98a3c', '#b9742a'], [2, 6], 218);
      });
      add('glass', 13, .06, (c, w, h) => { // es dawet, from the rim (above) to the palm sugar at the bottom
        gradient(c, w, h, [[0, '#ffffff'], [.12, '#fbf6e8'], [.6, '#f6ecd6'], [.74, '#b06a2c'], [.8, '#7c3a0e'], [1, '#6a2f0a']]);
        const random = Rules.makeRandom(219);
        c.lineCap = 'round';
        for (let i = 0; i < 40; i++) { // cendol
          const x = random() * w, y = h * (.3 + random() * .42), t = (random() - .5) * 18;
          for (const [stroke, width] of [['#257a34', 11], ['#5fc048', 7]]) { c.strokeStyle = stroke; c.lineWidth = width; c.beginPath(); c.moveTo(x - 11, y - t); c.quadraticCurveTo(x, y + t, x + 11, y); c.stroke(); }
        }
        c.globalAlpha = .5; c.fillStyle = '#ffffff'; for (const x of [.12, .17, .6]) c.fillRect(w * x, h * .06, w * .025, h * .86); c.globalAlpha = 1;
      });
      add('leaf', 14, .38, (c, w, h) => { // banana leaf
        flat('#2f8a3a')(c, w, h);
        for (let y = 0; y < h; y += 9) { c.fillStyle = y % 18 ? '#27762f' : '#45a24c'; c.fillRect(0, y, w, 3); }
        c.fillStyle = '#a7cf6a'; c.fillRect(w / 2 - 4, 0, 8, h);
      });
    });
    return shared;
  }
  // The parts of one of these dishes: add(shape, region or color, where, size, turn).
  function dishOf(build) {
    const a = sharedAtlas(), parts = [];
    let seed = 1;
    build((geo, look, at, size, turn) => {
      const isColor = look[0] === '#';
      parts.push(part(geo, { region: a.regions[isColor ? 'plain' : look], ...(isColor ? { tint: look } : {}), at, size, turn, vary: .08, seed: seed++ }));
    });
    return { geometry: merge(parts), atlas: a };
  }
  const ball = (w = 16, h = 12) => new T.SphereGeometry(1, w, h);
  const rough = (amount, seed, w = 16, h = 12) => displace(ball(w, h), amount, 1.5, seed);
  const curve = points => new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
  const pool = (add, look, x, z, w, d, h = 2.4) => add(displace(blob(1, 2), .14, 1.3, 7), look, [x, h * .6, z], [w, h, d]); // sauce under a dish
  const FLAT = -Math.PI / 2;

  KINDS.mendoan = () => dishOf(add => { // two wide, floppy slabs of tempe
    [[2, 2.6, 2, .1], [-2, 8, -2, -.12]].forEach(([x, y, z, turn], k) => {
      const slab = new T.BoxGeometry(74, 3.6, 38, 18, 1, 9), p = slab.attributes.position;
      for (let i = 0; i < p.count; i++) { // an uneven edge, and it hangs in waves
        const px = p.getX(i), pz = p.getZ(i), edge = 1 + (noise(px * .07 + k * 9, 3, pz * .07) - .5) * .12;
        p.setXYZ(i, px * edge, p.getY(i) + Math.sin(px * .11 + k * 2) * 1.3 + (noise(px * .16, k, pz * .16) - .5) * 1.8, pz * edge);
      }
      slab.computeVertexNormals(); add(slab, 'batter', [x, y, z], [1, 1, 1], [0, turn, 0]);
    });
    for (const [x, z, turn] of [[-10, 8, .5], [-3, 11, .1]]) add(new T.ConeGeometry(1.8, 13, 7), '#3f9a2c', [x, 11.6, z], [1, 1, 1], [0, turn, 1.45]); // cabe rawit
  });

  KINDS.lumpia = () => dishOf(add => { // four fried rolls, slanted so that the cut ends with their filling are seen
    [[-3, 5, 12, -.5], [0, 5, 0, -.44], [3, 5, -12, -.5], [0, 12.8, 5, -.34]].forEach(([x, y, z, turn], k) => {
      add(displace(new T.CylinderGeometry(5.6, 5.6, 60, 14, 10), .3, .3, k), 'fried', [x, y, z], [1, 1, 1], [0, turn, Math.PI / 2]);
      const at = far => [x + far * Math.cos(turn), y, z - far * Math.sin(turn)];
      add(ball(12, 8), 'fried', at(-30), [2.4, 5.5, 5.5], [0, turn, 0]);
      add(new T.CylinderGeometry(4.9, 4.9, .8, 16), '#fbecc4', at(30.4), [1, 1, 1], [0, turn, Math.PI / 2]);
      for (let i = 0; i < 8; i++) { // carrot, spring onion and bamboo shoot
        const r = i ? 2.9 : 0, [ex, , ez] = at(30.9), side = Math.cos(i * .9) * r;
        add(blob(1, 0), ['#f07a1e', '#4fa83a', '#c98a45'][i % 3], [ex + side * Math.sin(turn), y + Math.sin(i * .9) * r, ez + side * Math.cos(turn)], [1.1, 1.3, 1.3]);
      }
    });
  });

  KINDS.siomay = () => dishOf(add => { // three dumplings, a roll of cabbage and half an egg under peanut sauce
    pool(add, 'peanut', 0, 1, 32, 22);
    const cup = [[0, 0], [8, 0], [10.6, 3], [11.4, 8], [10.4, 13], [8.6, 16.4], [6, 15.4], [0, 14.4]];
    for (const [x, z, k] of [[-17, 4, 1], [3, 8, 2], [-5, -11, 3]]) {
      add(displace(lathe(cup, 22), .5, .3, k), 'dough', [x, .8, z], [1, 1, 1], [0, k, 0]);
      add(rough(.12, k), '#d8a27a', [x, 15.4, z], [6.6, 2.8, 6.6]); // the fish filling
      add(rough(.22, k + 5), 'peanut', [x + 1, 17, z + 2], [7.6, 2.8, 7.2]);
      add(ball(8, 6), '#f07a1e', [x - 2, 19.4, z + 2], [1.8, 1.1, 1.8]);
    }
    add(rough(.14, 9), '#c4e393', [20, 7.6, -3], [9.4, 8, 13], [0, .3, 0]); // kol gulung
    add(new T.TorusGeometry(8.4, .9, 5, 20), '#86bd52', [20, 7.6, -3], [1, .9, 1], [0, .3, 0]);
    add(rough(.2, 11), 'peanut', [20, 14, 0], [7, 2.6, 8]);
  });

  KINDS.kambing = () => dishOf(add => { // kambing guling: a rack of ribs carved off the spit
    add(displace(blob(1, 3), .13, 1.5, 4), 'roast', [3, 8, 2], [33, 8.6, 16.5]);
    add(displace(blob(1, 3), .15, 1.7, 8), 'roast', [8, 13, -3], [23, 6.4, 12]);
    for (let i = 0; i < 5; i++) { // the ribs, up and away from the meat
      const x = -23 + i * 11;
      add(new T.TubeGeometry(curve([[x + 4, 8, -6], [x, 14, -14], [x - 5, 19, -19]]), 10, 1.9, 8), '#f3e7d0', [0, 0, 0]);
      add(ball(10, 8), '#fbf4e4', [x - 5.2, 19.2, -19.2], [2.6, 2.3, 2.5]);
    }
    for (let i = 0; i < 4; i++) add(new T.BoxGeometry(1.8, 1, 17), '#3a1406', [-14 + i * 11, 15.6 + (i === 0 ? -1.6 : i === 3 ? 2 : 1.6), 5], [1, 1, 1], [.42, .35, 0]); // the marks of the fire
    for (const [x, z] of [[-24, 12], [-17, 15]]) add(new T.TorusGeometry(4, .9, 5, 16), '#e3b6cf', [x, 1.4, z], [1, 1, 1], [FLAT + .15, 0, 0]); // raw shallot
    for (const [x, z, turn] of [[24, 14, .4], [18, 17, -.5]]) add(ball(10, 6), '#3d8a2c', [x, 4.4, z], [7, .9, 3.6], [.5, turn, .2]);
  });

  KINDS.ikan = () => dishOf(add => { // ikan bakar: a whole fish stood up on a banana leaf, lime and sambal by it
    add(displace(new T.CylinderGeometry(1, 1, 1, 24, 1), .02, 3, 1), 'leaf', [0, .6, 1], [43, 1, 18]);
    const body = ball(30, 18), p = body.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), k = x > 0 ? 1 - .62 * x * x : 1 - .1 * x * x; p.setXYZ(i, x, p.getY(i) * k, p.getZ(i) * k); } // thinner to the tail
    body.computeVertexNormals(); add(body, 'fish', [-6, 8.6, 0], [32, 8, 8.4], [-.2, 0, 0]);
    for (const turn of [.62, -.5]) add(ball(10, 6), 'fish', [31, 9 + turn * 6, 0], [11, 4, 1.4], [0, 0, turn]); // the tail
    add(ball(14, 6), 'fish', [-3, 15, -1], [14, 4, 1.2], [-.2, 0, -.08]); add(ball(10, 6), '#a85c1e', [-10, 7, 8], [6, 2.6, 1], [.1, -.3, -.4]); // fins
    for (const x of [-7, 2, 11]) add(new T.BoxGeometry(2, 9 - Math.abs(x) * .3, 1.2), '#38170a', [x, 10.4, 7.6 - Math.max(0, x) * .16], [1, 1, 1], [-.28, 0, -.4]); // the marks of the grill
    add(new T.TorusGeometry(6, .6, 5, 16, Math.PI), '#6e3410', [-23, 9, 7.4], [.7, 1, 1], [-.1, -.35, -Math.PI / 2]); // the gill
    add(ball(10, 8), '#ffffff', [-31, 11, 5.4], [2.3, 2.3, 1.4]); add(ball(8, 6), '#160c10', [-31.4, 11, 6.5], [1.3, 1.3, .8]);
    add(displace(blob(1, 2), .2, 1.4, 6), '#c5200f', [15, 2.8, 13], [8, 2.6, 4.5]); // sambal
    for (const x of [-15, -8]) { // lime
      add(new T.CylinderGeometry(4.4, 4.4, 1.2, 18), '#e2f29a', [x, 4.4, 13.6], [1, 1, 1], [1.1, 0, 0]); add(new T.TorusGeometry(4.4, .7, 5, 18), '#3f9a2c', [x, 4.4, 13.8], [1, 1, 1], [1.1 + FLAT, 0, 0]);
    }
  });

  KINDS.klepon = () => dishOf(add => { // six green balls in coconut on a leaf, one bitten: the palm sugar runs out
    add(displace(new T.CylinderGeometry(1, 1, 1, 24, 1), .02, 3, 1), 'leaf', [0, .6, 0], [31, 1, 20]);
    for (const [x, y, z, k] of [[-17, 8, -3, 1], [0, 8, -8, 2], [17, 8, -3, 3], [-8.5, 8, 8, 4], [9, 8, 8, 5], [0, 15.6, -1, 6]]) add(rough(.06, k, 20, 14), 'klepon', [x, y, z], [8.4, 7.6, 8.4], [k, k * 2, 0]);
    add(displace(blob(1, 2), .12, 1.6, 3), '#6a2f0a', [11, 1.7, 15], [8, 1.4, 5]);
    add(ball(12, 8), '#7c3a0e', [10.5, 7.5, 14.6], [4.2, 3.8, 2.4]);
  });

  KINDS.onde = () => dishOf(add => { // onde-onde: sesame balls, one halved to its mung bean paste
    for (const [x, y, z, k] of [[-17, 9, -4, 1], [2, 9, -10, 2], [19, 9, -2, 3], [0, 17, -3, 4]]) add(rough(.05, k, 20, 14), 'sesame', [x, y, z], [9.4, 8.8, 9.4], [k, k * 2, 0]);
    add(new T.SphereGeometry(1, 20, 12, 0, Math.PI), 'sesame', [0, 9, 8], [9.4, 8.8, 9.4], [.35, Math.PI, 0]); // its cut side to the camera
    const face = (r, look, z) => add(new T.CylinderGeometry(r, r, .6, 22), look, [0, 9 - z * .35, 8 + z], [1, 1, .95], [Math.PI / 2 + .35, 0, 0]);
    face(9.2, '#d29a4e', 0); face(8.2, '#fbeccb', .4); face(5.8, '#b5b04a', .8);
  });

  KINDS.gado = () => dishOf(add => { // gado-gado: greens, bean sprouts, tofu, egg and peanut sauce, a red kerupuk on top
    add(rough(.1, 3, 24, 14), 'greens', [0, 6.6, 0], [31, 6.4, 22]);
    const random = Rules.makeRandom(221);
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28, r = .8 + random() * .16; add(ball(8, 5), i % 3 ? 'greens' : '#a5d86a', [Math.cos(a) * 31 * r, 4 + random() * 3, Math.sin(a) * 22 * r], [8, 1.3, 5], [random() - .5, -a, .35]); }
    for (let i = 0; i < 12; i++) { // tauge
      const a = random() * 6.28, x = Math.cos(a) * 23, z = Math.sin(a) * 16;
      add(new T.TubeGeometry(curve([[x - 4, 9, z], [x, 11.4, z + 1.5], [x + 4, 9.4, z + 3]]), 6, .8, 5), '#fbf6de', [0, 0, 0]); add(ball(6, 5), '#ecd86a', [x + 4, 9.6, z + 3], [1.5, 1.2, 1.2]);
    }
    for (const [x, z, turn] of [[-22, 9, .3], [-15, 14, .8], [23, 6, .2]]) add(new T.BoxGeometry(8, 6, 7), 'fried', [x, 8, z], [1, 1, 1], [.15, turn, .1]); // tahu
    for (const [x, z] of [[14, 14], [21, -6], [-24, -5]]) add(new T.CylinderGeometry(3.4, 3.4, 1.4, 12), '#f07a1e', [x, 9.6, z], [1, 1, 1], [.4, 0, .2]);
    add(rough(.2, 5, 20, 12), 'peanut', [0, 11, 1], [19, 4.4, 13]);
    add(ball(16, 10), '#fffaf0', [-5, 15, 4], [7.6, 3.4, 5.8], [.35, .3, 0]); add(ball(12, 8), '#f6a011', [-5, 17, 5], [3.7, 1.9, 3.2], [.35, 0, 0]);
    for (const [x, turn] of [[9, .3], [14, -.4]]) add(ball(12, 8), '#e2321e', [x, 14.6, 5], [5, 2, 3], [.3, turn, .1]);
  });

  KINDS.ketupat = () => dishOf(add => { // two woven diamonds of young palm leaf, leaning back so that the weave is seen
    const pillow = () => { // a square cushion, its corner to the camera
      const g = new T.BoxGeometry(2, 2, 2, 10, 4, 10), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setXYZ(i, x, p.getY(i) * (.42 + .58 * Math.sqrt(Math.max(0, (1 - x * x) * (1 - z * z)))), z); }
      g.computeVertexNormals(); return g;
    };
    for (const [x, z, k] of [[-15, 1, .06], [15, -2, -.08]]) add(pillow(), 'weave', [x, 11.4, z], [12.6, 5.8, 12.6], [.62, Math.PI / 4 + k, 0]);
    for (const [side, y, z] of [[-1, 9, 0], [-1, 6, 4], [1, 9, -3], [1, 6, 1]]) { // the ends of the leaves
      add(new T.TubeGeometry(curve([[side * 30, 11, z], [side * 35, y + 4, z + 2], [side * 39, y, z + 4], [side * 41, y - 5, z + 6]]), 10, 1.5, 5), y > 7 ? '#c4d65c' : '#9cc044', [0, 0, 0]);
    }
  });

  KINDS.udang = () => dishOf(add => { // three curled prawns in red sauce
    pool(add, '#bf230e', 0, 0, 31, 19, 2.6);
    for (const [x, z, turn, k] of [[-15, 3, .3, 1], [14, 5, -.5, 2], [1, -9, 2.6, 3]]) {
      const points = Array.from({ length: 7 }, (_, i) => { const a = -.5 + i / 6 * 4.1, r = 9 - i * .35; return [Math.cos(a) * r, 6 + Math.sin(i / 6 * Math.PI) * 1.6, -Math.sin(a) * r]; });
      const place = ([px, py, pz]) => [x + px * Math.cos(turn) + pz * Math.sin(turn), py, z - px * Math.sin(turn) + pz * Math.cos(turn)];
      const at = points.map(place);
      at.slice(0, 6).forEach((from, i) => { // its rings, thinner to the tail
        const to = at[i + 1], mid = from.map((v, j) => (v + to[j]) / 2), angle = Math.atan2(-(to[2] - from[2]), to[0] - from[0]), r = 5.2 - i * .5;
        add(ball(12, 8), 'prawn', mid, [5, r, r], [0, angle, 0]);
      });
      const tail = at[6], head = at[0], back = Math.atan2(-(tail[2] - at[5][2]), tail[0] - at[5][0]);
      for (const s of [-.45, .45]) add(ball(8, 5), '#c93a12', [tail[0] + Math.cos(back + s) * 4, tail[1], tail[2] - Math.sin(back + s) * 4], [5, .9, 2.2], [0, back + s, .15]);
      add(ball(6, 5), '#1a0d10', [head[0], head[1] + 3.4, head[2] + 2.4], [1.1, 1.1, 1.1]);
      add(ball(6, 5), '#ffd23f', [x + k - 2, 4.4, z], [1.5, .8, 1.5]);
    }
    for (const [x, z] of [[-3, 12], [25, -6], [-25, -7]]) add(new T.TorusGeometry(2.1, .8, 5, 10), '#4fae3a', [x, 4.2, z], [1, 1, 1], [FLAT, 0, 0]);
  });

  KINDS.lapis = () => dishOf(add => { // kue lapis: slices of pink, white and green layers, on a leaf
    add(new T.BoxGeometry(72, 1, 32), 'leaf', [0, .5, 0]);
    for (const [x, z, turn] of [[-18.5, -2, .08], [2, 2, -.06], [21, -1, .1]]) {
      add(new T.BoxGeometry(17, 15.4, 24), 'layers', [x, 8.7, z], [1, 1, 1], [0, turn, 0]);
      add(new T.BoxGeometry(17.1, .7, 24.1), '#e0245e', [x, 16.6, z], [1, 1, 1], [0, turn, 0]); // the glossy top
    }
  });

  KINDS.pempek = () => dishOf(add => { // pempek kapal selam cut to its egg, two lenjer, noodles and cucumber in dark cuko
    pool(add, '#3a1608', 0, 1, 36, 21, 2.8);
    add(rough(.05, 2, 24, 16), 'fishcake', [-12, 8.6, -5], [20, 7.8, 11], [0, .12, 0]);
    const half = new T.SphereGeometry(1, 22, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); // the other half, its cut side up to the camera
    add(half, 'fishcake', [2, 10, 8], [16, 8, 9.6], [.55, -.08, 0]);
    const face = (rx, rz, look, up) => add(new T.CylinderGeometry(1, 1, .7, 24), look, [2, 10 + up * .85, 8 + up * .52], [rx, 1, rz], [.55, -.08, 0]);
    face(15.8, 9.4, '#fbecd0', .1); face(10, 6.2, '#fffdf4', .5); face(6, 4, '#f5a315', .9);
    for (const [x, y, z, turn] of [[20, 5.6, -9, .3], [23, 5.6, 2, -.2]]) { add(displace(new T.CylinderGeometry(4.8, 4.8, 17, 14, 4), .3, .3, x), 'fishcake', [x, y, z], [1, 1, 1], [0, turn, Math.PI / 2]); for (const s of [-1, 1]) add(ball(12, 6), 'fishcake', [x + s * 8.4 * Math.cos(turn), y, z - s * 8.4 * Math.sin(turn)], [2.2, 4.7, 4.7]); }
    const random = Rules.makeRandom(222);
    for (let i = 0; i < 7; i++) { const x = -27 + random() * 9, z = 5 + random() * 10; add(new T.TubeGeometry(curve([[x - 6, 3.4, z], [x - 2, 6, z + 2], [x + 3, 4.6, z - 1], [x + 7, 3.6, z + 2]]), 10, .95, 5), '#f6d045', [0, 0, 0]); }
    for (let i = 0; i < 7; i++) { const x = 17 + random() * 13, z = 10 + random() * 6, turn = random() * 3; add(new T.BoxGeometry(4.2, 3.6, 4.2), '#c9eb9c', [x, 4.2 + random() * 2, z], [1, 1, 1], [0, turn, .1]); add(new T.BoxGeometry(4.3, .8, 4.3), '#2f7a2a', [x, 6.4 + random() * .6, z], [1, 1, 1], [0, turn, .1]); }
  });

  KINDS.dawet = () => dishOf(add => { // es dawet in a tall straight glass: palm sugar, green cendol, coconut milk, ice on top
    add(lathe([[17, 0], [18, 1], [21.4, 27], [22, 30.4], [21, 30.6]], 36), 'glass', [0, 0, 0], [1, 1, 1], [0, Math.PI, 0]);
    add(new T.CylinderGeometry(17, 17, .8, 28), '#5e2a08', [0, .5, 0]);
    add(new T.CylinderGeometry(20.6, 20.6, 1, 32), '#fdf8ea', [0, 28.4, 0]);
    add(new T.TorusGeometry(21.4, .8, 6, 36), '#ffffff', [0, 30.4, 0], [1, 1, 1], [FLAT, 0, 0]);
    const random = Rules.makeRandom(223);
    for (let i = 0; i < 16; i++) { // cendol floating
      const a = random() * 6.28, r = 4 + random() * 12, x = Math.cos(a) * r, z = Math.sin(a) * r;
      add(new T.TubeGeometry(curve([[x - 4, 29, z], [x - 1, 30.4, z + 1.5], [x + 3, 29.4, z - 1]]), 7, 1.5, 6), '#4fb23e', [0, 0, 0]);
    }
    for (const [x, z, k] of [[-7, 3, 1], [6, 6, 2], [3, -8, 3]]) add(new T.BoxGeometry(7.4, 5.4, 7.4), '#eaf6fb', [x, 30.4, z], [1, 1, 1], [.2 * k, k, .15]);
    add(new T.TubeGeometry(curve([[-13, 29.4, -4], [-4, 31, 9], [8, 30, 12], [14, 29.4, 3]]), 16, 1.2, 6), '#7c3a0e', [0, 0, 0]); // the last of the sugar
  });

  // ----- the dish materials -----
  // Food that looks good to eat: sauces and glazes shine (low roughness in their regions), and a little of its own colour glows,
  // so that it stays rich and warm in the shade instead of going grey, as under a food photographer's lamps.
  // Its colours are also made deeper and a little warmer than painted (APPETITE), only on the food.
  const APPETITE = { saturation: 1.3, warmth: [1.06, 1, .9], glow: .2 };
  function material(atlasOf) {
    const m = new T.MeshStandardMaterial({ map: atlasOf.map, roughnessMap: atlasOf.roughnessMap, bumpMap: atlasOf.bumpMap, bumpScale: 1.2,
      roughness: 1, metalness: 0, vertexColors: true, emissive: '#ffffff' });
    m.onBeforeCompile = shader => {
      // after the texture and each part's own colour: deeper and warmer, then a little of that same colour glows
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { float grey = dot(diffuseColor.rgb, vec3(.299, .587, .114));
          diffuseColor.rgb = max(vec3(0.), mix(vec3(grey), diffuseColor.rgb, ${APPETITE.saturation.toFixed(2)})) * vec3(${APPETITE.warmth.map(v => v.toFixed(2)).join(', ')}); }`)
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance = diffuseColor.rgb * ${APPETITE.glow.toFixed(2)};`);
    };
    m.customProgramCacheKey = () => 'food';
    return m;
  }

  // { geometry, material } for each kind, modelled when it is first asked for: world3d.js takes them one at a time.
  function makeDishes() {
    const out = {};
    for (const [kind, make] of Object.entries(KINDS)) {
      let dish = null;
      Object.defineProperty(out, kind, { enumerable: true, get() {
        if (!dish) { const made = make(); dish = { geometry: made.geometry, material: material(made.atlas) }; }
        return dish;
      } });
    }
    return out;
  }

  // ----- plate, hand, trays -----
  const porcelain = () => new T.MeshStandardMaterial({ color: '#fbfaf5', roughness: .16, metalness: 0 });
  const gold = () => new T.MeshStandardMaterial({ color: '#f2c14e', roughness: .25, metalness: 1 });
  // A plate for one dish, as at a kondangan buffet: a little wider than the widest dish, never so wide that two would fit side by side.
  const PLATE_SCALE = .68;
  function plate() { // its top at y = 0 in the middle, rim up at 7
    const group = new T.Group(), k = PLATE_SCALE;
    const body = lathe([[0, -7], [40, -7], [43, -6.4], [42, -5], [50, -1.4], [58, .6], [66, 2.4], [72.5, 4.6], [76.6, 6.6], [77, 7.3],
      [76, 7.5], [70.5, 5.3], [62, 2.6], [52, .6], [40, 0], [0, 0]].map(([r, y]) => [r * k, y]), 64);
    const mesh = new T.Mesh(body, porcelain()); mesh.castShadow = mesh.receiveShadow = true;
    const rim = new T.Mesh(new T.TorusGeometry(76.4 * k, 1.05, 6, 64), gold()); rim.rotation.x = Math.PI / 2; rim.position.y = 7.2;
    const line = new T.Mesh(new T.TorusGeometry(58.5 * k, .45, 4, 64), gold()); line.rotation.x = Math.PI / 2; line.position.y = 1.1;
    const red = new T.Mesh(new T.TorusGeometry(76.4 * k, 3.2, 6, 48), new T.MeshBasicMaterial({ color: '#ff2b2b', toneMapped: false }));
    red.rotation.x = Math.PI / 2; red.position.y = 7.2; red.visible = false;
    group.add(mesh, rim, line, red);
    return { group, red };
  }
  function batikTexture() { // the sleeve of a black evening suit: a fine twill and a faint pinstripe (the name stays: it was batik)
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#18161c'; x.fillRect(0, 0, 256, 256);
    x.save(); x.translate(128, 128); x.rotate(-Math.PI / 4); x.translate(-200, -200);
    for (let row = 0; row < 400; row += 4) { x.fillStyle = row % 8 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.25)'; x.fillRect(0, row, 400, 2); }
    x.restore();
    for (let col = 0; col < 256; col += 32) { x.fillStyle = 'rgba(232, 201, 143, .18)'; x.fillRect(col, 0, 1, 256); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(2, 2);
    return t;
  }
  // The forearm comes up from below the screen to the middle of the plate, as in the flat drawing; the hand under the plate
  // is hidden by it. The arm stays upright when the plate tilts.
  function limb(from, to, r1, r2, material, open = false) {
    const a = new T.Vector3(...from), b = new T.Vector3(...to), length = a.distanceTo(b);
    const mesh = new T.Mesh(new T.CylinderGeometry(r2, r1, length, 18, 1, open), material);
    mesh.position.copy(a).add(b).multiplyScalar(.5);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    mesh.castShadow = true;
    return mesh;
  }
  function kebayaTexture() { // pink brocade with white lace flowers
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#eec3cc'; x.fillRect(0, 0, 256, 256); // blush satin
    for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
      const cx = col * 32 + (row % 2) * 16 + 8, cy = row * 32 + 16;
      x.fillStyle = 'rgba(255,255,255,.85)';
      for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(cx + 5 * Math.cos(i * 1.2566), cy + 5 * Math.sin(i * 1.2566), 3.4, 0, 7); x.fill(); }
      x.fillStyle = '#e8c98f'; x.beginPath(); x.arc(cx, cy, 2, 0, 7); x.fill();
      x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 1.2; x.beginPath(); x.arc(cx + 16, cy + 16, 7, 0, 7); x.stroke();
    }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(2, 2);
    return t;
  }
  const SKIN = '#cf9064';
  function arm() {
    const group = new T.Group(), skin = new T.MeshStandardMaterial({ color: SKIN, roughness: .58 });
    const batik = batikTexture(), sleeve = new T.MeshStandardMaterial({ map: batik, roughness: .82 });
    let kebaya = null;
    const wrist = [34, -60, 62], elbow = [190, -300, 300]; // a right hand: the arm comes in from the lower right
    // the palm, flat under the middle of the plate, and the heel of the hand down to the wrist; the fingers are thumb()'s
    const palm = new T.Mesh(new T.SphereGeometry(20, 20, 12), skin); palm.scale.set(1.05, .36, 1.2); palm.position.set(4, -12, 8);
    const heel = new T.Mesh(new T.SphereGeometry(15, 16, 10), skin); heel.scale.set(1, .7, 1); heel.position.set(14, -18, 24);
    group.add(palm, heel, limb([10, -16, 20], wrist, 14, 17, skin), limb(wrist, elbow, 26, 30, sleeve));
    const cuffMaterial = new T.MeshStandardMaterial({ color: '#3a1d0c', roughness: .7 });
    const cuff = new T.Mesh(new T.TorusGeometry(25, 3.4, 8, 20), cuffMaterial);
    cuff.position.set(...wrist); cuff.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(...elbow).sub(new T.Vector3(...wrist)).normalize());
    group.add(cuff);
    // the player's look: a black suit, or a blush kebaya with a gold bangle
    group.userData.setLook = look => {
      const lace = look === 'cewek' || look === 'hijab';
      if (lace && !kebaya) kebaya = kebayaTexture();
      sleeve.map = lace ? kebaya : batik; sleeve.roughness = lace ? .6 : .82; sleeve.needsUpdate = true;
      cuffMaterial.color.set(lace ? '#f2be45' : '#3a1d0c'); cuffMaterial.metalness = lace ? .9 : 0; cuffMaterial.roughness = lace ? .25 : .7;
      cuff.scale.setScalar(lace ? 1.06 : 1);
    };
    return group;
  }
  // The fingers and the thumb of the right hand that holds the plate, palm up, as a waiter holds one: four fingers spread under
  // it, pointing away to its far side, their tips curling up under the far rim, nails down; the thumb on the right, over the
  // rim, lying on the plate. They tilt with the plate.
  function thumb() {
    const group = new T.Group(), skin = new T.MeshStandardMaterial({ color: SKIN, roughness: .55 });
    const nail = new T.MeshStandardMaterial({ color: '#f1c4b0', roughness: .3 });
    const v = p => new T.Vector3(...p);
    function digit(points, r0, r1, nailSide = 1) { // joints as balls, bones between them, thinner to the tip, and its nail (up 1, down -1)
      const n = points.length - 1;
      points.forEach((p, i) => {
        const r = r0 + (r1 - r0) * i / n;
        const joint = new T.Mesh(new T.SphereGeometry(r * 1.04, 12, 8), skin); joint.position.copy(v(p)); joint.castShadow = true; group.add(joint);
        if (i) group.add(limb(points[i - 1], p, r0 + (r1 - r0) * (i - 1) / n, r, skin));
      });
      const tip = v(points[n]), dir = tip.clone().sub(v(points[n - 1])).normalize();
      const cap = new T.Mesh(new T.SphereGeometry(r1 * .82, 10, 6), nail);
      cap.scale.set(1, .45, 1.25); cap.position.copy(tip).addScaledVector(dir, -r1 * .3).add(new T.Vector3(0, r1 * .55 * nailSide, 0));
      cap.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(dir.x, 0, dir.z).normalize()); group.add(cap);
    }
    // the fingers: from the knuckles at the far edge of the palm, away and a little apart (index by the thumb, little finger
    // on the left), the last joint bent up to the plate
    for (const [x, spread, long] of [[14.5, .27, .88], [5, .07, 1], [-5.2, -.13, .95], [-15.5, -.34, .78]]) {
      const ax = Math.sin(spread), az = Math.cos(spread);
      const at = d => [x + ax * d, 0, -10 - az * d];
      const a = at(0), b = at(13 * long), c = at(25 * long), d = at(33 * long);
      digit([[a[0], -12.5, a[2]], [b[0], -10, b[2]], [c[0], -5.6, c[2]], [d[0], -1.8, d[2]]], 3.9, 3, -1);
    }
    // the thumb: from the right side of the palm, out under the plate and up over the rim on the right, its tip lying on it
    digit([[17, -11, 6], [30, -9, 3], [43, -5, 0], [54, 2, -3], [55, 9.6, -4], [49, 7.6, -4], [44, 6.2, -4]], 5, 3.8);
    return group;
  }
  const TRAY_TOP = 1.8; // the dish on a tray stands this high above its bottom
  function trayGeometry(radius) {
    const g = lathe([[0, 0], [radius - 6, 0], [radius - 2, .8], [radius, 3.6], [radius + 1.2, 5], [radius + .2, 5.4], [radius - 2.4, 2.6], [radius - 6, 1.8], [0, 1.8]], 40);
    g.scale(1, 1, .6);
    return g;
  }
  function trays() {
    const silver = new T.MeshStandardMaterial({ color: '#dfe3ea', roughness: .26, metalness: .9 });
    const aimed = new T.MeshStandardMaterial({ color: '#ffd84a', roughness: .3, metalness: .6, emissive: '#ffb000', emissiveIntensity: .35 });
    const goldTray = new T.Group(), goldMaterial = new T.MeshStandardMaterial({ color: '#ffc93c', roughness: .2, metalness: 1, emissive: '#7a4a00', emissiveIntensity: .35 });
    goldTray.add(new T.Mesh(trayGeometry(58), goldMaterial));
    for (const side of [-1, 1]) {
      const handle = new T.Mesh(new T.TorusGeometry(7, 1.8, 6, 14), goldMaterial); handle.position.set(side * 62, 4, 0); handle.rotation.x = Math.PI / 2;
      goldTray.add(handle);
    }
    return { geometry: trayGeometry(52), silver, aimed, goldTray, goldMaterial };
  }

  return { makeDishes, plate, arm, thumb, trays, TRAY_TOP, noise, hash, displace, part, merge, planarUv, lathe, atlas, speckle, gradient, batikTexture };
})();
