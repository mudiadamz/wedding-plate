'use strict';
// The rules of a round: no drawing and no browser here, so the tests run this same file in Node.
// Pairs [early, late] move from the first to the second value during TUNING.rampSeconds.
const TUNING = {
  strikes: 3,
  partySeconds: 75,            // the round always ends here
  partyWarningSeconds: 65,
  rampSeconds: 60,

  // A press shorter than this, let go = drop. Longer = calm, and letting go drops nothing.
  tapSeconds: 0.22,
  slowTapSeconds: 0.45,        // the limit instead while no camera is about, for a slow thumb

  dishSpeed: [95, 175],        // pixels per second
  dishEverySeconds: [1.45, 1.05],
  firstDishAt: 150,            // pixels right of the plate
  reach: 80,                   // a tap finds a dish this near to the plate's middle
  support: 44,                 // landing further out than this slides off
  fallSeconds: 0.24,

  dishes: {                    // pixels; height is a little less than the drawing, so the dish above sinks in. Indonesian food only
    kerupuk: { halfWidth: 40, height: 10, weight: 0.7, points: 10 },
    nasi:    { halfWidth: 38, height: 21, weight: 1.6, points: 12 },
    sate:    { halfWidth: 46, height: 9, weight: 1.1, points: 15 },
    bakso:   { halfWidth: 33, height: 20, weight: 1.5, points: 18 },
    rendang: { halfWidth: 36, height: 18, weight: 2.1, points: 22 },
    ayam:    { halfWidth: 34, height: 16, weight: 1.6, points: 16 }, // ayam goreng
    telur:   { halfWidth: 30, height: 15, weight: 1.4, points: 17 }, // telur balado
    mie:     { halfWidth: 37, height: 16, weight: 1.5, points: 14 }, // mie goreng
    pete:    { halfWidth: 34, height: 8, weight: 0.6, points: 25 },
    martabak:{ halfWidth: 40, height: 15, weight: 2.0, points: 24 }, // martabak manis
    escampur:{ halfWidth: 26, height: 30, weight: 2.4, points: 30 }, // es campur, the tallest
    // new kinds go to the end: a match tells a dish by its place in this list
    mendoan: { halfWidth: 40, height: 9, weight: 0.8, points: 10 }, // tempe mendoan
    lumpia:  { halfWidth: 42, height: 11, weight: 1.1, points: 15 },
    siomay:  { halfWidth: 34, height: 18, weight: 1.5, points: 18 },
    kambing: { halfWidth: 38, height: 18, weight: 2.1, points: 22 }, // kambing guling
    ikan:    { halfWidth: 44, height: 14, weight: 1.6, points: 17 }, // ikan bakar
    klepon:  { halfWidth: 29, height: 15, weight: 1.3, points: 17 },
    onde:    { halfWidth: 30, height: 16, weight: 1.4, points: 17 }, // onde-onde
    gado:    { halfWidth: 36, height: 15, weight: 1.4, points: 14 }, // gado-gado
    ketupat: { halfWidth: 34, height: 17, weight: 1.6, points: 14 },
    udang:   { halfWidth: 33, height: 9, weight: 0.7, points: 24 },
    lapis:   { halfWidth: 35, height: 16, weight: 1.9, points: 24 }, // kue lapis
    pempek:  { halfWidth: 38, height: 15, weight: 2.0, points: 24 },
    dawet:   { halfWidth: 23, height: 30, weight: 2.3, points: 30 }, // es dawet
  },
  // What a round's buffet offers: one dish of each row, so each wedding has another menu and none is harder than the next.
  // The first of each row, in the order of the table, was the whole buffet until 29 Dec 2026: buffet 1, which phones with an old copy still play.
  menu: [['kerupuk', 'mendoan'], ['nasi'], ['sate', 'lumpia'], ['bakso', 'siomay'], ['rendang', 'kambing'], ['ayam', 'ikan'],
    ['telur', 'klepon', 'onde'], ['mie', 'gado', 'ketupat'], ['pete', 'udang'], ['martabak', 'lapis', 'pempek'], ['escampur', 'dawet']],
  heightPerPoint: 20,          // one more point per dish for each 20 pixels of pile
  centredPixels: 8, centredFactor: 1.5,

  leanPerMoment: 0.0032,       // radians for weight 1 placed 1 pixel off centre
  leverHeight: 220,            // the pile bends like a banana, mostly in its lowest part
  leanLimit: [0.75, 0.50],     // radians; its own, shorter ramp
  leanLimitRampSeconds: 30,
  leanWarnFrom: 0.62,          // share of the limit from where the pile warns
  spillGraceSeconds: 0.35,     // over the limit for longer than this: it spills
  spillAtOnce: 1.25,           // this many times the limit: it spills at once
  spring: 32, damping: 5,
  wobble: [0.012, 0.13],       // radians, for a tall pile
  landingKick: 0.012,

  cameraFirstAt: 8,
  cameraGapSeconds: [7.5, 3.6],
  cameraWarningSeconds: [2.0, 1.1],
  beamSeconds: [0.9, 1.1],
  beamGraceSeconds: 0.15,

  // From the second visit on, the dish that turns golden reaches the middle this long before the beam.
  // Early in a round that leaves time to take it and hold again; later it is a real risk.
  goldenLead: [0.6, 0.15], goldenFactor: 3,
  goldenSteady: 0.4,           // taken off centre it pushes the pile only this much: who hurries is not punished with a spill
  grabUntilSeconds: 0.6,       // before the beam: a tap after this leaves too little time to hold again
  dareFromSeconds: 40,         // from here on the last portion is still too far while a tap is safe: a dare, no longer an order
  goldenWindowSeconds: 0.05,   // how far past its line a dish may be and still turn golden
};

const Rules = (() => {
  const T = TUNING, BUFFET = 2; // the newest way to choose a menu

  function makeRandom(seed) { // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const ramp = ([early, late], time, seconds = T.rampSeconds) => early + (late - early) * Math.min(1, time / seconds);
  const leanLimit = time => ramp(T.leanLimit, time, T.leanLimitRampSeconds);
  const lever = height => T.leverHeight * (1 - Math.exp(-height / T.leverHeight));
  const emit = (game, type, data) => game.events.push(Object.assign({ type }, data));

  function menuOf(seed, buffet = BUFFET) {
    const random = makeRandom(seed + 3);
    return T.menu.map(row => row[buffet < 2 ? 0 : Math.floor(random() * row.length)]);
  }

  function createGame(seed, buffet = BUFFET) {
    // Three sources, so that how a dish happens to lie never changes the food or the camera.
    const random = makeRandom(seed), cameraRandom = makeRandom(seed + 1), looksRandom = makeRandom(seed + 2);
    return { buffet, menu: menuOf(seed, buffet), time: 0, over: false, endReason: null, score: 0, caught: 0, strikesLeft: T.strikes,
      dishes: [], pile: [], falling: [], height: 0, moment: 0, lean: 0, leanSpeed: 0, strain: 0, tipping: 0, travelled: 0,
      camera: { phase: 'away', until: T.cameraFirstAt, side: 1, exposed: 0, struck: false, visits: 0, jitter: null },
      press: null, lost: 0, centred: 0, golden: 0, warned: false, nextId: 1, phaseShift: random() * 6,
      random, cameraRandom, looksRandom, events: [] };
  }

  function finish(game, reason) { game.over = true; game.endReason = reason; game.press = null; emit(game, 'over', { reason }); }

  function strike(game) {
    game.camera.struck = true; game.caught++; game.strikesLeft--;
    emit(game, 'caught');
    if (game.strikesLeft <= 0) finish(game, 'caught');
  }

  const dishAbove = game => game.dishes.filter(d => Math.abs(d.x) < T.reach).sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0];

  // The dish and its place are chosen when the thumb goes down, so aiming does not depend on when it lifts.
  function press(game) {
    if (game.over || game.press) return;
    const dish = dishAbove(game);
    game.press = { at: game.time, dish: dish || null, x: dish ? dish.x : 0, cameraAway: game.camera.phase === 'away' };
  }

  // Is the press, let go now, still a tap? The slow limit needs the camera away at both ends of the press, so that
  // a thumb that smiled for the beam and lifts just after it drops nothing.
  function isTap(game, heldSeconds) {
    const slow = game.press.cameraAway && game.camera.phase === 'away';
    return (heldSeconds ?? game.time - game.press.at) < (slow ? T.slowTapSeconds : T.tapSeconds);
  }

  // The dish that letting go now would take, or null. The screen asks this too, so it shows what will happen.
  function dishToTake(game, heldSeconds = null) {
    const held = game.press;
    if (!held || !held.dish || game.camera.phase === 'beam' || !isTap(game, heldSeconds)) return null;
    return game.dishes.includes(held.dish) ? held.dish : null;
  }

  // heldSeconds: measured by the screen, exact even when frames are slow. cancelled: never drops.
  function release(game, heldSeconds = null, cancelled = false) {
    const held = game.press;
    if (!held) return;
    const tapped = isTap(game, heldSeconds), dish = dishToTake(game, heldSeconds);
    game.press = null;
    if (game.over || cancelled || !tapped) return;
    if (game.camera.phase === 'beam') { if (!game.camera.struck) strike(game); return; }
    if (!dish) { emit(game, 'empty'); return; }
    game.dishes.splice(game.dishes.indexOf(dish), 1);
    game.falling.push({ kind: dish.kind, golden: !!dish.golden, x: held.x, landsAt: game.time + T.fallSeconds });
    emit(game, 'drop', { kind: dish.kind });
  }

  function land(game, falling) {
    const dish = T.dishes[falling.kind], offset = falling.x - game.lean * lever(game.height);
    if (Math.abs(offset) > T.support) {
      game.lost++; game.leanSpeed += Math.sign(offset) * dish.weight * .12;
      emit(game, 'lost', { kind: falling.kind, x: falling.x, side: Math.sign(offset) });
      return;
    }
    const centred = Math.abs(offset) <= T.centredPixels;
    const points = Math.round((dish.points + Math.floor(game.height / T.heightPerPoint))
      * (centred ? T.centredFactor : 1) * (falling.golden ? T.goldenFactor : 1));
    game.pile.push({ kind: falling.kind, x: offset, bottom: game.height, tilt: (game.looksRandom() - .5) * .24, landedAt: game.time });
    const push = dish.weight * offset * (falling.golden ? T.goldenSteady : 1);
    game.height += dish.height; game.moment += push; game.score += points;
    if (centred) game.centred++;
    if (falling.golden) game.golden++;
    game.leanSpeed += push * T.landingKick;
    emit(game, 'landed', { points, centred, golden: falling.golden, x: falling.x });
  }

  // The camera is due. The first visit just comes: it teaches the hold. Later ones wait (null) for a dish to cross
  // the line from where it reaches the middle just before the beam; that dish turns golden.
  function warningSeconds(game) {
    const camera = game.camera;
    if (camera.jitter === null) camera.jitter = .9 + game.cameraRandom() * .2;
    const warning = ramp(T.cameraWarningSeconds, game.time) * camera.jitter;
    if (camera.visits > 0) {
      const speed = ramp(T.dishSpeed, game.time), line = speed * (warning - ramp(T.goldenLead, game.time));
      const dish = game.dishes.find(d => d.x <= line && d.x > line - speed * T.goldenWindowSeconds);
      if (!dish) return null;
      dish.golden = true;
    }
    camera.visits++; camera.jitter = null;
    return warning;
  }

  function stepCamera(game, dt) {
    const camera = game.camera;
    if (camera.phase === 'beam' && !camera.struck) {
      camera.exposed = game.press ? 0 : camera.exposed + dt;
      if (camera.exposed > T.beamGraceSeconds) strike(game);
    }
    if (game.over || game.time < camera.until) return;
    if (camera.phase === 'away') {
      const warning = warningSeconds(game);
      if (warning === null) return;
      camera.phase = 'warning'; camera.side = game.cameraRandom() < .5 ? -1 : 1;
      camera.from = game.time; camera.until = game.time + warning;
      emit(game, 'warning', { golden: game.dishes.some(d => d.golden) });
    } else if (camera.phase === 'warning') {
      camera.phase = 'beam'; camera.exposed = 0; camera.struck = false;
      camera.until = game.time + ramp(T.beamSeconds, game.time);
      emit(game, 'beam');
    } else {
      camera.phase = 'away'; camera.until = game.time + ramp(T.cameraGapSeconds, game.time) * (.8 + game.cameraRandom() * .4);
      emit(game, 'cameraGone', { struck: camera.struck });
    }
  }

  function step(game, dt) {
    if (game.over) return;
    game.time += dt;
    const speed = ramp(T.dishSpeed, game.time);
    game.travelled += speed * dt;
    for (const dish of game.dishes) dish.x -= speed * dt;
    while (game.dishes.length && game.dishes[0].x <= -260) game.dishes.shift(); // always in order, the oldest first
    const last = game.dishes[game.dishes.length - 1], gap = speed * ramp(T.dishEverySeconds, game.time);
    if (!last || last.x < 260 - gap) {
      const x = last ? last.x + gap : game.time < 1 ? T.firstDishAt : 260;
      game.dishes.push({ id: game.nextId++, kind: game.menu[Math.floor(game.random() * game.menu.length)], x });
    }
    while (game.falling.length && game.time >= game.falling[0].landsAt) land(game, game.falling.shift());

    // The pile leans towards its weight; walking adds a wobble that grows with time and height.
    const tall = lever(game.height) / T.leverHeight, t = game.time + game.phaseShift;
    const wobble = ramp(T.wobble, game.time) * tall * (Math.sin(t * 2.1) * .65 + Math.sin(t * 3.7) * .35);
    const rest = game.moment * T.leanPerMoment * (.5 + tall) + wobble;
    game.leanSpeed += ((rest - game.lean) * T.spring - game.leanSpeed * T.damping) * dt;
    game.lean += game.leanSpeed * dt;
    // strain: the lean as a share of the limit. tipping: seconds over the limit.
    game.strain = game.pile.length ? Math.abs(game.lean) / leanLimit(game.time) : 0;
    game.tipping = game.strain > 1 ? game.tipping + dt : 0;
    if (game.strain > T.spillAtOnce || game.tipping > T.spillGraceSeconds) return finish(game, 'toppled');

    stepCamera(game, dt);
    if (game.over) return;
    if (!game.warned && game.time >= T.partyWarningSeconds) { game.warned = true; emit(game, 'partyWarning'); }
    if (game.time >= T.partySeconds) finish(game, 'party');
  }

  // How much of the warning is left, for the ring round the red lamp: 1 when it starts, 0 at the beam.
  function warningLeft({ camera, time }) {
    const seconds = camera.phase === 'warning' ? Math.max(0, camera.until - time) : 0;
    return { seconds, share: seconds && seconds / (camera.until - camera.from) };
  }

  // May the player be told to take the last portion? Only before it passes the pile, and while a tap is not filmed.
  function canGrabGolden(game) {
    if (game.over || warningLeft(game).seconds < T.grabUntilSeconds) return false;
    return game.dishes.some(dish => dish.golden && dish.x > game.lean * lever(game.height));
  }

  return { BUFFET, menuOf, createGame, step, warningLeft, canGrabGolden, leanLimit, press, dishToTake, release, lever, makeRandom, ramp };
})();
if (typeof module !== 'undefined') module.exports = { Rules, TUNING };
