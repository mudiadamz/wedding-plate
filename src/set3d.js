'use strict';
// The wedding around the plate, in 3D: the buffet behind it (sharp), and blurred behind that the tent, the guests, the bridal
// couple on their pelaminan, the organ tunggal, the janur kuning, and above the roof the kampung, its power poles and the sky.
// Then the wedding videographer, on foot or as a drone, with his lamp and its beam. Units as in food3d.js (one is about 3 mm):
// the floor is at y = -333, the plate at y = 0 and z = 0, the camera at z = 900.
const Set3D = (() => {
  const T = THREE;
  const FLOOR = -333, EAVE = 560, TENT_FRONT = -300, TENT_BACK = -2200;
  const BG_DRIFT = .03, FAR_DRIFT = .012, TABLE_REPEAT = 900;
  const PEOPLE_A_PIECE = 3; // guests made in one piece of the building

  // ----- many still things as one mesh: each piece is coloured by its vertices -----
  function pieces() {
    const list = [];
    const add = (geo, tint, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]) => {
      geo = geo.index ? geo.toNonIndexed() : geo.clone();
      geo.deleteAttribute('uv');
      if (!geo.attributes.normal) geo.computeVertexNormals();
      const c = new T.Color(tint), colors = new Float32Array(geo.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) { colors[i] = c.r; colors[i + 1] = c.g; colors[i + 2] = c.b; }
      geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      geo.scale(...size);
      geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...turn)));
      geo.translate(...at);
      list.push(geo);
      return geo;
    };
    const mesh = (material) => {
      const geo = THREE.mergeGeometries(list); geo.computeBoundingSphere();
      return new T.Mesh(geo, material);
    };
    return { add, mesh, list };
  }
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  const cyl = (top, bottom, h, n = 10, open = false) => new T.CylinderGeometry(top, bottom, h, n, 1, open);
  const ball = (r, w = 10, h = 8) => new T.SphereGeometry(r, w, h);
  const pick = (random, list) => list[Math.floor(random() * list.length)];

  // ----- people, about 1.7 m: feet on the floor at (x, z), turned by `facing` -----
  const SKIN = ['#c68a5e', '#b07850', '#d9a27a', '#9c6644', '#e0b08a'];
  // the guests dress for an evening wedding: suits in black, navy and grey; gowns in satin colours; hijabs to match
  const BATIK = ['#16141a', '#1f2433', '#2c2c34', '#3a3f4d', '#f2ede8', '#24324a', '#4a3a44', '#1a2a2a'];
  const KEBAYA = ['#ecc3cc', '#d9c3cf', '#b9cbbf', '#e8d3b0', '#16141a', '#2a3550', '#7a2a44', '#f6f0ee', '#1f4a3f'];
  const HIJAB = ['#f4dde2', '#e3d6dd', '#d3ddd5', '#efe3cf', '#2a2630', '#8a9ab8', '#ffffff', '#b07a8a'];
  const KAIN = ['#e7c9cf', '#1a171e', '#d9cdbf', '#2a3550', '#7a2a44', '#c9b8c4'];
  const PANTS = ['#121117', '#1e2230', '#2a2a32', '#1a1a20'];
  function person(p, random, x, z, o = {}) {
    const s = o.height || (.92 + random() * .12), woman = o.woman ?? random() < .55, facing = o.facing ?? (random() - .5) * 1.2;
    const skin = o.skin || pick(random, SKIN), top = o.top || (woman ? pick(random, KEBAYA) : pick(random, BATIK));
    const parts = [];
    const add = (geo, tint, at, turn, size) => parts.push(p.add(geo, tint, at, turn, size));
    const hip = o.sitting ? 150 : 265;
    if (o.sitting) { // thighs forward, shins down
      for (const side of [-1, 1]) {
        add(cyl(19, 19, 150, 7), woman ? pick(random, KAIN) : pick(random, PANTS), [side * 24, 150, 60], [Math.PI / 2, 0, 0]);
        add(cyl(17, 15, 150, 7), woman ? pick(random, KAIN) : pick(random, PANTS), [side * 24, 75, 130]);
      }
    } else if (woman || o.skirt) {
      add(cyl(46, 60, 268, 10), o.kain || pick(random, KAIN), [0, 134, 0]);
    } else {
      const pants = pick(random, PANTS);
      for (const side of [-1, 1]) add(cyl(21, 18, 265, 7), pants, [side * 25, 132, 0]);
    }
    add(cyl(woman ? 56 : 64, woman ? 48 : 54, 200, 10), top, [0, hip + 100, 0], [0, 0, 0], [1, 1, .66]);
    const arms = o.arms || (random() < .45 ? 'plate' : 'down');
    for (const side of arms === 'none' ? [] : [-1, 1]) { // none: the arms are made by whoever asks
      if (arms === 'plate' && side < 0 || arms === 'wave' && side > 0) { // forearm forward with a plate, or raised
        add(cyl(15, 13, 110, 6), top, [side * 64, hip + 150, 10], [.2, 0, side * .15]);
        const up = arms === 'wave';
        add(cyl(13, 11, 110, 6), skin, [side * 66, hip + (up ? 230 : 95), up ? 10 : 55], up ? [0, 0, side * -.3] : [Math.PI / 2.4, 0, 0]);
        if (!up) add(cyl(48, 40, 8, 14), '#fafafa', [side * 60, hip + 105, 105]);
      } else {
        add(cyl(15, 12, 225, 6), top, [side * 68, hip + 95, 0], [0, 0, side * .08]);
        add(ball(13, 6, 5), skin, [side * 77, hip - 20, 0]);
      }
    }
    const neck = hip + 200;
    add(cyl(15, 17, 26, 7), skin, [0, neck + 10, 0]);
    add(ball(36, 12, 10), skin, [0, neck + 58, 0], [0, 0, 0], [.95, 1.12, 1]);
    const hair = o.hair || (woman ? (random() < .6 ? 'hijab' : 'bun') : (random() < .35 ? 'peci' : 'short'));
    if (hair === 'hijab') {
      const color = pick(random, HIJAB);
      add(ball(42, 12, 10, 0), color, [0, neck + 62, -7], [0, 0, 0], [1, 1.12, 1]);
      add(cyl(30, 72, 90, 12), color, [0, neck + 4, -2], [0, 0, 0], [1, 1, .8]);
    } else {
      const color = random() < .15 ? '#4a3a30' : '#15110f';
      add(new T.SphereGeometry(39, 12, 8, 0, Math.PI * 2, 0, Math.PI * .55), color, [0, neck + 62, -4]);
      if (hair === 'bun') add(ball(20, 8, 6), color, [0, neck + 70, -38]);
      if (hair === 'peci') add(cyl(33, 34, 30, 12), '#121212', [0, neck + 98, -2], [-.1, 0, 0]);
    }
    if (o.crown) o.crown(add, neck);
    const turn = new T.Matrix4().makeRotationY(facing);
    for (const geo of parts) { geo.scale(s, s, s); geo.applyMatrix4(turn); geo.translate(x, FLOOR + (o.raised || 0), z); }
  }

  // ----- textures -----
  function canvasTexture(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); }
    return t;
  }
  // The wall behind the couple: a modern flower wall, blush and ivory roses round a great ring of champagne gold, thin gold lines.
  function flowerWall() {
    return canvasTexture(512, 320, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f6e9ea'); g.addColorStop(1, '#e9cfd4');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      const r = Rules.makeRandom(5);
      for (let i = 0; i < 900; i++) { // roses all over, lighter at the top
        const x = r() * w, y = r() * h, size = 6 + r() * 7;
        c.fillStyle = ['#ffffff', '#f7dde2', '#efc3cc', '#fbeff0', '#e6b3be'][Math.floor(r() * 5)];
        c.beginPath(); c.arc(x, y, size, 0, 7); c.fill();
        c.strokeStyle = 'rgba(160, 90, 105, .25)'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, size * .55, 0, 5); c.stroke();
      }
      c.strokeStyle = '#d9b77a'; c.lineWidth = 9; c.beginPath(); c.arc(w / 2, h * .52, 118, 0, 7); c.stroke(); // the ring
      c.strokeStyle = '#f3dfb4'; c.lineWidth = 2; c.beginPath(); c.arc(w / 2, h * .52, 110, 0, 7); c.stroke();
      c.strokeStyle = 'rgba(217, 183, 122, .7)'; c.lineWidth = 2; // thin gold lines, as in a modern decor
      for (const x of [60, 110, w - 110, w - 60]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
      c.fillStyle = 'rgba(255, 255, 255, .55)'; c.beginPath(); c.arc(w / 2, h * .52, 104, 0, 7); c.fill();
    });
  }

  // ----- the sharp buffet table behind the plate: chafing dishes, plates, the kerupuk tin -----
  function* buffet() {
    const group = new T.Group();
    const steel = new T.MeshStandardMaterial({ color: '#d8dce3', metalness: 1, roughness: .2 });
    const cloth = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
    const food = new T.MeshStandardMaterial({ vertexColors: true, roughness: .55 });
    const glass = new T.MeshStandardMaterial({ color: '#cfe8ff', metalness: 0, roughness: .05, transparent: true, opacity: .35 });
    const steelParts = pieces(), clothParts = pieces(), foodParts = pieces(), glassParts = pieces();
    const top = FLOOR + 250, front = -115, back = -265, mid = (front + back) / 2;
    for (let n = -2; n <= 2; n++) {
      const x0 = n * TABLE_REPEAT;
      clothParts.add(box(TABLE_REPEAT, 8, back - front), '#fbf8f6', [x0, top - 4, mid]);
      // the skirt: fine pleats of ivory satin, blush swags with champagne gold rosettes over its top
      for (let i = 0; i < 60; i++) clothParts.add(new T.CylinderGeometry(8, 8, 250, 8, 1, true, -Math.PI / 2, Math.PI), i % 2 ? '#faf6f4' : '#efe6e6', [x0 - TABLE_REPEAT / 2 + 7.5 + i * 15, top - 128, front + 2]);
      clothParts.add(box(TABLE_REPEAT, 22, 4), '#d9b77a', [x0, top - 14, front + 9]);
      for (let i = 0; i < 3; i++) {
        const swag = new T.TorusGeometry(150, 16, 8, 24, Math.PI);
        clothParts.add(swag, '#ecc3cc', [x0 - 300 + i * 300, top - 6, front + 22], [0, 0, Math.PI], [1, .55, .5]);
        clothParts.add(ball(15, 10, 8), '#e3c58c', [x0 - 450 + i * 300, top - 12, front + 26]);
      }
      // two chafing dishes, one open
      for (const [dx, open, dish] of [[-250, true, ['#f4f0e4', '#e9e2cf']], [130, false, null], [380, true, ['#5e2810', '#7a3a1b']]]) {
        const x = x0 + dx;
        steelParts.add(cyl(70, 70, 34, 24), '#ffffff', [x, top + 40, mid], [0, 0, 0], [1.5, 1, .62]);
        for (const side of [-1, 1]) steelParts.add(cyl(3, 3, 40, 6), '#ffffff', [x + side * 95, top + 20, mid]);
        if (open) {
          foodParts.add(cyl(66, 66, 4, 24), dish[0], [x, top + 56, mid], [0, 0, 0], [1.5, 1, .62]);
          const r = Rules.makeRandom(x | 0);
          for (let i = 0; i < 14; i++) foodParts.add(ball(9 + r() * 6, 6, 5), dish[r() < .5 ? 0 : 1], [x + (r() - .5) * 160, top + 58, mid + (r() - .5) * 60], [0, 0, 0], [1, .5, 1]);
        } else {
          steelParts.add(new T.SphereGeometry(70, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#ffffff', [x, top + 57, mid], [0, 0, 0], [1.5, .55, .62]);
          steelParts.add(cyl(6, 9, 10, 10), '#ffffff', [x, top + 98, mid]);
        }
      }
      // a stack of plates and the tin of kerupuk with its glass front
      for (let i = 0; i < 8; i++) clothParts.add(cyl(52, 44, 5, 20), '#ffffff', [x0 - 40, top + 4 + i * 6, mid + 10]);
      // the kerupuk tin: blue sides, a red lid, crackers seen through its glass front
      const tx = x0 + 400 - TABLE_REPEAT, tz = mid - 5, tw = 90, th = 120;
      clothParts.add(box(tw, th, 4), '#2f63b8', [tx, top + th / 2, tz - tw / 2]);
      for (const side of [-1, 1]) clothParts.add(box(4, th, tw), '#2f63b8', [tx + side * tw / 2, top + th / 2, tz]);
      clothParts.add(box(tw + 6, 10, tw + 6), '#c8262c', [tx, top + th + 5, tz]);
      clothParts.add(box(tw, 8, tw), '#2f63b8', [tx, top + 4, tz]);
      for (const [w, h, y] of [[tw, 12, top + th - 6], [tw, 12, top + 14]]) clothParts.add(box(w, h, 4), '#2f63b8', [tx, y, tz + tw / 2]);
      glassParts.add(box(tw - 4, th - 28, 1), '#ffffff', [tx, top + th / 2, tz + tw / 2]);
      const kr = Rules.makeRandom(n + 3);
      for (let i = 0; i < 7; i++) foodParts.add(cyl(30, 30, 7, 14), i % 3 ? '#f4e6c4' : '#f0b49a', [tx + (kr() - .5) * 30, top + 22 + i * 13, tz + (kr() - .5) * 20], [Math.PI / 2 - .4 + kr() * .8, 0, kr() * 3]);
      // flowers in a vase
      clothParts.add(cyl(14, 10, 46, 10), '#ffffff', [x0 + 450 - 900 / 2 + 20, top + 23, mid - 20]);
      const r = Rules.makeRandom(n + 9);
      for (let i = 0; i < 9; i++) clothParts.add(ball(12, 8, 6), ['#f7d7de', '#ffffff', '#e9b4c0'][i % 3], [x0 + 20 + (r() - .5) * 50, top + 60 + r() * 30, mid - 20 + (r() - .5) * 30]);
      yield;
    }
    for (const [parts, material] of [[clothParts, cloth], [steelParts, steel], [foodParts, food], [glassParts, glass]]) {
      const mesh = parts.mesh(material); mesh.receiveShadow = true; group.add(mesh);
      yield;
    }
    return group;
  }

  // ----- the blurred background: tent, guests, pelaminan, organ, janur -----
  function* tent(bg, glowTexture) {
    const root = new T.Group();
    const matte = new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 });
    const glossy = new T.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .2 });
    const p = pieces(), shiny = pieces(), glow = pieces(), random = Rules.makeRandom(77);

    // floor: tiles, and the red carpet of the aisle up to the pelaminan
    p.add(box(7000, 4, 4000), '#e9e4e6', [0, FLOOR - 2, -1900]); // white marble
    p.add(box(300, 2, 2000), '#f3e3e6', [0, FLOOR + 1, -1200]); // a blush runner up the aisle
    // the ceiling: folds of cream satin, the front valance with gold and maroon swags
    for (let i = 0; i < 46; i++) {
      const x = -3450 + i * 150;
      p.add(new T.CylinderGeometry(75, 75, TENT_BACK - TENT_FRONT, 10, 1, true, -Math.PI / 2, Math.PI), i % 2 ? '#fbf8f8' : '#f1e6ea', [x, EAVE + 40, (TENT_FRONT + TENT_BACK) / 2], [Math.PI / 2, 0, 0]);
    }
    for (let i = 0; i < 64; i++) {
      const x = -3200 + i * 100;
      p.add(new T.CircleGeometry(50, 12, Math.PI, Math.PI), '#faf5f5', [x, EAVE - 30, TENT_FRONT]);
      p.add(new T.TorusGeometry(50, 7, 5, 12, Math.PI), i % 2 ? '#d9b77a' : '#ecc3cc', [x, EAVE - 30, TENT_FRONT + 4], [0, 0, Math.PI]);
    }
    p.add(box(6400, 40, 6), '#faf5f5', [0, EAVE - 10, TENT_FRONT]);
    p.add(box(6400, 14, 10), '#d9b77a', [0, EAVE + 6, TENT_FRONT + 2]);
    // poles wrapped in cloth, ribbons at their tops
    for (const z of [TENT_FRONT, (TENT_FRONT + TENT_BACK) / 2, TENT_BACK]) for (const x of [-2400, -1200, 1200, 2400]) {
      p.add(cyl(16, 16, EAVE - FLOOR, 8), '#faf5f5', [x, (EAVE + FLOOR) / 2, z]);
      p.add(ball(34, 10, 8), '#e3c58c', [x, EAVE - 40, z]);
    }
    yield;
    // the roof from outside: rows of small peaks, white and light blue (tenda biru), glowing from the lamps inside
    for (let i = -9; i <= 9; i++) for (let j = 0; j < 4; j++) {
      const peak = new T.ConeGeometry(300, 200, 4, 1, true);
      glow.add(peak, (i + j) % 2 ? '#fff4e0' : '#cfe2f6', [i * 420, EAVE + 100, TENT_FRONT - 240 - j * 475], [0, Math.PI / 4, 0]);
    }
    // the back wall: curtains either side of the pelaminan
    for (const side of [-1, 1]) for (let i = 0; i < 18; i++) {
      p.add(cyl(46, 52, EAVE - FLOOR, 8, true), i % 3 ? '#f7eff0' : '#e6c0c8', [side * (820 + i * 90), (EAVE + FLOOR) / 2, TENT_BACK + 10]);
    }

    yield;
    // the pelaminan: a stage, the carved gold wall, thrones, flowers, the couple and their parents
    const stageTop = FLOOR + 150;
    p.add(box(1500, 150, 420), '#f7f3f4', [0, FLOOR + 75, TENT_BACK + 230]); // a white stage
    p.add(box(1500, 20, 6), '#d9b77a', [0, stageTop - 10, TENT_BACK + 442]);
    for (const side of [-1, 1]) {
      shiny.add(box(150, 230, 90), '#f2e4e6', [side * 150, stageTop + 115, TENT_BACK + 90]); // velvet chairs, blush
      shiny.add(box(170, 60, 110), '#d9b77a', [side * 150, stageTop + 60, TENT_BACK + 120]);
      for (let i = 0; i < 26; i++) { // flower towers
        const a = random() * 6.28, h = random() * 330;
        p.add(ball(26 - h * .03, 8, 6), ['#ffffff', '#f7dde2', '#ecc3cc', '#fbf1e6'][i % 4], [side * (560 + Math.cos(a) * 40), stageTop + 40 + h, TENT_BACK + 260 + Math.sin(a) * 40]);
      }
      p.add(cyl(10, 30, 60, 8), '#d9b77a', [side * 560, stageTop + 30, TENT_BACK + 260]);
    }
    const veil = (add, neck) => { // the bride's sheer veil and a thin gold tiara
      add(new T.CylinderGeometry(30, 70, 200, 14, 1, true, -1.4, 2.8), '#fbf7f7', [0, neck - 10, -14], [0, Math.PI, 0]);
      add(new T.TorusGeometry(30, 3, 5, 16, Math.PI), '#e3c58c', [0, neck + 104, 4]);
    };
    // the couple stand wide enough apart to be seen either side of the pile
    person(p, random, -260, TENT_BACK + 250, { woman: true, top: '#ffffff', kain: '#fbf8f8', hair: 'bun', crown: veil, facing: .15, arms: 'down', height: .97, raised: 150 });
    person(p, random, 260, TENT_BACK + 250, { woman: false, top: '#16141a', skirt: true, kain: '#121117', hair: 'short', facing: -.15, arms: 'down', height: 1.02, raised: 150 });
    for (const side of [-1, 1]) for (const k of [0, 1]) {
      person(p, random, side * (460 + k * 110), TENT_BACK + 240, { woman: !k, facing: 0, arms: 'down', top: k ? '#1f2433' : '#d9c3cf', hair: k ? 'short' : 'hijab', raised: 150 });
    }
    yield;
    // guests: a queue up the aisle to shake hands with the couple, and groups with plates either side
    for (let i = 0; i < 7; i++) person(p, random, 80 + (i % 2) * 40, TENT_BACK + 520 + i * 120, { facing: Math.PI + (random() - .5) * .4, arms: 'down' });
    yield;
    const spots = [];
    for (let i = 0; i < 42; i++) {
      const z = -520 - random() * 1450, wide = 180 * (900 - z) / 900 + 260;
      let x = (random() * 2 - 1) * wide;
      if (Math.abs(x) < 190) x = Math.sign(x || 1) * (190 + random() * 120); // the aisle stays free
      spots.push([x, z]);
    }
    for (let i = 0; i < spots.length; i++) {
      person(p, random, ...spots[i], {});
      if (i % PEOPLE_A_PIECE === PEOPLE_A_PIECE - 1) yield;
    }
    // round tables with white cloths, seated guests
    for (const [x, z] of [[-560, -950], [600, -1100], [-820, -1600], [880, -1700], [-380, -1450]]) {
      p.add(cyl(110, 120, 240, 16), '#fbf8f8', [x, FLOOR + 120, z]);
      for (let k = 0; k < 4; k++) {
        const a = k / 4 * 6.28 + .4, cx = x + Math.cos(a) * 170, cz = z + Math.sin(a) * 170;
        p.add(box(70, 150, 70), '#f4eef0', [cx, FLOOR + 75, cz]);
        p.add(box(72, 30, 20), '#e3c58c', [cx, FLOOR + 160, cz]);
        if (random() < .7) person(p, random, cx, cz, { sitting: true, facing: -a - Math.PI / 2, arms: 'down' });
      }
      yield;
    }
    // the organ tunggal: a stage at the left, speakers, keyboard and the singer
    const ox = -620, oz = -1750, oTop = FLOOR + 220;
    p.add(box(520, 220, 360), '#2a1f2a', [ox, FLOOR + 110, oz]);
    for (const side of [-1, 1]) for (let k = 0; k < 2; k++) {
      p.add(box(110, 160, 100), '#141418', [ox + side * 210, oTop + 80 + k * 160, oz + 60]);
      p.add(cyl(36, 36, 6, 14), '#3a3a44', [ox + side * 210, oTop + 80 + k * 160, oz + 112], [Math.PI / 2, 0, 0]);
    }
    p.add(box(170, 14, 60), '#101014', [ox + 40, oTop + 120, oz + 10]);
    p.add(box(10, 110, 10), '#101014', [ox + 40, oTop + 55, oz + 10]);
    person(p, random, ox + 40, oz - 40, { woman: false, facing: 0, arms: 'down', top: '#202028', hair: 'short', raised: 220 });
    person(p, random, ox - 70, oz + 90, { woman: true, facing: .3, arms: 'wave', top: '#e0104a', kain: '#e0104a', hair: 'bun', raised: 220 });
    // at the entrance: tall bent stands of champagne gold, with roses hanging from their bends
    for (const side of [-1, 1]) {
      const curve = new T.CatmullRomCurve3([[250, FLOOR], [250, 300], [245, 700], [215, 1000], [140, 1130], [70, 1090]].map(([x, y]) => new T.Vector3(side * x, y, -285)));
      p.add(new T.TubeGeometry(curve, 30, 7, 6), '#d9b77a');
      for (let i = 0; i < 22; i++) { // roses along the bend and hanging from it
        const t = .45 + i / 22 * .55, at = curve.getPoint(t);
        p.add(ball(20 - i * .3, 8, 6), ['#ffffff', '#f7dde2', '#ecc3cc'][i % 3], [at.x + (i % 2 ? 10 : -10), at.y - 10 - (i % 4) * 14, at.z]);
      }
    }

    yield;
    const still = p.mesh(matte);
    yield;
    const gilded = shiny.mesh(glossy);
    const roof = glow.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, emissive: '#ffe6e0', emissiveIntensity: .3 }));
    root.add(roof);
    const wall = new T.Mesh(new T.PlaneGeometry(1500, 900), new T.MeshStandardMaterial({ map: flowerWall(), roughness: .6, metalness: .05, emissive: '#3a2a2e', emissiveIntensity: .3 }));
    wall.position.set(0, stageTop + 380, TENT_BACK + 4);
    root.add(still, gilded, wall);
    yield;

    // string lights along the valance and across the ceiling, chandeliers, the coloured lamps of the organ
    const bulbs = [];
    for (let i = 0; i < 160; i++) { const x = -3200 + i * 40; bulbs.push(x, EAVE - 60 - Math.abs(Math.sin(i / 8 * Math.PI)) * 40, TENT_FRONT + 30); }
    for (let row = 0; row < 7; row++) for (let i = 0; i < 70; i++) {
      const x = -2100 + i * 60, z = -500 - row * 250;
      bulbs.push(x, EAVE + 20 - Math.abs(Math.sin(i / 10 * Math.PI)) * 70, z);
    }
    const lights = new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(bulbs, 3)),
      new T.PointsMaterial({ size: 44, map: glowTexture('255,236,215'), blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, color: '#fff0e6' }));
    root.add(lights);
    const colored = [];
    for (const [x, y, z, rgb, size] of [[0, EAVE - 120, -900, '255,236,200', 260], [-700, EAVE - 120, -1500, '255,236,200', 220], [700, EAVE - 120, -1500, '255,236,200', 220],
      [ox - 200, oTop + 420, oz, '255,60,160', 200], [ox, oTop + 440, oz, '80,140,255', 200], [ox + 200, oTop + 420, oz, '255,180,40', 200],
      [0, stageTop + 820, TENT_BACK + 40, '255,226,232', 420]]) {
      const sprite = new T.Sprite(new T.SpriteMaterial({ map: glowTexture(rgb), blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
      sprite.position.set(x, y, z); sprite.scale.set(size, size, 1); root.add(sprite); colored.push(sprite);
    }
    bg.add(root);
    return { root, lights, colored };
  }

  // ----- above the roof: the kampung, the mosque, the power poles and their cables, the evening sky -----
  function* kampung(bg, glowTexture) {
    const root = new T.Group(), p = pieces(), random = Rules.makeRandom(5);
    for (let i = 0; i < 46; i++) {
      const z = -3000 - random() * 3500, x = (random() * 2 - 1) * (300 + (900 - z) * .3), w = 260 + random() * 260, h = 300 + random() * 420, d = 260 + random() * 200;
      p.add(box(w, h, d), pick(random, ['#e8dcc8', '#d8c7a8', '#f0e6d2', '#c9b79a', '#e2cfa0']), [x, FLOOR + h / 2, z]);
      const roof = new T.CylinderGeometry(0, w * .72, 150, 4, 1); // a hipped roof of clay tiles
      p.add(roof, pick(random, ['#b4532a', '#9e4524', '#c0622f', '#7a3a22']), [x, FLOOR + h + 75, z], [0, Math.PI / 4, 0], [1, 1, d / w]);
    }
    yield;
    // the mosque: drum, dome, crescent, minaret
    const mx = 520, mz = -5200;
    p.add(box(900, 500, 700), '#efe9dc', [mx, FLOOR + 250, mz]);
    p.add(cyl(300, 320, 120, 16), '#e6ddc9', [mx, FLOOR + 560, mz]);
    p.add(new T.SphereGeometry(320, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#2f8a5a', [mx, FLOOR + 620, mz], [0, 0, 0], [1, 1.2, 1]);
    p.add(new T.TorusGeometry(40, 9, 6, 16, Math.PI * 1.4), '#f2c14e', [mx, FLOOR + 1060, mz], [0, 0, -1.2]);
    p.add(cyl(60, 70, 1500, 10), '#efe9dc', [mx + 640, FLOOR + 750, mz + 100]);
    p.add(new T.ConeGeometry(80, 220, 10), '#2f8a5a', [mx + 640, FLOOR + 1610, mz + 100]);
    // coconut palms
    for (let i = 0; i < 12; i++) {
      const x = (random() * 2 - 1) * 2600, z = -2700 - random() * 2600, h = 900 + random() * 500;
      p.add(cyl(14, 22, h, 6), '#6b5236', [x, FLOOR + h / 2, z], [0, 0, (random() - .5) * .2]);
      for (let k = 0; k < 7; k++) p.add(new T.ConeGeometry(40, 380, 4), '#3f6b2a', [x + Math.cos(k) * 120, FLOOR + h - 40, z + Math.sin(k) * 120], [Math.sin(k) * 1.6, 0, Math.cos(k) * 1.6]);
    }
    yield;
    // power poles, and the tangle of cables between them
    const poles = [[-420, -2600], [640, -3300], [-1500, -3000], [1700, -2700]], top = FLOOR + 2700;
    for (const [x, z] of poles) {
      p.add(cyl(16, 24, 2700, 8), '#8d8d88', [x, FLOOR + 1350, z]);
      p.add(box(360, 18, 18), '#6d6d68', [x, top - 160, z]);
      p.add(cyl(40, 40, 110, 10), '#5a5f66', [x + 70, top - 300, z]); // a transformer
    }
    const cables = [];
    for (let a = 0; a < poles.length; a++) for (let b = a + 1; b < poles.length; b++) for (let k = 0; k < 4; k++) {
      const [x1, z1] = poles[a], [x2, z2] = poles[b];
      const mid = new T.Vector3((x1 + x2) / 2, top - 160 - 220 - k * 30 - random() * 80, (z1 + z2) / 2);
      cables.push(new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(x1 - 150 + k * 100, top - 165, z1), mid, new T.Vector3(x2 - 150 + k * 100, top - 165, z2)), 16, 3.2, 4));
    }
    for (const cable of cables) p.add(cable, '#1a1a1a');
    yield;
    const mesh = p.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 }));
    root.add(mesh);
    // lit windows
    const windows = [];
    for (let i = 0; i < 80; i++) windows.push((random() * 2 - 1) * 2200, FLOOR + 120 + random() * 400, -2900 - random() * 3000);
    root.add(new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(windows, 3)),
      new T.PointsMaterial({ size: 46, map: glowTexture('255,190,90'), blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })));
    bg.add(root);
    return { root };
  }

  function sky(bg, glowTexture) {
    const dome = new T.Mesh(new T.SphereGeometry(14000, 32, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { low: { value: new T.Color('#f6a35a') }, mid: { value: new T.Color('#7a3f78') }, high: { value: new T.Color('#141a3c') }, ground: { value: new T.Color('#2a1a22') } },
      vertexShader: 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 low, mid, high, ground; varying vec3 vDir;
        void main() { float y = vDir.y;
          vec3 c = y < 0. ? mix(low, ground, smoothstep(0., .08, -y)) : y < .1 ? mix(low, mid, smoothstep(0., .1, y)) : mix(mid, high, smoothstep(.1, .38, y));
          gl_FragColor = vec4(c, 1.); }`,
    }));
    dome.renderOrder = -1;
    bg.add(dome);
    const random = Rules.makeRandom(3), stars = [];
    for (let i = 0; i < 260; i++) { const a = random() * 6.28, h = .18 + random() * .8; stars.push(Math.cos(a) * 9000, h * 9000, -Math.abs(Math.sin(a)) * 9000 - 2000); }
    bg.add(new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(stars, 3)),
      new T.PointsMaterial({ size: 34, map: glowTexture('255,255,255'), blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, fog: false })));
    const moon = new T.Sprite(new T.SpriteMaterial({ map: glowTexture('255,246,220'), blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, fog: false }));
    moon.position.set(-2600, 4600, -9000); moon.scale.set(1500, 1500, 1); bg.add(moon);
    const disc = new T.Mesh(new T.CircleGeometry(180, 24), new T.MeshBasicMaterial({ color: '#fff6dc', fog: false, toneMapped: false }));
    disc.position.set(-2600, 4600, -8990); bg.add(disc);
  }

  // ----- the wedding videographer: on foot near the floor, as a drone higher up -----
  function videographer() {
    const group = new T.Group(), p = pieces(), random = Rules.makeRandom(4);
    // made facing +z, then turned towards the plate
    person(p, random, 0, 0, { woman: false, facing: 0, arms: 'none', top: '#1d1d22', hair: 'short', height: 1 });
    const body = p.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: .7 }));
    // The camera on a gimbal at his chest, held in both hands, so that his face shows above it; the lamp on top.
    const hands = new T.Group(), Y = FLOOR + 392, Z = 92;
    const dark = new T.MeshStandardMaterial({ color: '#202026', roughness: .45, metalness: .3 });
    const sleeve = new T.MeshStandardMaterial({ color: '#1d1d22', roughness: .7 }), skin = new T.MeshStandardMaterial({ color: '#b07a52', roughness: .6 });
    const between = (a, b, radius, material) => { // a cylinder from a to b
      const from = new T.Vector3(...a), to = new T.Vector3(...b), mesh = new T.Mesh(cyl(radius, radius * .9, from.distanceTo(to), 7), material);
      mesh.position.copy(from).lerp(to, .5); mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), to.clone().sub(from).normalize());
      return mesh;
    };
    const cam = new T.Mesh(box(40, 44, 84), dark); cam.position.set(0, Y, Z);
    const lens = new T.Mesh(cyl(17, 20, 30, 16), new T.MeshStandardMaterial({ color: '#101014', roughness: .2, metalness: .5 })); lens.rotation.x = Math.PI / 2; lens.position.set(0, Y - 2, Z + 56);
    const glass = new T.Mesh(new T.CircleGeometry(14, 16), new T.MeshStandardMaterial({ color: '#335a88', roughness: .05, metalness: .8 })); glass.position.set(0, Y - 2, Z + 72);
    const grip = new T.Mesh(box(90, 10, 10), dark); grip.position.set(0, Y - 40, Z - 8);
    const stick = new T.Mesh(box(10, 30, 10), dark); stick.position.set(0, Y - 26, Z - 8);
    const panel = new T.Mesh(box(52, 30, 8), new T.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4d6', emissiveIntensity: 0, toneMapped: false })); panel.position.set(0, Y + 42, Z + 22);
    const rec = new T.Mesh(ball(4, 8, 6), new T.MeshBasicMaterial({ color: '#ff2020', toneMapped: false })); rec.position.set(16, Y + 18, Z + 30);
    hands.add(cam, lens, glass, grip, stick, panel, rec);
    for (const x of [-1, 1]) { // upper arm down from the shoulder, forearm forward to the grip
      const shoulder = [x * 64, FLOOR + 448, 0], elbow = [x * 70, FLOOR + 335, 22], hand = [x * 40, Y - 40, Z - 8];
      hands.add(between(shoulder, elbow, 14, sleeve), between(elbow, hand, 12, sleeve));
      const fist = new T.Mesh(ball(11, 8, 6), skin); fist.position.set(...hand); hands.add(fist);
    }
    for (const x of [-1, 1]) { const eye = new T.Mesh(ball(4.5, 8, 6), new T.MeshBasicMaterial({ color: '#1a1210' })); eye.position.set(x * 13, FLOOR + 532, 33); hands.add(eye); }
    const card = new T.Mesh(box(22, 30, 3), new T.MeshStandardMaterial({ color: '#f4f1ea', roughness: .6 })); card.position.set(10, FLOOR + 372, 46); hands.add(card); // his crew card
    group.add(body, hands);
    group.scale.setScalar(.88);
    for (const m of [body, cam, lens]) m.castShadow = true;
    return { group, panel, rec, lamp: new T.Vector3(0, Y + 42, Z + 28) };
  }
  function drone() {
    const group = new T.Group(), dark = new T.MeshStandardMaterial({ color: '#2a2c31', roughness: .35, metalness: .4 });
    group.add(new T.Mesh(box(46, 14, 56), dark));
    const rotors = [];
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const armMesh = new T.Mesh(box(6, 5, 52), dark); armMesh.position.set(x * 26, 2, z * 24); armMesh.rotation.y = x * z * .8; group.add(armMesh);
      const rotor = new T.Mesh(new T.CircleGeometry(26, 20), new T.MeshBasicMaterial({ color: '#dfe6ee', transparent: true, opacity: .28, depthWrite: false, side: T.DoubleSide }));
      rotor.rotation.x = -Math.PI / 2; rotor.position.set(x * 44, 9, z * 42); group.add(rotor); rotors.push(rotor);
    }
    const gimbal = new T.Mesh(ball(11, 12, 10), dark); gimbal.position.set(0, -13, 20); group.add(gimbal);
    const panel = new T.Mesh(box(40, 24, 6), new T.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4d6', emissiveIntensity: 0, toneMapped: false }));
    panel.position.set(0, -6, 30); group.add(panel);
    const rec = new T.Mesh(ball(3, 8, 6), new T.MeshBasicMaterial({ color: '#ff2020', toneMapped: false })); rec.position.set(16, 8, 28); group.add(rec);
    for (const child of group.children) child.castShadow = true;
    return { group, panel, rec, rotors, lamp: new T.Vector3(0, -6, 34) };
  }
  function beamCone(glowTexture) { // a soft cone of light, from its tip at (0, 0, 0) along -y
    const fade = canvasTexture(4, 128, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(.6, '#9a9a9a'); g.addColorStop(1, '#303030'); // bright at the lamp (the top of the uv)
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    });
    const geo = new T.ConeGeometry(1, 1, 32, 1, true); geo.translate(0, -.5, 0);
    const cone = new T.Mesh(geo, new T.MeshBasicMaterial({ color: '#fff3d0', alphaMap: fade, transparent: true, opacity: .0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
    cone.visible = false;
    return cone;
  }

  // In pieces, with a yield between them: world3d.js says when to go on. What it gives back at the end is the finished party.
  function* build({ fg, bg, glowTexture }) {
    const table = yield* buffet(); fg.add(table);
    yield;
    const party = yield* tent(bg, glowTexture);
    yield;
    const town = yield* kampung(bg, glowTexture);
    yield;
    sky(bg, glowTexture);
    yield;
    bg.fog = new T.Fog('#7a4a6a', 3600, 11000);
    const walker = videographer();
    yield;
    const flyer = drone(), cone = beamCone();
    walker.group.visible = flyer.group.visible = false;
    fg.add(walker.group, flyer.group, cone);
    let rig = null, visits = -1, lampAt = new T.Vector3(), lampOn = false;
    const toward = new T.Vector3(), up = new T.Vector3(0, -1, 0);

    function update({ spot }) {
      const travelled = mode === 'play' || mode === 'end' ? game.travelled : clock * 30;
      table.position.x = -(travelled % TABLE_REPEAT);
      party.root.position.x = -travelled * BG_DRIFT;
      town.root.position.x = -travelled * FAR_DRIFT;
      party.lights.material.opacity = .85 + Math.sin(clock * 3) * .1;
      party.colored.forEach((sprite, i) => { if (i >= 3 && i < 6) sprite.material.opacity = .55 + .45 * Math.sin(clock * (4 + i) + i); });

      // the videographer: who comes is chosen when he starts to come
      const phase = mode === 'play' && !game.over ? game.camera.phase : 'away', side = game.camera.side;
      if (game.camera.visits !== visits && phase !== 'away') { visits = game.camera.visits; rig = climb < 120 ? walker : flyer; }
      walker.group.visible = flyer.group.visible = false; lampOn = false;
      const beam = phase === 'beam', warning = phase === 'warning';
      if (rig && cameramanIn > .01 && mode === 'play') {
        rig.group.visible = true;
        const blink = beam || warning && Math.sin(clock * 26) > 0;
        rig.rec.visible = blink;
        rig.panel.material.emissiveIntensity = beam ? 4 : warning ? .6 : .2;
        if (rig === walker) {
          rig.group.position.set(side * (470 - cameramanIn * 255), FLOOR * .12, -480); // behind the passing dishes, the table hides his legs
          rig.group.rotation.y = side > 0 ? -1.0 : 1.0; // towards the plate, and a little towards us
        } else {
          rig.group.position.set(side * (300 - cameramanIn * 165), climb + 330 + Math.sin(clock * 3) * 6, 40);
          rig.group.rotation.set(Math.sin(clock * 2) * .04, side > 0 ? -.9 : .9, side * .12);
          for (const rotor of rig.rotors) rotor.rotation.z += .9;
        }
        rig.group.updateMatrixWorld(true);
        lampAt.copy(rig.lamp).applyMatrix4(rig.group.matrixWorld); lampOn = true;
      }
      // the beam: a spotlight on the pile, and a soft cone that shows it
      const target = new T.Vector3(0, game.height + 20, 0);
      spot.position.copy(lampAt); spot.target.position.copy(target);
      spot.intensity = beam && lampOn ? (game.press ? 7 : 10) : 0;
      cone.visible = beam && lampOn;
      if (cone.visible) {
        toward.subVectors(target, lampAt); const length = toward.length() * 1.15;
        cone.position.copy(lampAt); cone.scale.set(length * .38, length, length * .38);
        cone.quaternion.setFromUnitVectors(up, toward.normalize());
        cone.material.opacity = game.press ? .2 : .34;
      }
    }
    return { update, lamp: () => (lampOn ? lampAt : null) };
  }

  return { build, FLOOR };
})();
