'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Rules, TUNING } = require('../src/rules.js');

const STEP = 1 / 60;
const run = (game, seconds) => { for (const end = game.time + seconds; game.time < end && !game.over;) Rules.step(game, STEP); };
const untilPhase = (game, phase) => { while (game.camera.phase !== phase && !game.over) Rules.step(game, STEP); };
const types = game => game.events.map(event => event.type);

// Drops one dish of a kind, `offset` pixels from the middle of the pile, and lets it land.
function drop(game, kind, offset = 0, extra = {}) {
  const x = offset + game.lean * Rules.lever(game.height);
  const dish = { id: game.nextId++, kind, x, ...extra };
  game.dishes.push(dish);
  Rules.press(game); game.press.dish = dish; game.press.x = x;
  Rules.release(game, 0.05);
  run(game, TUNING.fallSeconds + STEP);
}

test('the same seed gives the same round', () => {
  const [a, b, c] = [5, 5, 6].map(seed => { const game = Rules.createGame(seed); run(game, 20); return game; });
  assert.deepEqual(a.dishes, b.dishes);
  assert.equal(a.lean, b.lean);
  assert.notDeepEqual(a.dishes, c.dishes);
});

test('a tap drops the dish nearest the middle', () => {
  const game = Rules.createGame(1);
  game.dishes = [{ id: 90, kind: 'nasi', x: -60 }, { id: 91, kind: 'sate', x: 5 }];
  Rules.press(game); Rules.release(game, 0.05);
  assert.equal(game.falling[0].kind, 'sate');
  run(game, 0.3);
  assert.equal(game.pile.length, 1);
  assert.ok(game.score >= TUNING.dishes.sate.points);
});

test('a hold drops nothing, and neither does a cancelled touch', () => {
  const game = Rules.createGame(1);
  run(game, 1);
  Rules.press(game); Rules.release(game, TUNING.slowTapSeconds);
  Rules.press(game); Rules.release(game, 0.05, true);
  assert.equal(game.falling.length, 0);
  assert.equal(game.strikesLeft, TUNING.strikes);
});

// Presses with a dish in the middle and lets go after `seconds`; the round runs on meanwhile.
function pressFor(game, seconds) {
  game.dishes.push({ id: game.nextId++, kind: 'nasi', x: 0 });
  Rules.press(game); run(game, seconds);
  const shown = Rules.dishToTake(game, seconds);
  Rules.release(game, seconds);
  assert.equal(game.falling.length, shown ? 1 : 0, 'the screen shows something else than what happens');
  return game.falling.length;
}

test('a slow tap takes the dish while the camera is away', () => {
  for (const [seconds, taken] of [[0.26, 1], [0.40, 1], [0.45, 0]]) assert.equal(pressFor(Rules.createGame(1), seconds), taken, `${seconds} s`);
});

test('a slow tap takes nothing when a camera is near at either end of it', () => {
  const warned = Rules.createGame(1), surprised = Rules.createGame(1), after = Rules.createGame(1);
  untilPhase(warned, 'warning');
  assert.equal(pressFor(warned, 0.26), 0);

  surprised.camera.until = 0.1;
  assert.equal(pressFor(surprised, 0.26), 0);
  assert.equal(surprised.camera.phase, 'warning');

  untilPhase(after, 'beam');
  after.camera.until = after.time + 0.1;
  assert.equal(pressFor(after, 0.3), 0);
  assert.equal(after.camera.phase, 'away');
  assert.equal(after.caught, 0);
});

test('a tap with no dish near says so', () => {
  const game = Rules.createGame(1);
  Rules.press(game); Rules.release(game, 0.05);
  assert.ok(types(game).includes('empty'));
});

test('centred dishes score more, far ones fall off', () => {
  const [centred, aside, far] = [0, 20, TUNING.support + 2].map(offset => { const game = Rules.createGame(1); drop(game, 'bakso', offset); return game; });
  assert.equal(centred.score, 27);
  assert.equal(aside.score, 18);
  assert.equal(far.score, 0);
  assert.equal(far.pile.length, 0);
  assert.ok(types(far).includes('lost'));
});

test('holding through the beam is safe, not holding is filmed', () => {
  const calm = Rules.createGame(1), careless = Rules.createGame(1);
  for (const game of [calm, careless]) untilPhase(game, 'beam');
  Rules.press(calm);
  for (const game of [calm, careless]) untilPhase(game, 'away');
  assert.equal(calm.caught, 0);
  assert.equal(careless.caught, 1);
});

test('letting go of a tap in the beam is filmed at once', () => {
  const game = Rules.createGame(1);
  untilPhase(game, 'beam');
  Rules.press(game); Rules.release(game, 0.05);
  assert.equal(game.caught, 1);
});

test('three times filmed ends the round', () => {
  const game = Rules.createGame(1);
  run(game, 200);
  assert.equal(game.endReason, 'caught');
  assert.equal(game.caught, 3);
});

test('a lopsided pile spills', () => {
  const game = Rules.createGame(1);
  while (!game.over && game.time < 30) drop(game, 'escampur', 30);
  assert.equal(game.endReason, 'toppled');
});

test('the party ends on time for somebody who only smiles', () => {
  const game = Rules.createGame(1);
  Rules.press(game);
  run(game, 200);
  assert.equal(game.endReason, 'party');
  assert.ok(Math.abs(game.time - TUNING.partySeconds) < 0.1);
  assert.ok(types(game).includes('partyWarning'));
});

test('the first camera visit has no golden dish, the later ones have exactly one', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const game = Rules.createGame(seed), golden = [];
    Rules.press(game); // smiles all the time, so nobody is filmed
    while (!game.over) {
      Rules.step(game, STEP);
      for (const event of game.events.splice(0)) if (event.type === 'warning') golden.push(event.golden);
    }
    assert.ok(golden.length > 5);
    assert.deepEqual(golden, golden.map((_, i) => i > 0));
  }
});

test('the golden dish reaches the middle just before the beam', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const game = Rules.createGame(seed);
    Rules.press(game);
    let before = 'away', visits = 0;
    while (!game.over) {
      Rules.step(game, STEP);
      if (game.camera.phase === 'beam' && before === 'warning' && ++visits > 1) {
        const dish = game.dishes.find(d => d.golden && d.x < 60), speed = Rules.ramp(TUNING.dishSpeed, game.time);
        const early = -dish.x / speed; // seconds since it was in the middle
        assert.ok(early > 0.1 && early < Rules.ramp(TUNING.goldenLead, game.time - 2.2) + TUNING.goldenWindowSeconds + 0.04, `seed ${seed}: ${early}`);
      }
      before = game.camera.phase;
    }
  }
});

test('the camera never waits long for its golden dish', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const game = Rules.createGame(seed);
    Rules.press(game);
    while (!game.over) {
      Rules.step(game, STEP);
      if (game.camera.phase === 'away') assert.ok(game.time - game.camera.until < 1.6);
    }
  }
});

test('a golden dish is worth three times the points, and is counted when it lands', () => {
  const [golden, centred, lost] = [20, 0, 60].map(offset => { const game = Rules.createGame(1); drop(game, 'rendang', offset, { golden: true }); return game; });
  assert.equal(golden.score, 66);
  assert.equal(golden.golden, 1);
  assert.equal(centred.score, 99);
  assert.equal(lost.golden, 0);
});

test('a golden dish off centre pushes the pile less than a plain one', () => {
  const [plain, golden] = [false, true].map(golden => { const game = Rules.createGame(1); drop(game, 'rendang', 30, { golden }); return game; });
  assert.ok(Math.abs(golden.moment - plain.moment * TUNING.goldenSteady) < 1e-9);
  assert.ok(Math.abs(golden.lean) < Math.abs(plain.lean));
});

test('the warning ring runs from full to nothing, then the beam is short', () => {
  const game = Rules.createGame(1);
  untilPhase(game, 'warning');
  assert.ok(Rules.warningLeft(game).share > 0.98);
  let last = 1;
  while (game.camera.phase === 'warning') {
    const { share } = Rules.warningLeft(game);
    assert.ok(share <= last); last = share;
    Rules.step(game, STEP);
  }
  assert.ok(last < 0.02);
  Rules.press(game);
  const from = game.time;
  untilPhase(game, 'away');
  assert.ok(game.time - from > 0.88 && game.time - from < 1);
});

test('the dishes have the numbers of the design', () => {
  const rows = Object.entries(TUNING.dishes).map(([kind, d]) => [kind, d.halfWidth, d.height, d.weight, d.points]);
  assert.deepEqual(rows, [['kerupuk', 40, 10, 0.7, 10], ['nasi', 38, 21, 1.6, 12], ['sate', 46, 9, 1.1, 15],
    ['bakso', 33, 20, 1.5, 18], ['rendang', 36, 18, 2.1, 22], ['ayam', 34, 16, 1.6, 16], ['telur', 30, 15, 1.4, 17], ['mie', 37, 16, 1.5, 14],
    ['pete', 34, 8, 0.6, 25], ['martabak', 40, 15, 2, 24], ['escampur', 26, 30, 2.4, 30],
    ['mendoan', 40, 9, 0.8, 10], ['lumpia', 42, 11, 1.1, 15], ['siomay', 34, 18, 1.5, 18], ['kambing', 38, 18, 2.1, 22], ['ikan', 44, 14, 1.6, 17],
    ['klepon', 29, 15, 1.3, 17], ['onde', 30, 16, 1.4, 17], ['gado', 36, 15, 1.4, 14], ['ketupat', 34, 17, 1.6, 14], ['udang', 33, 9, 0.7, 24],
    ['lapis', 35, 16, 1.9, 24], ['pempek', 38, 15, 2, 24], ['dawet', 23, 30, 2.3, 30]]); // the order is how a match names them: only ever added to at the end
});

test('every dish is on the menu, in one row with dishes that stack and pay about the same', () => {
  assert.deepEqual(TUNING.menu.flat().sort(), Object.keys(TUNING.dishes).sort());
  for (const [first, ...others] of TUNING.menu) for (const kind of others) {
    const a = TUNING.dishes[first], b = TUNING.dishes[kind];
    assert.ok(Math.abs(a.height - b.height) <= 2 && Math.abs(a.weight - b.weight) <= .2 && Math.abs(a.points - b.points) <= 1, `${kind} for ${first}`);
  }
});

test('each round has its own menu, the same for the same seed; every dish comes up, and buffet 1 is the one of before', () => {
  const seen = new Set(), old = TUNING.menu.map(([first]) => first);
  assert.deepEqual(old, Object.keys(TUNING.dishes).slice(0, 11));
  for (let seed = 1; seed <= 200; seed++) {
    const { menu } = Rules.createGame(seed);
    assert.equal(new Set(menu).size, 11); assert.ok(menu.includes('nasi'));
    assert.deepEqual(menu, Rules.menuOf(seed)); assert.deepEqual(Rules.createGame(seed, 1).menu, old);
    menu.forEach(kind => seen.add(kind));
  }
  assert.equal(seen.size, Object.keys(TUNING.dishes).length);
  const game = Rules.createGame(5), passed = new Set();
  Rules.press(game);
  while (!game.over) { Rules.step(game, STEP); for (const dish of game.dishes) passed.add(dish.kind); }
  assert.ok(passed.size >= 10 && [...passed].every(kind => game.menu.includes(kind)));
});

// Holds the pile at a share of the limit, as if somebody pushed it.
function pushTo(game, share, seconds) {
  for (const end = game.time + seconds; game.time < end && !game.over;) {
    game.lean = share * Rules.leanLimit(game.time); game.leanSpeed = 0;
    Rules.step(game, STEP);
  }
}

test('a pile just over the limit spills only after the grace, far over it at once', () => {
  const [short, long, far] = [0, 0, 0].map(() => { const game = Rules.createGame(1); drop(game, 'nasi'); return game; });
  pushTo(short, 1.12, TUNING.spillGraceSeconds - 0.05);
  assert.equal(short.over, false);
  assert.ok(short.tipping > 0.2);
  short.lean = 0; Rules.step(short, STEP);
  assert.equal(short.tipping, 0);
  pushTo(long, 1.12, TUNING.spillGraceSeconds + 0.05);
  assert.equal(long.endReason, 'toppled');
  pushTo(far, TUNING.spillAtOnce + 0.05, STEP);
  assert.equal(far.endReason, 'toppled');
});

test('the last portion becomes a dare when it is still too far at the last safe moment', () => {
  const missing = time => Rules.ramp(TUNING.dishSpeed, time) * (TUNING.grabUntilSeconds - Rules.ramp(TUNING.goldenLead, time));
  assert.ok(missing(TUNING.dareFromSeconds - 1) < TUNING.support);
  assert.ok(missing(TUNING.dareFromSeconds + 1) > TUNING.support);
});

test('the round gets harder as in the table of the design', () => {
  const pairs = [TUNING.dishSpeed, TUNING.dishEverySeconds, TUNING.cameraGapSeconds, TUNING.cameraWarningSeconds, TUNING.beamSeconds];
  const table = { 0: [95, 1.45, 7.5, 2.0, 0.9, 0.75], 15: [115, 1.35, 6.5, 1.775, 0.95, 0.63], 30: [135, 1.25, 5.6, 1.55, 1.0, 0.5],
    45: [155, 1.15, 4.6, 1.325, 1.05, 0.5], 60: [175, 1.05, 3.6, 1.1, 1.1, 0.5], 75: [175, 1.05, 3.6, 1.1, 1.1, 0.5] };
  for (const [second, expected] of Object.entries(table)) {
    const actual = [...pairs.map(pair => Rules.ramp(pair, Number(second))), Rules.leanLimit(Number(second))];
    actual.forEach((value, i) => assert.ok(Math.abs(value - expected[i]) <= (i === 2 ? 0.051 : 0.0051), `second ${second}, column ${i}: ${value}`));
  }
});

test('the player is told to take the golden dish only while that is safe', () => {
  const QUICK_TAP = 0.08, HOLD_AGAIN = 0.35; // seconds
  let told = 0;
  for (let seed = 1; seed <= 15; seed++) {
    const game = Rules.createGame(seed), toldAtVisit = new Set();
    Rules.press(game); // smiles all the time, so nobody is filmed
    while (!game.over) {
      Rules.step(game, STEP);
      if (!Rules.canGrabGolden(game)) continue;
      told++; toldAtVisit.add(game.camera.visits);
      assert.equal(game.camera.phase, 'warning');
      // The slowest tap that still counts as one is over before the beam ...
      assert.ok(game.camera.until - game.time > TUNING.tapSeconds);
      // ... and after a quick one there is time to hold again.
      const copy = { ...game, dishes: game.dishes.map(dish => ({ ...dish })), pile: [], falling: [], camera: { ...game.camera }, events: [], press: null };
      Rules.press(copy); run(copy, QUICK_TAP); Rules.release(copy, QUICK_TAP);
      run(copy, HOLD_AGAIN); Rules.press(copy); untilPhase(copy, 'away');
      assert.equal(copy.caught, 0, `seed ${seed}, second ${game.time}`);
    }
    assert.ok(!toldAtVisit.has(1), 'the first visit has no golden dish');
    assert.ok(toldAtVisit.size >= 5);
  }
  assert.ok(told > 0);
});

test('once the golden dish is taken or past, the player is no longer told to take it', () => {
  const game = Rules.createGame(1);
  Rules.press(game);
  while (!Rules.canGrabGolden(game)) Rules.step(game, STEP);
  const golden = game.dishes.find(dish => dish.golden), at = golden.x;
  golden.x = -1;
  assert.equal(Rules.canGrabGolden(game), false);
  golden.x = at;
  assert.equal(Rules.canGrabGolden(game), true);
  game.dishes.splice(game.dishes.indexOf(golden), 1);
  assert.equal(Rules.canGrabGolden(game), false);
});
