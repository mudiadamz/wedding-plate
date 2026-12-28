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
    const uv = geo.attributes.uv, [u0, v0, u1, v1] = region;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + Math.min(1, Math.max(0, uv.getX(i))) * (u1 - u0), v0 + Math.min(1, Math.max(0, uv.getY(i))) * (v1 - v0));
    const base = color(tint), random = Rules.makeRandom(seed), colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 9) { // one shade a triangle
      const k = 1 - vary * random();
      for (let j = 0; j < 9; j += 3) { colors[i + j] = base.r * k; colors[i + j + 1] = base.g * k; colors[i + j + 2] = base.b * k; }
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.scale(...size);
    geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...turn)));
    geo.translate(...at);
    return geo;
  }
  const merge = parts => { const geo = THREE.mergeGeometries(parts); geo.computeBoundingSphere(); return geo; };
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

  function makeDishes() {
    const out = {};
    for (const [kind, make] of Object.entries(KINDS)) { const made = make(); out[kind] = { geometry: made.geometry, material: material(made.atlas) }; }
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
