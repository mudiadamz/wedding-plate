'use strict';
// The round in 3D, behind the canvas of words. The rules stay in rules.js, the words and hints in scene.js.
// The plane z = 0 is laid exactly over the 360 x 740 view of scene.js: a point (x, y, 0) is seen at view (180 + x, 585 + climb - y).
// So everything scene.js still draws (height lines, the arrow, points, hints) stands where the 3D things are.
// What is far away is drawn small and blurred, as a phone camera that keeps the plate sharp.
const World3D = (() => {
  const T = window.THREE;
  const D = 900, EYE = 355, NEAR = 40, FAR = 16000; // the camera: in front of the plate, above the climb
  const BLUR_DIVIDE = 3;                            // the background is drawn at a third of the size, then blurred
  const MAX_RATIO = 1.75;                           // pixels per CSS pixel at most; less on a slow phone
  const MAX_DISHES = 140;                           // of one kind on screen at once
  const YAW = { kerupuk: 3.14, nasi: 3.14, sate: .35, bakso: .45, rendang: 3.14, zuppa: 3.14 }; // how far a dish may turn about itself
  let ready = false, renderer = null, ratio = 1;
  let fg, bg, cam, quadScene, quadCam, quad, blur, copy, bgTarget, blurTarget;
  let key, rim, hemi, bgLights, spot, plate, arm, thumb, trays, trayPool = [], goldGlow, dishes = {}, set = null;
  const m = new T.Matrix4(), v = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(), one = new T.Vector3(1, 1, 1), sc = new T.Vector3();

  let initMs = 0, tried = false;
  function init() {
    if (tried) return ready;
    tried = true;
    const started = performance.now();
    if (!T || typeof Food3D === 'undefined' || /[?&]flat\b/.test(location.search)) return false;
    try {
      renderer = new T.WebGLRenderer({ canvas: document.getElementById('world'), antialias: true, powerPreference: 'high-performance', stencil: false });
    } catch (error) { console.info('No 3D:', error); return false; }
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.autoClear = false;
    fg = new T.Scene(); bg = new T.Scene();
    cam = new T.PerspectiveCamera(40, 1, NEAR, FAR);
    const pmrem = new T.PMREMGenerator(renderer);
    const environment = pmrem.fromScene(new T.RoomEnvironment(), .04).texture;
    fg.environment = environment; fg.environmentIntensity = .55;
    bg.environment = environment; bg.environmentIntensity = .3;
    pmrem.dispose();

    // light: warm lamps of the tent from the front left, a cool evening rim from behind, a dim fill from the sky
    hemi = new T.HemisphereLight('#ffe2c0', '#4a2a3a', 1.1);
    key = new T.DirectionalLight('#fff1dc', 2.6); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0004; key.shadow.normalBias = .6;
    Object.assign(key.shadow.camera, { left: -230, right: 230, top: 260, bottom: -260, near: 50, far: 2200 });
    rim = new T.DirectionalLight('#9fb4ff', 1.6);
    spot = new T.SpotLight('#fff6dc', 0, 0, .42, .55, 0);
    fg.add(hemi, key, key.target, rim, rim.target, spot, spot.target);
    bgLights = [new T.HemisphereLight('#ffd7b0', '#3a2230', 1.3), new T.DirectionalLight('#ffe9cc', 1.2)];
    bgLights[1].position.set(-400, 900, 600);
    bg.add(...bgLights);

    // the pictures of the food, the plate and the hand
    for (const [kind, made] of Object.entries(Food3D.makeDishes())) {
      const mesh = new T.InstancedMesh(made.geometry, made.material, MAX_DISHES);
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      dishes[kind] = { mesh, n: 0 };
      fg.add(mesh);
    }
    plate = Food3D.plate(); thumb = Food3D.thumb(); plate.group.add(thumb); arm = Food3D.arm();
    fg.add(plate.group, arm);
    trays = Food3D.trays();
    for (let i = 0; i < 8; i++) { const t = new T.Mesh(trays.geometry, trays.silver); t.castShadow = true; t.visible = false; trayPool.push(t); fg.add(t); }
    goldGlow = new T.Sprite(new T.SpriteMaterial({ map: glowTexture('255,224,90'), blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    goldGlow.scale.set(210, 120, 1);
    trays.goldTray.add(goldGlow); trays.goldTray.visible = false; fg.add(trays.goldTray);
    if (typeof Set3D !== 'undefined') set = Set3D.build({ fg, bg, renderer, glowTexture });

    // the passes: background small, blurred across and down, laid behind the sharp foreground
    quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quadScene = new T.Scene();
    quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quadScene.add(quad);
    blur = new T.ShaderMaterial({
      uniforms: { tex: { value: null }, step: { value: new T.Vector2() } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D tex; uniform vec2 step; varying vec2 vUv;
        void main() {
          vec4 c = texture2D(tex, vUv) * .2270270270;
          c += (texture2D(tex, vUv + step * 1.3846153846) + texture2D(tex, vUv - step * 1.3846153846)) * .3162162162;
          c += (texture2D(tex, vUv + step * 3.2307692308) + texture2D(tex, vUv - step * 3.2307692308)) * .0702702703;
          gl_FragColor = c;
        }`,
      depthTest: false, depthWrite: false,
    });
    copy = new T.MeshBasicMaterial({ depthTest: false, depthWrite: false }); // tone mapping and sRGB happen here
    const target = () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: true });
    bgTarget = target(); blurTarget = target(); blurTarget.depthBuffer = false;
    ready = true;
    resize();
    // Every material is compiled now, with all that can appear shown once, so that nothing stalls when it first comes in.
    const hidden = [];
    fg.traverse(o => { if (!o.visible) { o.visible = true; hidden.push(o); } });
    placeCamera(0, 0); renderer.compile(fg, cam); renderer.compile(bg, cam);
    for (const o of hidden) o.visible = false;
    initMs = Math.round(performance.now() - started);
    return true;
  }

  function glowTexture(rgb) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(.35, `rgba(${rgb},.45)`); g.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  function resize() {
    if (!ready) return;
    ratio = Math.min(MAX_RATIO, window.devicePixelRatio || 1) * quality;
    renderer.setPixelRatio(ratio);
    renderer.setSize(camera.width, camera.height, false);
    const w = Math.max(4, Math.round(camera.width * ratio / BLUR_DIVIDE)), h = Math.max(4, Math.round(camera.height * ratio / BLUR_DIVIDE));
    bgTarget.setSize(w, h); blurTarget.setSize(w, h);
  }

  // A slow phone gets fewer pixels: measured over two seconds of play, never back up within a round.
  let quality = 1, slowFrames = 0, countedFrames = 0, lastNow = 0;
  function measure(now) {
    const ms = now - lastNow; lastNow = now;
    if (mode !== 'play' || ms > 250) return;
    countedFrames++; if (ms > 24) slowFrames++;
    if (countedFrames < 120) return;
    if (slowFrames > 40 && quality > .55) { quality = Math.max(.55, quality - .15); resize(); if (quality < .7) renderer.shadowMap.enabled = false; }
    countedFrames = slowFrames = 0;
  }

  // ----- the camera: the plane z = 0 is the view of scene.js -----
  function placeCamera(shakeX, shakeY) {
    const s = camera.scale, eyeY = climb + EYE, k = NEAR / D;
    const left = -camera.x / s - 180, right = (camera.width - camera.x) / s - 180;
    const top = 585 + climb + camera.y / s, bottom = 585 + climb - (camera.height - camera.y) / s;
    cam.position.set(shakeX, eyeY + shakeY, D); cam.rotation.set(0, 0, 0);
    cam.projectionMatrix.makePerspective((left - shakeX) * k, (right - shakeX) * k, (top - eyeY - shakeY) * k, (bottom - eyeY - shakeY) * k, NEAR, FAR);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld(true);
  }
  // Where a point of the world is seen, in view units of scene.js.
  function toView(point) {
    v.copy(point).project(cam);
    const s = camera.scale;
    return { x: ((v.x + 1) / 2 * camera.width - camera.x) / s, y: ((1 - v.y) / 2 * camera.height - camera.y) / s };
  }

  // ----- the food -----
  function startDishes() { for (const kind in dishes) dishes[kind].n = 0; }
  function putDish(kind, x, y, z, turn, yaw = 0, size = 1, spinX = 0) {
    const d = dishes[kind];
    if (!d || d.n >= MAX_DISHES) return;
    e.set(spinX, yaw, turn, 'ZYX'); q.setFromEuler(e);
    m.compose(v.set(x, y, z), q, sc.set(size, size, size));
    d.mesh.setMatrixAt(d.n++, m);
  }
  function endDishes() { for (const kind in dishes) { const d = dishes[kind]; d.mesh.count = d.n; d.mesh.instanceMatrix.needsUpdate = true; } }
  const yawOf = item => (item.tilt || 0) / .12 * YAW[item.kind];

  const EXAMPLE = [['nasi', 0, 0], ['rendang', 5, .06], ['zuppa', -5, -.06], ['kerupuk', 3, .1]];
  function drawPile() {
    plate.group.rotation.z = -game.lean;
    plate.red.visible = tipping() && Math.sin(clock * 30) > 0;
    if (mode === 'start') {
      plate.group.rotation.z = Math.sin(clock * .8) * .03;
      let y = 0;
      EXAMPLE.forEach(([kind, x, tilt], i) => { putDish(kind, x, y, 0, -tilt + plate.group.rotation.z, i * 1.3 + clock * .1); y += TUNING.dishes[kind].height; });
      return;
    }
    if (mode === 'play' && game.endReason === 'toppled') return; // the dishes are flying now
    const settled = settledPile(game.pile);
    game.pile.forEach((item, i) => {
      if (item.bottom < climb - 260) return; // far below the screen
      const fresh = Math.max(0, 1 - (game.time - item.landedAt) / .15), x = settled[i] + (item.x - settled[i]) * fresh;
      const place = placeOnPile(item.bottom, x, game.lean);
      putDish(item.kind, place.x + pileShake() + dishJiggle(i), -place.y - fresh * 4, Math.sin(i * 2.3) * 3, -(item.tilt + place.angle), yawOf(item));
    });
  }

  function drawPassing() {
    const hoverY = game.height + HOVER, aimed = Rules.dishToTake(game);
    let t = 0;
    trays.goldTray.visible = false;
    if (mode === 'play') for (const dish of game.dishes) {
      const fade = Math.max(0, Math.min(1, (262 - Math.abs(dish.x)) / 24)), size = .6 + .4 * fade;
      if (!fade) continue;
      const bob = Math.sin(clock * 2.2 + dish.id) * 1.5;
      if (dish.golden) {
        const g = trays.goldTray; g.visible = true; g.position.set(dish.x, hoverY - Food3D.TRAY_TOP + bob, 0); g.scale.setScalar(size);
        trays.goldMaterial.emissiveIntensity = dish === aimed ? .9 : .35 + Math.abs(Math.sin(clock * 5)) * .25;
        goldGlow.material.opacity = dish.x > -TUNING.reach ? .7 + Math.sin(clock * 6) * .2 : .2;
      } else if (t < trayPool.length) {
        const tray = trayPool[t++]; tray.visible = true; tray.material = dish === aimed ? trays.aimed : trays.silver;
        tray.position.set(dish.x, hoverY - Food3D.TRAY_TOP + bob, 0); tray.scale.setScalar(size);
      }
      putDish(dish.kind, dish.x, hoverY + bob, 0, 0, dish.id * .7 % (YAW[dish.kind] * 2) - YAW[dish.kind], size);
    }
    for (; t < trayPool.length; t++) trayPool[t].visible = false;
    for (const falling of game.falling) {
      const k = 1 - Math.max(0, falling.landsAt - game.time) / TUNING.fallSeconds;
      putDish(falling.kind, falling.x, game.height + HOVER * (1 - k * k), 0, 0, 0);
    }
  }

  // The dishes that fly off: scene.js keeps them in view units; here they get depth, and fly towards the camera too.
  function drawTumbling() {
    for (const d of tumbling) {
      if (d.wy === undefined) {
        d.wy = 585 + climb - d.y; d.wx = d.x - 180;
        const r = Rules.makeRandom(Math.floor(d.at * 1000) + d.x);
        d.vz = 60 + r() * 380; d.ax = (r() - .5) * 9; d.ay = (r() - .5) * 9;
      }
      const t = clock - d.at;
      putDish(d.kind, d.wx + d.vx * t, d.wy - d.vy * t - 620 * t * t, d.vz * t, -d.spin * t, d.ay * t, 1, d.ax * t);
    }
  }

  // ----- the frame -----
  function lightUp() {
    const top = game.height, beam = mode === 'play' && game.camera.phase === 'beam' && !game.over;
    key.position.set(-320, top + 620, 700); key.target.position.set(0, top - 120, 0);
    rim.position.set(260, top + 300, -600); rim.target.position.set(0, top - 100, 0);
    const dim = beam ? (game.press ? .5 : .3) : 1;
    hemi.intensity = 1.1 * dim; key.intensity = 2.6 * dim; rim.intensity = 1.6 * dim;
    for (const light of bgLights) light.intensity = (light.isHemisphereLight ? 1.3 : 1.2) * (beam ? .3 : 1);
  }

  let shownAt = -1;
  function render() {
    if (!ready) return;
    const now = performance.now();
    measure(now);
    const shake = mode === 'play' && game.over && game.endReason === 'toppled' ? Math.max(0, 1 - (clock - endedAt) * 1.5) * 7 : 0;
    placeCamera(Math.sin(clock * 47) * shake, Math.cos(clock * 39) * shake);
    lightUp();
    startDishes(); drawPile(); drawPassing(); drawTumbling(); endDishes();
    if (set) set.update({ cam, toView, spot });

    renderer.setRenderTarget(bgTarget); renderer.setClearColor('#20142a'); renderer.clear(); renderer.render(bg, cam);
    quad.material = blur;
    const w = bgTarget.width, h = bgTarget.height;
    blur.uniforms.tex.value = bgTarget.texture; blur.uniforms.step.value.set(1 / w, 0);
    renderer.setRenderTarget(blurTarget); renderer.render(quadScene, quadCam);
    blur.uniforms.tex.value = blurTarget.texture; blur.uniforms.step.value.set(0, 1 / h);
    renderer.setRenderTarget(bgTarget); renderer.render(quadScene, quadCam);
    renderer.setRenderTarget(null); renderer.clear();
    quad.material = copy; copy.map = bgTarget.texture; renderer.render(quadScene, quadCam);
    renderer.render(fg, cam);
    shownAt = now;
  }

  // Where the cameraman's lamp is seen, for the ring scene.js draws over it; null while he is away.
  const lampView = () => (set && set.lamp() ? toView(set.lamp()) : null);

  return { init, resize, render, toView, lampView, get ready() { return ready; }, get renderer() { return renderer; }, get initMs() { return initMs; },
    get quality() { return quality; } };
})();
