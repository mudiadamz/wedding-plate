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
  const STEAM = 9;                                  // puffs of steam at once
  const CLOSE_UP = 6;                               // dishes of a tall pile in the result's photo: close, as a food photo
  const HOT = { nasi: 1, bakso: 1.3, rendang: .8, ayam: .9, mie: 1.1, telur: .6, martabak: .7, lumpia: .6, siomay: 1.2, kambing: 1, ikan: .9, udang: .7, pempek: .6 }; // how much each dish steams; the rest is cold
  const YAW = { kerupuk: .8, nasi: 3.14, sate: .35, bakso: .45, rendang: 3.14, ayam: .7, telur: .6, mie: 3.14, pete: .35, martabak: .5, escampur: 3.14,
    mendoan: .5, lumpia: .2, siomay: .5, kambing: .45, ikan: .25, klepon: 3.14, onde: .5, gado: 3.14, ketupat: .3, udang: .6, lapis: .4, pempek: .5, dawet: 3.14 }; // how far a dish may turn about itself
  let ready = false, renderer = null, ratio = 1;
  let fg, bg, cam, quadScene, quadCam, quad, blur, copy, bgTarget, blurTarget;
  let rivalGroup, rivalPlate, rivalArm; // the other guest's plate and hand, a step behind on the left
  let foodLight, steam = []; // a warm lamp on the top of the pile; the steam of hot dishes
  let key, rim, hemi, bgLights, spot, plate, arm, thumb, trays, trayPool = [], goldGlow, dishes = {}, set = null;
  const m = new T.Matrix4(), v = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(), one = new T.Vector3(1, 1, 1), sc = new T.Vector3();

  // ----- may this phone draw in 3D? -----
  // Until 29 Dec 2026 a tab that was slow once stayed flat until it was closed. Nothing is kept any more: every visit starts in 3D.
  try { sessionStorage.removeItem('piring-kondangan.flat'); } catch { /* no storage */ }
  const forced = () => /[?&]3d\b/.test(location.search); // for our tests: always 3D, whatever it runs on, and never flat halfway
  const isSoftware = name => /swiftshader|llvmpipe|softpipe|software|microsoft basic render/i.test(name || '');
  // Asked on a canvas of its own, as a canvas gives only one kind of context. 'none' may pass: right after the camera or another heavy
  // app the browser has no graphics to give for a moment. Only a name says 'software': a browser may hide the chip's, and then the frame
  // times judge. A chip once found is not asked for again: an iPhone keeps few contexts for a page, and drops the oldest.
  let chip = null;
  function graphics() {
    if (chip !== null) return 'chip';
    const probe = options => {
      const gl = document.createElement('canvas').getContext('webgl2', options);
      if (!gl) return null;
      const names = gl.getExtension('WEBGL_debug_renderer_info'), name = names ? gl.getParameter(names.UNMASKED_RENDERER_WEBGL) : '';
      const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      return { name };
    };
    try {
      const fast = probe({ failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' });
      const found = fast || probe({});
      if (!found) return 'none';
      if (isSoftware(found.name)) return 'software';
      chip = found.name || 'unnamed'; return 'chip';
    } catch { return 'none'; }
  }

  // ----- on, off, and on again -----
  // The scene is built once. A renderer can go (the phone took its graphics away, or it was too slow) and another one takes its place.
  const RETRY_MS = [300, 1500, 5000, 15000], MOST_LOSSES = 5, MOST_SLOW = 2;
  let initMs = 0, hasScene = false, isUsed = false, isAway = false; // isUsed: the canvas has had a renderer; isAway: 3D should come back
  let tries = 0, timer = null, losses = 0, slowRounds = 0, isResting = false, isSoftwareOnly = false;
  function init() {
    if (ready) return true;
    if (!T || typeof Food3D === 'undefined' || /[?&]flat\b/.test(location.search) || isSoftwareOnly) return false;
    if (!forced()) {
      if (isResting || slowRounds >= MOST_SLOW) return false;
      const found = graphics();
      if (found === 'software') { isSoftwareOnly = true; tell('no graphics chip'); return false; }
      if (found === 'none') { tell('no graphics now'); later(true); return false; }
    }
    const started = performance.now();
    try { makeRenderer(); if (!hasScene) makeScene(); warmUp(); } catch (error) { console.info('No 3D:', error); tell(`not built: ${error.message}`); release(); later(); return false; }
    isAway = false; tries = 0; clearTimeout(timer); timer = null;
    initMs = Math.round(performance.now() - started);
    tell(`3D on in ${initMs} ms, ${chip}`);
    return true;
  }
  // Tried again soon, a few times; after that when the page comes back or with the next round (main.js). forLong: it goes on asking, as
  // only the question is cheap. The camera of an iPhone lies over a page that never hears of it, for as long as the player likes.
  function later(forLong = false) {
    isAway = true;
    if (timer || !forLong && tries >= RETRY_MS.length || losses > MOST_LOSSES) return;
    timer = setTimeout(() => { timer = null; if (!ready && document.visibilityState !== 'hidden') start3d(); }, RETRY_MS[Math.min(tries++, RETRY_MS.length - 1)]);
  }
  // The player is back from another app, a tab or the camera: what went wrong before counts no more.
  function comeBack() {
    tries = losses = slowRounds = 0;
    if (isAway && !ready) start3d();
  }
  // ?why in the address: what 3D did and why it went, in small letters over the game, also over a reload. Without it nothing is shown.
  const WHY_KEY = 'piring-kondangan.why', asksWhy = /[?&]why\b/.test(location.search);
  let told = null, whyPanel = null;
  function tell(what) {
    if (!asksWhy) return;
    if (!told) { try { told = JSON.parse(sessionStorage.getItem(WHY_KEY)) || []; } catch { told = []; } }
    told = [...told, `${new Date().toTimeString().slice(0, 8)} ${what}`].slice(-12);
    try { sessionStorage.setItem(WHY_KEY, JSON.stringify(told)); } catch { /* then only until a reload */ }
    if (!whyPanel) {
      whyPanel = document.createElement('pre');
      whyPanel.style.cssText = 'position:fixed;left:4px;top:25%;z-index:99;margin:0;padding:4px;font:10px/1.3 monospace;white-space:pre-wrap;color:#fff;background:#000a;pointer-events:none';
      document.body.append(whyPanel);
    }
    whyPanel.textContent = told.join('\n');
  }
  tell('page opened');
  // The flat drawing goes on from this very frame. Nothing of the round itself changes.
  function release() {
    if (ready) for (const d of tumbling) if (d.wy !== undefined) d.y = 585 + climb - d.wy; // the view may have climbed since they flew off
    ready = false;
    const gone = renderer; renderer = null; // first: what it still tells is not listened to
    if (gone) {
      try { gone.dispose(); gone.forceContextLoss(); } catch (error) { console.info('3D not released:', error); }
    }
    document.getElementById('world').style.display = 'none';
    forgetStill();
  }
  function onLost(event) {
    if (!renderer || event.target !== renderer.domElement) return;
    event.preventDefault(); lose();
  }
  function lose() { tell('graphics lost'); losses++; release(); later(); }
  // A new round: one that was too slow is tried again, once, and a phone that kept up gets a step of its quality back.
  let raises = 0;
  function newRound() {
    isResting = false; tries = 0;
    if (!ready || quality >= 1 || !(usualMs < PACE.quick) || raises >= 2) return;
    raises++; quality = Math.min(1, quality + .15); usualMs = null; showShadows(); resize();
  }

  function makeRenderer() {
    let canvas = document.getElementById('world');
    if (isUsed) { const next = canvas.cloneNode(false); canvas.replaceWith(next); canvas = next; } // the old one's context is lost for good
    isUsed = true; canvas.style.display = '';
    canvas.addEventListener('webglcontextlost', onLost);
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.autoClear = false;
    const target = () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: true });
    bgTarget = target(); blurTarget = target(); blurTarget.depthBuffer = false;
  }
  // What was drawn on the graphics chip itself is gone with the old renderer: the light of the room, the shadows and the uploaded dishes.
  function warmUp() {
    const pmrem = new T.PMREMGenerator(renderer);
    const environment = pmrem.fromScene(new T.RoomEnvironment(), .04).texture;
    fg.environment = environment; fg.environmentIntensity = .55;
    bg.environment = environment; bg.environmentIntensity = .3;
    pmrem.dispose();
    if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; }
    for (const kind in dishes) dishes[kind].isLoaded = false;
    showShadows(); renderer.shadowMap.needsUpdate = true;
    ready = true;
    resize();
    // Every material is compiled now, with all that can appear shown once, so that nothing stalls when it first comes in.
    const hidden = [];
    fg.traverse(o => { if (!o.visible) { o.visible = true; hidden.push(o); } });
    placeCamera(0, 0); renderer.compile(fg, cam); renderer.compile(bg, cam);
    for (const o of hidden) o.visible = false;
  }

  function makeScene() {
    fg = new T.Scene(); bg = new T.Scene(); steam = []; trayPool = []; dishes = {};
    cam = new T.PerspectiveCamera(40, 1, NEAR, FAR);
    // light: soft white lamps from the front left, a cool evening rim from behind, a dim blush fill
    hemi = new T.HemisphereLight('#fff1ee', '#3a2a36', 1.1);
    key = new T.DirectionalLight('#fff1dc', 2.6); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0004; key.shadow.normalBias = .6;
    Object.assign(key.shadow.camera, { left: -230, right: 230, top: 260, bottom: -260, near: 50, far: 2200 });
    rim = new T.DirectionalLight('#9fb4ff', 1.6);
    spot = new T.SpotLight('#fff6dc', 0, 0, .42, .55, 0);
    fg.add(hemi, key, key.target, rim, rim.target, spot, spot.target);
    foodLight = new T.SpotLight('#ffcf94', 1.1, 0, .9, .9, 0); fg.add(foodLight, foodLight.target); // a wide warm lamp (no PointLight in our three.js)
    const puff = new T.SpriteMaterial({ map: glowTexture('255,255,255'), depthWrite: false, transparent: true, opacity: 0 });
    for (let i = 0; i < STEAM; i++) { const s = new T.Sprite(puff.clone()); s.visible = false; steam.push(s); fg.add(s); }
    bgLights = [new T.HemisphereLight('#fdeef0', '#2e2430', 1.3), new T.DirectionalLight('#fff6f2', 1.2)];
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
    rivalGroup = new T.Group(); rivalPlate = Food3D.plate(); rivalPlate.group.add(Food3D.thumb()); rivalArm = Food3D.arm();
    rivalArm.scale.x = -1; // a left hand: the arm goes out of the screen on the left
    rivalGroup.add(rivalPlate.group, rivalArm); rivalGroup.visible = false; fg.add(rivalGroup);
    trays = Food3D.trays();
    for (let i = 0; i < 8; i++) { const t = new T.Mesh(trays.geometry, trays.silver); t.castShadow = true; t.visible = false; trayPool.push(t); fg.add(t); }
    goldGlow = new T.Sprite(new T.SpriteMaterial({ map: glowTexture('255,224,90'), blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    goldGlow.scale.set(210, 120, 1);
    trays.goldTray.add(goldGlow); trays.goldTray.visible = false; fg.add(trays.goldTray);
    if (typeof Set3D !== 'undefined') set = Set3D.build({ fg, bg, glowTexture });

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
    hasScene = true;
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
    bgTarget.setSize(w, h); blurTarget.setSize(w, h); isBgDrawn = false;
  }

  // ----- a slow phone gets less, never back up within a round, and keeps 3D as long as the round can be played -----
  // Judged over windows of play, on the median frame, so that one hiccup changes nothing. Not 33 ms as the limit at the lowest
  // quality: an iPhone in low power mode draws a steady 30 frames a second, and keeps 3D.
  const PACE = { windowMs: 2000, minFrames: 4, slowFrame: 24, lowest: .55, verySlow: 50, tooSlowAtLowest: 100, slowWindows: 3, quick: 19 };
  // gaps: the frame times (ms) since the last judgement. 'wait': the window is not full yet; 'keep'; 'less': one step of quality
  // down; 'least': straight to the lowest quality; 'flat': under 10 frames a second with everything saved already.
  function judgePace(gaps, quality) {
    if (gaps.length < PACE.minFrames || gaps.reduce((sum, ms) => sum + ms, 0) < PACE.windowMs) return 'wait';
    const median = [...gaps].sort((a, b) => a - b)[Math.floor((gaps.length - 1) / 2)], atLowest = quality <= PACE.lowest;
    if (atLowest) return median > PACE.tooSlowAtLowest ? 'flat' : 'keep';
    if (median > PACE.verySlow) return 'least';
    return gaps.filter(ms => ms > PACE.slowFrame).length > gaps.length / 3 ? 'less' : 'keep';
  }
  // Keeps the window. 'flat' only after slowWindows of them in a row: the phone may be busy with something else for a moment.
  // counts: is this a frame of running play? Time away, and the frame after it, are never counted.
  function makePace() {
    let gaps = [], last = null, slow = 0;
    return (now, counts, quality) => {
      if (!counts) { gaps = []; last = null; slow = 0; return 'wait'; }
      if (last !== null) gaps.push(now - last);
      last = now;
      const verdict = judgePace(gaps, quality);
      if (verdict === 'wait') return verdict;
      gaps = []; slow = verdict === 'flat' ? slow + 1 : 0;
      return verdict === 'flat' && slow < PACE.slowWindows ? 'keep' : verdict;
    };
  }

  let quality = 1, pacedRound = null, usualMs = null, measuredAt = 0; // usualMs: the usual time of a frame lately
  const pace = makePace();
  function measure(now) {
    const isFirst = pacedRound !== game; pacedRound = game;
    const counts = mode === 'play' && !standsStill() && !isFirst, verdict = pace(now, counts, quality), ms = now - measuredAt; measuredAt = now;
    if (counts && ms < 250) usualMs = usualMs === null ? ms : usualMs * .97 + ms * .03;
    if (verdict === 'flat' && !forced()) goFlat();
    else if (verdict === 'less' || verdict !== 'keep' && verdict !== 'wait' && quality > PACE.lowest) {
      quality = verdict === 'less' ? Math.max(PACE.lowest, quality - .15) : PACE.lowest;
      tell(`slow frames: quality ${quality.toFixed(2)}`);
      resize(); showShadows();
    }
  }

  // On a slow phone no shadows, and no new shaders: with shadowMap.enabled = false the programs made at the start no longer fit, and what
  // comes in later (the cameraman) is compiled in the middle of the round, a freeze of up to a second. The strength is only a number.
  function showShadows() { const on = quality >= .7; key.shadow.intensity = on ? 1 : 0; renderer.shadowMap.autoUpdate = on; }

  // Too slow even so: flat for the rest of this round. The next one tries 3D again; after MOST_SLOW such rounds this page stays flat.
  function goFlat() {
    if (!ready) return;
    tell('too slow: flat for this round'); slowRounds++; isResting = true; release();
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
  function endDishes() { for (const kind in dishes) { const d = dishes[kind]; d.mesh.count = d.n; d.mesh.visible = d.n > 0 || !d.isLoaded; d.isLoaded = true; d.mesh.instanceMatrix.needsUpdate = d.n > 0; } }
  const yawOf = item => (item.tilt || 0) / .12 * YAW[item.kind];

  const EXAMPLE = [['nasi', 0, 0], ['rendang', 5, .06], ['martabak', -5, -.06], ['telur', 3, .1]];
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

  // The other guest's pile, made bigger as far as it stands behind, and raised or lowered with the camera, so that it is seen
  // as large as the player's and every height of it at the height of the same line of the ladder.
  function drawRival() {
    const g = rival && rival.game;
    rivalGroup.visible = mode === 'play' && !!g;
    if (!rivalGroup.visible) return;
    const s = 1 / RIVAL.size, x0 = (RIVAL.x - 180) / RIVAL.size, y0 = (climb + EYE) * (1 - s), z0 = -RIVAL.depth;
    rivalGroup.position.set(x0, y0, z0); rivalGroup.scale.setScalar(s);
    rivalPlate.group.rotation.z = -g.lean;
    if (g.endReason === 'toppled') return; // its dishes are flying
    const settled = settledPile(g.pile);
    g.pile.forEach((item, i) => {
      if (item.bottom < climb - 300) return;
      const place = placeOnPile(item.bottom, settled[i], g.lean);
      putDish(item.kind, x0 + place.x * s, y0 - place.y * s, z0 + Math.sin(i * 2.3) * 3 * s, -(item.tilt + place.angle), yawOf(item), s);
    });
  }

  function drawPassing() {
    const hoverY = game.height + HOVER, aimed = Rules.dishToTake(game);
    let t = 0;
    trays.goldTray.visible = false;
    if (mode === 'play') for (const dish of game.dishes) {
      const fade = dishShown(dish), size = .6 + .4 * fade; // seen in the column only (scene.js)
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

  // Steam from the hot dishes at the top of the pile: soft puffs that rise, widen, sway and fade, each on its own clock.
  function drawSteam(pile, top, x, now) {
    const near = pile.slice(-3).filter(item => HOT[item.kind]);
    const strength = near.reduce((sum, item) => Math.max(sum, HOT[item.kind]), 0);
    steam.forEach((s, i) => {
      if (!strength) { s.visible = false; return; }
      const t = (now * .42 + i / STEAM) % 1, sway = Math.sin(now * 1.3 + i * 2.1) * (8 + 20 * t);
      s.visible = true;
      s.position.set(x + (i % 3 - 1) * 10 + sway * .6, top - 4 + t * 58, 14 + (i % 2) * 10);
      s.scale.setScalar(12 + t * 30);
      s.material.opacity = Math.min(.6, Math.sin(t * Math.PI) * .5 * strength);
    });
  }

  // ----- the frame -----
  function lightUp() {
    const top = game.height, beam = mode === 'play' && game.camera.phase === 'beam' && !game.over;
    key.position.set(-320, top + 620, 700); key.target.position.set(0, top - 120, 0);
    foodLight.position.set(70, top + 70, 170); foodLight.target.position.set(0, top - 20, 0); foodLight.intensity = beam ? .6 : 2.4;
    rim.position.set(260, top + 300, -600); rim.target.position.set(0, top - 100, 0);
    const dim = beam ? (game.press ? .5 : .3) : 1;
    hemi.intensity = 1.1 * dim; key.intensity = 2.6 * dim; rim.intensity = 1.6 * dim;
    for (const light of bgLights) light.intensity = (light.isHemisphereLight ? 1.3 : 1.2) * (beam ? .3 : 1);
  }

  let isBgDrawn = false, bgTurn = 0;
  function render() {
    if (!ready) return;
    if (renderer.getContext().isContextLost()) { lose(); return; } // seen before the browser says so, or when it never does
    try { drawFrame(); } catch (error) { console.info('3D stopped:', error); tell(`stopped: ${error.message}`); losses++; release(); later(); } // the round goes on flat
  }
  function drawFrame() {
    const now = performance.now();
    measure(now);
    if (!ready) return; // it just went flat
    const shake = mode === 'play' && game.over && game.endReason === 'toppled' ? Math.max(0, 1 - (clock - endedAt) * 1.5) * 7 : 0;
    placeCamera(Math.sin(clock * 47) * shake, Math.cos(clock * 39) * shake);
    lightUp();
    startDishes(); drawPile(); drawRival(); drawPassing();
    const toppled = mode === 'play' && game.endReason === 'toppled';
    drawSteam(mode === 'start' || toppled ? [] : game.pile, game.height, game.lean * Rules.lever(game.height), clock); drawTumbling(); endDishes();
    if (set) set.update({ cam, toView, spot });

    if (quality > PACE.lowest || !isBgDrawn || (bgTurn++ & 1)) drawBackground(); // far and blurred: on a slow phone every other frame will do
    renderer.setRenderTarget(null); renderer.clear();
    quad.material = copy; copy.map = bgTarget.texture; renderer.render(quadScene, quadCam);
    renderer.render(fg, cam);
  }
  function drawBackground() {
    renderer.setRenderTarget(bgTarget); renderer.setClearColor('#20142a'); renderer.clear(); renderer.render(bg, cam);
    quad.material = blur;
    const w = bgTarget.width, h = bgTarget.height;
    blur.uniforms.tex.value = bgTarget.texture; blur.uniforms.step.value.set(1 / w, 0);
    renderer.setRenderTarget(blurTarget); renderer.render(quadScene, quadCam);
    blur.uniforms.tex.value = blurTarget.texture; blur.uniforms.step.value.set(0, 1 / h);
    renderer.setRenderTarget(bgTarget); renderer.render(quadScene, quadCam);
    isBgDrawn = true;
  }

  // Where the cameraman's lamp is seen, for the ring scene.js draws over it; null while he is away.
  const lampView = () => (set && set.lamp() ? toView(set.lamp()) : null);

  function setLook(look) { if (arm && arm.userData.setLook) arm.userData.setLook(look); }
  function setRivalLook(look) { if (rivalArm) rivalArm.userData.setLook(look); }

  // ----- the photo for the result picture: the player's own pile as the round ended, framed to fit -----
  // Drawn on the screen's own canvas at the size of the photo, with the shaders the round already has, then copied: the screen
  // is drawn again right after, in the same task, so nobody sees it. Given back as a 2D canvas; null when it fails.
  let photoCam = null;
  function photo(round, width, height) {
    if (!ready || renderer.getContext().isContextLost()) return null; // the flat picture instead of a black one
    let made = null;
    try { made = takePhoto(round, Math.round(width), Math.round(height)); } catch (error) { console.info('No 3D photo:', error); }
    renderer.setRenderTarget(null);
    resize(); // the screen's own size again
    render(); // everything back as the round left it
    return made;
  }
  function takePhoto(round, width, height) {
    const pile = round.pile, n = pile.length, spilled = round.endReason === 'toppled', caught = round.endReason === 'caught';
    const way = round.lean >= 0 ? 1 : -1;
    const stays = !spilled ? n : n < 2 ? 0 : Math.ceil(n * .45); // after a spill the lower half stays, the rest is in the air
    const top = stays ? pile[stays - 1].bottom + TUNING.dishes[pile[stays - 1].kind].height : 0;
    // The food sells the game: a tall pile is shown from its top, its last CLOSE_UP dishes large enough to look good to eat; the
    // height is told by the tag on the picture. A spill keeps the whole lower half, pressed together a little.
    const cut = !spilled && stays > CLOSE_UP ? pile[stays - CLOSE_UP].bottom : 0;
    const squash = cut ? 1 : Math.max(.55, Math.min(1, height * .96 / (top + 80)));
    const lean = spilled ? way * .3 : round.lean, xs = settledPile(pile);
    const near = cut ? 80 : 120; // a close-up frames its own dishes only, tight
    let minX = -near, maxX = near, maxY = top * squash + 40;
    startDishes();
    for (let i = cut ? Math.max(0, stays - CLOSE_UP - 9) : 0; i < stays; i++) { // under a close-up, what goes on behind the title
      const item = pile[i], place = placeOnPile(item.bottom, xs[i], lean);
      e.set(0, yawOf(item), -(item.tilt + place.angle), 'ZYX'); q.setFromEuler(e);
      const d = dishes[item.kind]; if (!d || d.n >= MAX_DISHES) continue;
      d.mesh.setMatrixAt(d.n++, m.compose(v.set(place.x, -place.y * squash, Math.sin(i * 2.3) * 3), q, sc.set(1, squash, 1)));
      if (!cut || item.bottom >= cut) { minX = Math.min(minX, place.x - 70); maxX = Math.max(maxX, place.x + 70); }
    }
    if (spilled) { // the rest flies off to the side it fell to
      const flying = pile.slice(stays).slice(-9), from = top * squash;
      flying.forEach((item, k) => {
        const t = (k + 1) / flying.length, x = way * (80 + 220 * t), y = Math.max(-10, from + 50 + 50 * Math.sin(t * 2.3) - 300 * t * t);
        putDish(item.kind, x, y, 40 + 70 * t, -way * (.5 + 2.2 * t), k * 1.7, 1, (t - .4) * 1.4);
        minX = Math.min(minX, x - 75); maxX = Math.max(maxX, x + 75); maxY = Math.max(maxY, y + 70);
      });
    }
    endDishes();
    rivalGroup.visible = false; // the photo is the player's own plate
    plate.group.rotation.z = -lean * (spilled ? .5 : 1); plate.red.visible = false;
    for (const tray of trayPool) tray.visible = false;
    trays.goldTray.visible = false;

    // the camera: above, looking down at the food as a food photo does, so that the top dish shows all of itself
    // the food between the player's name at the top and the title and caption over the bottom 45%
    const aspect = width / height, fov = 30, tan = Math.tan(fov * Math.PI / 360), low = cut ? cut - 10 : -30, BELOW = spilled ? .4 : .44, ABOVE = .16;
    const spanY = maxY - low, spanX = maxX - minX, need = Math.max(spanY / (1 - BELOW - ABOVE), spanX / aspect * 1.08) * (cut ? .7 : spilled ? .82 : 1); // seen from above, a close-up's dishes take less height: closer
    const distance = need / 2 / tan, cx = (minX + maxX) / 2, cy = low - need * BELOW + need / 2, bottomY = low - need * BELOW;
    if (!photoCam) photoCam = new T.PerspectiveCamera(fov, aspect, 20, FAR);
    photoCam.aspect = aspect; photoCam.updateProjectionMatrix();
    photoCam.position.set(cx, cy + distance * (spilled ? .2 : cut ? .72 : .45), distance); photoCam.lookAt(cx, cy, 0); photoCam.updateMatrixWorld(true);

    // light as in the round, around this pile; under the lamp when the camera caught the player
    const lit = cy;
    key.position.set(cx - 320, lit + 620, 700); key.target.position.set(cx, lit - 120, 0);
    rim.position.set(cx + 260, lit + 300, -600); rim.target.position.set(cx, lit - 100, 0);
    const shadow = key.shadow.camera, before = [shadow.left, shadow.right, shadow.top, shadow.bottom];
    Object.assign(shadow, { left: -spanX * .6 - 60, right: spanX * .6 + 60, top: spanY * .6 + 60, bottom: -spanY * .6 - 60 }); shadow.updateProjectionMatrix();
    const dim = caught ? .35 : 1;
    hemi.intensity = 1.1 * dim; key.intensity = 2.6 * dim; rim.intensity = 1.6 * dim;
    for (const light of bgLights) light.intensity = (light.isHemisphereLight ? 1.3 : 1.2) * (caught ? .35 : 1);
    if (caught) { spot.position.set(cx - 560, lit + 200, 520); spot.target.position.set(cx, lit, 0); spot.intensity = 11; }
    else spot.intensity = 0;
    spot.target.updateMatrixWorld(); key.target.updateMatrixWorld(); rim.target.updateMatrixWorld();
    // the food lamp on its top, and its steam, as in the round: the picture sells the food
    foodLight.position.set(cx + 70, top * squash + 70, 170); foodLight.target.position.set(cx, top * squash - 20, 0); foodLight.intensity = caught ? .8 : 2.6;
    foodLight.target.updateMatrixWorld();
    drawSteam(spilled ? [] : pile.slice(0, stays), top * squash, 0, 1.7);

    // the passes, as on the screen, at the size of the photo
    const small = [Math.max(4, Math.round(width / BLUR_DIVIDE)), Math.max(4, Math.round(height / BLUR_DIVIDE))];
    renderer.setPixelRatio(1); renderer.setSize(width, height, false);
    bgTarget.setSize(...small); blurTarget.setSize(...small);
    renderer.setRenderTarget(bgTarget); renderer.setClearColor('#20142a'); renderer.clear(); renderer.render(bg, photoCam);
    quad.material = blur;
    for (let pass = 0; pass < 2; pass++) { // twice: the photo is larger than the screen
      blur.uniforms.tex.value = bgTarget.texture; blur.uniforms.step.value.set(1 / small[0], 0);
      renderer.setRenderTarget(blurTarget); renderer.render(quadScene, quadCam);
      blur.uniforms.tex.value = blurTarget.texture; blur.uniforms.step.value.set(0, 1 / small[1]);
      renderer.setRenderTarget(bgTarget); renderer.render(quadScene, quadCam);
    }
    renderer.setRenderTarget(null); renderer.clear();
    quad.material = copy; copy.map = bgTarget.texture; renderer.render(quadScene, quadCam);
    renderer.render(fg, photoCam);
    const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
    canvas.getContext('2d').drawImage(renderer.domElement, 0, 0, width, height);
    Object.assign(shadow, { left: before[0], right: before[1], top: before[2], bottom: before[3] }); shadow.updateProjectionMatrix();
    return canvas;
  }

  return { init, newRound, comeBack, tell, resize, render, toView, lampView, setLook, setRivalLook, photo, goFlat, judgePace, makePace, isSoftware, get ready() { return ready; }, get isAway() { return isAway; }, get renderer() { return renderer; }, get initMs() { return initMs; },
    get quality() { return quality; } };
})();
