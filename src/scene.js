'use strict';
// Draws a round as it is now: the wall, the pile, the passing dishes, the cameraman and the words over them.
const PLATE_Y = 585, PILE_TOP_Y = 430; // the view climbs so that the top of the pile stays near PILE_TOP_Y
const HOVER = 100;                      // dishes pass this far above the pile
const WALL = [ // [pile height, top color, bottom color]: higher and higher above the party
  [0, '#f6c9a8', '#fdeeda'], [350, '#f2a7a0', '#fbd9b8'], [700, '#7f6fc0', '#f0a9b4'], [1100, '#1f2a5c', '#6a5bb0'],
];

let mode = 'start';          // start | play | end
let game = Rules.createGame(1);
let clock = 0, climb = 0, cameramanIn = 0, flash = 0;
let floats = [], ripples = [], tumbling = [], banner = null, note = null, leanHint = null, goldenExplained = false;

// ----- the scene -----
const WALL_BANDS = 64; // plain stripes: the eye sees a gradient, the phone fills them at once
let wallKey = -1, wallColors = [];
function drawWall() {
  const key = Math.round(climb / 10);
  if (key !== wallKey) {
    wallKey = key;
    let i = 0;
    while (i < WALL.length - 2 && climb > WALL[i + 1][0]) i++;
    const t = Math.min(1, (climb - WALL[i][0]) / (WALL[i + 1][0] - WALL[i][0]));
    const top = mix(WALL[i][1], WALL[i + 1][1], t), bottom = mix(WALL[i][2], WALL[i + 1][2], t);
    wallColors = Array.from({ length: WALL_BANDS }, (_, n) => mix(top, bottom, n / (WALL_BANDS - 1)));
  }
  const from = viewTop(), tall = viewBottom() - from, edge = n => Math.round((from + tall * n / WALL_BANDS) * camera.unit) / camera.unit;
  for (let n = 0; n < WALL_BANDS; n++) { ctx.fillStyle = wallColors[n]; ctx.fillRect(viewLeft(), edge(n), viewWide(), edge(n + 1) - edge(n)); }

  const slide = game.travelled * .35, rise = climb * .6;
  const flagsY = 96 + rise; // party flags, then balloons, then stars, as the pile climbs
  if (flagsY < 780) for (let i = -1; i < 5; i++) {
    stamp('flags', [0, -4, 124, 44], () => {
      curve([0, 0, 62, 26, 124, 0], '#b9566d', 2);
      ['#e85d75', '#ffc145', '#4fb7a5', '#7a6fd0'].forEach((color, n) => { const y = [8, 13, 13, 8][n]; shape(color, [[8 + n * 29, y - 2], [28 + n * 29, y - 2], [18 + n * 29, y + 22]]); });
    }, i * 120 - slide % 120, flagsY);
  }
  for (let i = 0; i < 9; i++) {
    const y = -40 - i * 95 + rise, x = ((i * 137 - slide) % 440 + 440) % 440 - 40;
    if (y < -60 || y > 800) continue;
    if (i < 4) stamp(`balloon ${i % 3}`, [-20, -26, 40, 84], () => { curve([0, 22, 6, 40, 0, 56], '#ffffff', 1.5); oval(0, 0, 17, 22, ['#ff8fa3', '#8fd3c8', '#ffd166'][i % 3]); oval(-6, -8, 4, 6, 'rgba(255,255,255,.6)'); }, x, y);
    else stamp('star', [-12, -12, 24, 24], () => shape('#fff3b0', [[0, -11], [3, -3], [11, 0], [3, 3], [0, 11], [-3, 3], [-11, 0], [-3, -3]]), x, y);
  }
  const tableY = PLATE_Y + 26 + climb;
  if (tableY < viewBottom()) {
    coverScreen('#b8405e', tableY);
    coverScreen('#fff7ea', tableY, tableY + 12);
    for (let i = -1; i < 7; i++) stamp('scallop', [0, 0, 62, 34], () => { oval(31, 0, 31, 32, '#fff7ea'); circle(31, 16, 5, '#ffc145'); }, i * 62 - game.travelled % 62, tableY + 11);
  }
}

// Where the dishes of the pile are drawn, sideways. The rules only count weight; here a dish that landed past the edge
// of the one below slides back until its middle is held, so nothing hangs in the air.
const REST_HALF_WIDTH = { kerupuk: 34, nasi: 26, sate: 38, bakso: 24, rendang: 26, zuppa: 20 };
function settledPile(pile) {
  let below = 0, hold = 44;
  return pile.map(item => {
    below = Math.max(below - hold, Math.min(below + hold, item.x)); hold = REST_HALF_WIDTH[item.kind];
    return below;
  });
}

// Where a dish of a leaning pile lies: the plate tilts with the lean, and higher up the pile bends less and less.
function placeOnPile(bottom, x, lean) {
  const angle = lean * Math.exp(-bottom / TUNING.leverHeight);
  return { x: lean * Rules.lever(bottom) + x * Math.cos(angle), y: -bottom + x * Math.sin(angle), angle };
}
const pileX = height => 180 + game.lean * Rules.lever(height);
// The spill is seen coming: from the warning on the dishes jiggle, over the limit the whole pile shakes and the rim flashes.
const leaning = () => !game.over && game.strain > TUNING.leanWarnFrom;
const tipping = () => !game.over && game.tipping > 0;
const pileShake = () => tipping() ? Math.sin(clock * 55) * 4 : 0;
const dishJiggle = i => leaning() ? Math.sin(clock * 38 + i * 2.1) * 1.4 : 0;

function drawPile() {
  const base = PLATE_Y + climb;
  if (base < viewBottom() + 30) {
    stamp('hand', [-18, 4, 36, 30], () => roundRect(-16, 6, 32, 26, 10, '#e0a070'), 180, base);
    const turn = Math.round(game.lean / TILT_STEP);
    stamp(`plate ${turn}`, [-76, -60, 152, 120], () => { ctx.rotate(turn * TILT_STEP); paintPlate(0, 0); }, 180, base);
    if (tipping() && Math.sin(clock * 30) > 0) {
      stamp(`red rim ${turn}`, [-84, -64, 168, 128], () => { ctx.rotate(turn * TILT_STEP); ctx.strokeStyle = '#ff2b2b'; ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(0, 2, 72, 13, 0, 0, 7); ctx.stroke(); }, 180, base);
    }
  }
  if (mode === 'play' && game.endReason === 'toppled') return; // the dishes are flying now
  const settled = settledPile(game.pile);
  for (const [i, item] of game.pile.entries()) {
    const y = base - item.bottom;
    if (y > viewBottom() + 40) continue;
    const fresh = Math.max(0, 1 - (game.time - item.landedAt) / .15), x = settled[i] + (item.x - settled[i]) * fresh;
    const place = placeOnPile(item.bottom, x, game.lean);
    stampDish(item.kind, 180 + place.x + pileShake() + dishJiggle(i), base + place.y + fresh * 4, item.tilt + place.angle);
  }
}

// The last portion: the dish itself stays the same, its tray, the sparkle and the word tell.
function drawGoldenTray(x, y, aimed) {
  stamp(`golden tray ${aimed}`, [-62, -52, 124, 74], () => {
    oval(0, -16, 60, 34, 'rgba(255,225,77,.28)'); oval(0, -14, 46, 26, 'rgba(255,240,150,.4)');
    oval(0, 5, 58, 10, INK); oval(0, 4, 56, 8, '#c98a12'); oval(0, 1, 55, 7, aimed ? '#fff3b0' : '#ffd23f'); oval(0, 0, 44, 4, '#ffeb99');
    circle(-54, 2, 5, '#ffd23f'); circle(54, 2, 5, '#ffd23f');
  }, x, y);
}
function drawGoldenShine(x, y) {
  [[-46, -30], [44, -38], [50, -6], [-52, -6]].forEach(([dx, dy], i) => {
    const size = Math.round(Math.abs(Math.sin(clock * 5 + i * 1.6)) * 4) / 4;
    if (size) stamp(`sparkle ${size}`, [-12, -12, 24, 24], () => {
      ctx.scale(size, size); shape('#fffbe0', [[0, -11], [2.5, -2.5], [11, 0], [2.5, 2.5], [0, 11], [-2.5, 2.5], [-11, 0], [-2.5, -2.5]]);
    }, x + dx, y + dy);
  });
  text(WORDS.golden.label, Math.min(VIEW.width - 62, x), y - 56, 21, '#ffe14d'); // read before the dish is all in sight
}

function drawDishes() {
  const top = PLATE_Y + climb - game.height, hoverY = top - HOVER;
  const aimed = game.press && game.press.dish && game.time - game.press.at < TUNING.tapSeconds ? game.press.dish : null;
  if (!game.over) { // where the top of the pile is now
    stamp('arrow', [-12, -8, 24, 20], () => { shape(INK, [[-11, -6], [11, -6], [0, 10]]); shape('#ffffff', [[-7, -4], [7, -4], [0, 6]]); }, pileX(game.height), top - 46);
  }
  for (const dish of game.dishes) {
    const x = 180 + dish.x;
    ctx.globalAlpha = Math.max(0, Math.min(1, (262 - Math.abs(dish.x)) / 24)); // only seen where the screen is wider than the view
    if (dish.golden) drawGoldenTray(x, hoverY, dish === aimed);
    else stamp(`tray ${dish === aimed}`, [-56, -8, 112, 20], () => { oval(0, 3, 54, 7, dish === aimed ? '#ffd23f' : '#9fb0c8'); oval(0, 1, 50, 5, '#eef3fa'); }, x, hoverY);
    stampDish(dish.kind, x, hoverY);
    ctx.globalAlpha = 1;
    if (dish.golden && dish.x > -TUNING.reach) drawGoldenShine(x, hoverY); // gone past: too late
  }
  for (const falling of game.falling) {
    const t = 1 - Math.max(0, falling.landsAt - game.time) / TUNING.fallSeconds;
    stampDish(falling.kind, 180 + falling.x, hoverY + HOVER * t * t);
  }
}

const RING = { radius: 21, width: 9, redSeconds: .3 };
// Fills during the warning. Full = beam, red for the last moment.
function drawWarningRing(x, y) {
  const beam = game.camera.phase === 'beam', { seconds, share } = Rules.warningLeft(game);
  const urgent = beam || seconds < RING.redSeconds;
  const ring = (radius, width, color, part = 1) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part); ctx.stroke();
  };
  ring(RING.radius, RING.width + 5, INK); ring(RING.radius, RING.width, '#fff8e8');
  ring(RING.radius, RING.width, urgent ? '#ff2b2b' : '#ff9d1e', beam ? 1 : 1 - share);
}
function drawCameraman() {
  if (cameramanIn < .01) return;
  const side = game.camera.side, x = 180 + side * (242 - cameramanIn * 112), y = 238;
  if (game.camera.phase === 'beam' && !game.over) {
    ctx.globalAlpha = game.press ? .3 : .5;
    shape('#fff6b0', [[x - side * 46, y + 2], [180 - side * 100, 440], [180 - side * 100, 740], [180 + side * 90, 740]]);
    ctx.globalAlpha = 1;
  }
  const lit = game.camera.phase === 'beam' || game.camera.phase === 'warning' && Math.sin(clock * 26) > 0;
  stamp(`cameraman ${side} ${lit}`, [-52, -52, 104, 148], () => { ctx.scale(side, 1); paintCameraman(lit); }, x, y);
  if (game.camera.phase !== 'away' && !game.over) drawWarningRing(x + side * LAMP.x, y + LAMP.y);
}

const stampFace = (mood, x, y) => stamp(`face ${mood}`, [-48, -48, 96, 96], () => paintFace(mood), x, y);

function drawSweat(x, y) {
  for (const [side, start] of [[-1, 0], [1, .5]]) {
    const t = (clock * 1.6 + start) % 1;
    stamp('sweat', [-8, -12, 16, 22], () => {
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.quadraticCurveTo(7, 1, 0, 6); ctx.quadraticCurveTo(-7, 1, 0, -9);
      ctx.fillStyle = '#6fc8ff'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    }, x + side * 28, y - 14 + t * 30);
  }
}

function drawHud() {
  text(formatScore(game.score), 16, 32, 34, '#fff', 'left');
  text(fillWords(WORDS.playing.dishes, { n: game.pile.length }), 16, 62, 15, '#fff', 'left');
  for (let i = 0; i < TUNING.strikes; i++) {
    const full = i < game.strikesLeft;
    stamp(`heart ${full}`, [-18, -18, 36, 34], () => {
      ctx.beginPath(); ctx.moveTo(0, 11); ctx.bezierCurveTo(-22, -4, -10, -18, 0, -7); ctx.bezierCurveTo(10, -18, 22, -4, 0, 11);
      ctx.fillStyle = full ? '#ff4d5e' : 'rgba(74,38,64,.35)'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
    }, 276 + i * 32, 32);
  }
  const watched = game.camera.phase !== 'away', calm = !!game.press;
  stampFace(flash > .15 ? 'shock' : calm ? 'calm' : 'hungry', 58, 680);
  if (leaning()) drawSweat(58, 680);
  const filmed = game.camera.phase === 'beam' && game.camera.struck; // too late to hold
  const urgent = watched && !calm && !filmed;
  const hint = calm ? WORDS.playing.smile : urgent ? WORDS.playing.hold : game.time < 7 ? WORDS.playing.tap : '';
  if (Rules.canGrabGolden(game)) text(WORDS.playing.grab, 114, 690, 32, '#ffe14d', 'left');
  else if (hint) text(hint, 114, 690, urgent ? 32 : 22, urgent && Math.sin(clock * 20) > 0 ? '#ffe14d' : '#fff', 'left');
  if (leaning()) {
    text(WORDS.lean.warning, 180, 190, 26, Math.sin(clock * 20) > 0 ? '#ff6b6b' : '#fff');
  }
  if (leanHint && clock < leanHint.until && !game.over) text(leanHint.message, 180, 218, 18, '#fff');
  if (banner && clock < banner.until) text(banner.message, 180, 150, 28, banner.color);
  if (note && clock < note.until) text(note.message, 180, 112, 22, note.color);
}

function drawEffects() {
  tumbling = tumbling.filter(d => clock - d.at < 1.5);
  for (const d of tumbling) {
    const t = clock - d.at;
    stampDish(d.kind, d.x + d.vx * t, d.y + d.vy * t + 620 * t * t, Math.round(d.spin * t / .24) * .24 % 6.24);
  }
  ripples = ripples.filter(r => clock - r.at < .3);
  for (const r of ripples) {
    const t = (clock - r.at) / .3;
    ctx.strokeStyle = `rgba(255,255,255,${1 - t})`; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(r.x, r.y, 14 + t * 28, 0, 7); ctx.stroke();
  }
  floats = floats.filter(f => clock - f.at < .8);
  for (const f of floats) {
    const t = (clock - f.at) / .8;
    ctx.globalAlpha = 1 - t * t; text(f.message, f.x, f.y - t * 40, f.size, f.color); ctx.globalAlpha = 1;
  }
  if (flash > .02) { ctx.globalAlpha = Math.min(1, flash); coverScreen('#ffffff'); ctx.globalAlpha = 1; }
}

// Over a round that stands still: dark while it is paused, lighter in the moment before it goes on.
function drawPauseCover(isPaused) {
  coverScreen(isPaused ? 'rgba(30,16,40,.6)' : 'rgba(30,16,40,.25)');
  text(isPaused ? WORDS.playing.paused : WORDS.playing.resuming, 180, 340, 34, '#ffe14d');
}

// ----- pictures inside the start and result screens -----
// Sizes a small canvas to its place on the page, then paints on it in the units of the game.
function paintOn(picture, width, height, paint) {
  const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1), box = picture.getBoundingClientRect();
  picture.width = Math.max(1, Math.round(box.width * ratio)); picture.height = Math.max(1, Math.round(box.height * ratio));
  const before = ctx, scale = Math.min(picture.width / width, picture.height / height);
  ctx = picture.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, picture.width / 2, picture.height);
  paint(picture.width / scale, picture.height / scale);
  ctx = before;
}
function paintDish(kind, x, y, tilt = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); PAINT_DISH[kind](); ctx.restore();
}
function paintPlate(x, y) { oval(x, y + 4, 70, 12, '#cfd6e6'); oval(x, y + 1, 70, 11, '#ffffff'); oval(x, y, 50, 6, '#e4e9f4'); }

const EXAMPLE_PILE = [['nasi', 0, 0], ['rendang', 5, .06], ['zuppa', -5, -.06], ['kerupuk', 3, .1]];
function paintExamplePile() {
  paintPlate(0, -18);
  EXAMPLE_PILE.reduce((y, [kind, x, tilt]) => { paintDish(kind, x, y, tilt); return y - TUNING.dishes[kind].height; }, -18);
}
function paintSmile() { ctx.translate(0, -52); paintFace('calm'); }

// The whole pile of a finished round, as tall as its place allows, with half the lean so that it stays in its frame.
function paintFinishedPile(finished, wide, high) {
  const lean = finished.lean * .5, settled = settledPile(finished.pile);
  const places = finished.pile.map((item, i) => placeOnPile(item.bottom, settled[i], lean)), xs = places.map(place => place.x);
  const left = Math.min(-70, ...xs.map(x => x - 52)), right = Math.max(70, ...xs.map(x => x + 52));
  const scale = Math.min(1, (high - 12) / (finished.height + 50), (wide - 8) / (right - left));
  ctx.scale(scale, scale); ctx.translate(-(left + right) / 2, -20);
  ctx.save(); ctx.rotate(lean); paintPlate(0, 0); ctx.restore();
  finished.pile.forEach((item, i) => paintDish(item.kind, places[i].x, places[i].y, item.tilt + places[i].angle));
}
