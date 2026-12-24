'use strict';
// Draws a round.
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

const pileX = height => 180 + game.lean * Rules.lever(height);
// The spill is seen coming: from the warning on the dishes jiggle, over the limit the whole pile shakes and the rim flashes.
const leaning = () => !game.over && game.strain > TUNING.leanWarnFrom;
const tipping = () => !game.over && game.tipping > 0;
const pileShake = () => tipping() ? Math.sin(clock * 55) * 4 : 0;
const dishJiggle = i => leaning() ? Math.sin(clock * 38 + i * 2.1) * 1.4 : 0;

function drawPile() {
  const base = PLATE_Y + climb;
  if (base < viewBottom() + 30) {
    stamp('plate', [-72, -10, 144, 44], () => {
      roundRect(-16, 6, 32, 26, 10, '#e0a070'); oval(0, 4, 70, 12, '#cfd6e6'); oval(0, 1, 70, 11, '#ffffff'); oval(0, 0, 50, 6, '#e4e9f4');
    }, 180, base);
    if (tipping() && Math.sin(clock * 30) > 0) {
      stamp('red rim', [-80, -18, 160, 42], () => { ctx.strokeStyle = '#ff2b2b'; ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(0, 2, 72, 13, 0, 0, 7); ctx.stroke(); }, 180, base);
    }
  }
  if (mode === 'play' && game.endReason === 'toppled') return; // the dishes are flying now
  const settled = settledPile(game.pile);
  for (const [i, item] of game.pile.entries()) {
    const y = base - item.bottom;
    if (y > viewBottom() + 40) continue;
    const fresh = Math.max(0, 1 - (game.time - item.landedAt) / .15), x = settled[i] + (item.x - settled[i]) * fresh;
    stampDish(item.kind, pileX(item.bottom) + x + pileShake() + dishJiggle(i), y + fresh * 4, item.tilt + game.lean * Math.exp(-item.bottom / TUNING.leverHeight));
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
  const left = Math.max(viewLeft(), 0) + 62, right = Math.min(viewLeft() + viewWide(), 360) - 62;
  text(WORDS.golden.label, Math.max(left, Math.min(right, x)), y - 56, 21, '#ffe14d');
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
    if (dish.golden) drawGoldenShine(x, hoverY);
  }
  for (const falling of game.falling) {
    const t = 1 - Math.max(0, falling.landsAt - game.time) / TUNING.fallSeconds;
    stampDish(falling.kind, 180 + falling.x, hoverY + HOVER * t * t);
  }
}

const LAMP = { x: -10, y: -36 }, RING = { radius: 21, width: 9, redSeconds: .3 };
function paintCameraman(lit) { // looks left; drawn at the right edge
  roundRect(-6, 20, 52, 74, 14, '#2f3550'); circle(22, 0, 21, '#e8b58c');
  ctx.fillStyle = '#2a2230'; ctx.beginPath(); ctx.arc(22, -4, 22, Math.PI, 0); ctx.fill();
  roundRect(-30, -10, 48, 32, 6, '#20232e'); roundRect(-46, -4, 18, 20, 4, '#3d4355'); circle(-42, 6, 7, '#8fd0ff');
  roundRect(LAMP.x - 3, -24, 6, 16, 2, '#20232e'); // the lamp stands on the camera, free of the head
  circle(LAMP.x, LAMP.y, 9, lit ? '#ff2b2b' : '#6b1f26'); if (lit) circle(LAMP.x - 2, LAMP.y - 3, 3, '#ffd0d0');
}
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

function paintFace(mood) {
  circle(0, 0, 47, INK); circle(0, 0, 43, mood === 'calm' ? '#a8e6c5' : mood === 'shock' ? '#ff9d9d' : '#ffe0a3');
  circle(0, 4, 30, '#f0b88c');
  ctx.fillStyle = '#2a1b2b'; ctx.beginPath(); ctx.arc(0, -2, 31, Math.PI, 0); ctx.fill(); oval(0, -6, 24, 9, '#f0b88c');
  shape('#2a1b2b', [[-20, -20], [20, -20], [23, -34], [-23, -34]]); // peci
  if (mood === 'calm') {
    curve([-17, 4, -11, -3, -5, 4], INK, 3); curve([5, 4, 11, -3, 17, 4], INK, 3); curve([-14, 14, 0, 29, 14, 14], INK, 3.5);
    circle(-20, 13, 5, '#f58f8f'); circle(20, 13, 5, '#f58f8f');
  } else if (mood === 'shock') {
    for (const x of [-11, 11]) { circle(x, 3, 8, '#fff'); circle(x, 3, 3, INK); } oval(0, 21, 7, 9, INK);
  } else {
    for (const x of [-11, 11]) { circle(x, 2, 7, '#fff'); circle(x, -1, 4, INK); }
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 13, 12, 0, Math.PI); ctx.fill(); oval(4, 23, 6, 6, '#ff6f7d');
  }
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
  text(game.score, 16, 32, 34, '#fff', 'left');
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
  const urgent = watched && !calm && !game.camera.struck;
  const hint = calm ? WORDS.playing.smile : urgent ? WORDS.playing.hold : game.time < 7 ? WORDS.playing.tap : '';
  if (hint) text(hint, 114, 690, urgent ? 32 : 22, urgent && Math.sin(clock * 20) > 0 ? '#ffe14d' : '#fff', 'left');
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

const BUTTON = { x: 80, y: 520, width: 200, height: 68 };
function drawButton(label) {
  const push = pressedButton ? 4 : 0;
  roundRect(BUTTON.x, BUTTON.y + 6, BUTTON.width, BUTTON.height, 20, '#b8431c');
  roundRect(BUTTON.x, BUTTON.y + push, BUTTON.width, BUTTON.height, 20, '#ff7a3d');
  text(label, 180, BUTTON.y + 35 + push, 28, '#fff', 'center', '#b8431c');
}
function drawStart() {
  coverScreen('rgba(74,38,64,.45)');
  text('Piring', 180, 130, 58, '#ffe14d'); text('Kondangan', 180, 194, 58, '#ffe14d');
  ['nasi', 'rendang', 'zuppa', 'kerupuk'].reduce((y, kind, i) => { stampDish(kind, 100 + [0, 5, -6, 4][i], y, [0, .08, -.08, .12][i]); return y - TUNING.dishes[kind].height; }, 372);
  oval(100, 374, 52, 8, '#ffffff');
  stampFace('calm', 260, 330);
  text('Ketuk: ambil', 100, 408, 20); text('Tahan: senyum', 260, 408, 20);
  text('Tumpuk lauk, senyum pas ada kamera!', 180, 462, 17);
  drawButton('Main');
}
function drawEnd() {
  coverScreen('rgba(74,38,64,.55)');
  roundRect(24, 76, 312, 534, 24, '#fff8e8');
  text({ toppled: 'Yah, tumpah semua!', caught: 'Ketahuan terus!', party: 'Pestanya bubar, kenyang!' }[game.endReason], 180, 108, 21, INK, 'center', null);
  text(game.score, 132, 172, 54, '#ff7a3d', 'center', null);
  const words = TITLES.filter(([minimum]) => game.score >= minimum).pop()[1].split(' '), half = Math.ceil(words.length / 2);
  text(words.slice(0, half).join(' '), 132, 232, 22, '#c23a5b', 'center', null);
  text(words.slice(half).join(' '), 132, 260, 22, '#c23a5b', 'center', null);
  const line = (label, value, y) => { text(label, 132, y, 17, INK, 'center', null); text(value, 132, y + 28, 24, INK, 'center', null); };
  line('Lauk di piring', game.pile.length, 326);
  line('Ketahuan kamera', `${game.caught} kali`, 404);
  // the whole pile, as tall as the card allows
  roundRect(228, 134, 90, 366, 14, '#f9dcc0');
  const scale = Math.min(.62, 340 / (game.height + 24));
  ctx.save(); ctx.beginPath(); ctx.rect(228, 134, 90, 366); ctx.clip(); ctx.translate(273, 488); ctx.scale(scale, scale);
  ctx.translate(-game.lean * Rules.lever(game.height) * .25, 0); // a leaning pile stays in the middle of its frame
  oval(0, 2, 58, 9, '#ffffff');
  for (const item of game.pile) stampDish(item.kind, game.lean * Rules.lever(item.bottom) * .5 + item.x, -item.bottom, item.tilt + game.lean * Math.exp(-item.bottom / TUNING.leverHeight));
  ctx.restore();
  drawButton('Main lagi');
}
