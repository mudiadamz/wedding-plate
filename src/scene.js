'use strict';
// Draws a round as it is now: the wall, the pile, the passing dishes, the cameraman and the words over them.
const PLATE_Y = 585, PILE_TOP_Y = 430; // the view climbs so that the top of the pile stays near PILE_TOP_Y
const HOVER = 100;                      // dishes pass this far above the pile
const WALL = [ // [pile height, top color, bottom color]: higher and higher above the party
  [0, '#f3b377', '#fbe3b0'], [350, '#f2a7a0', '#fbd9b8'], [700, '#7f6fc0', '#f0a9b4'], [1100, '#1f2a5c', '#6a5bb0'],
];

// Lines on the wall that say how high the pile is: heightLine() in results.js, without end. The result shows the next above a small plate.
const stampLandmark = (i, x, y) => stamp(`landmark ${Math.min(i, ART.LADDER_PICTURES.length)}`, ART.LANDMARK_BOX, () => ART.landmark(ctx, i), x, y);

let mode = 'start';          // start | play | end
let game = Rules.createGame(1);
let clock = 0, climb = 0, cameramanIn = 0, flash = 0;
let floats = [], ripples = [], tumbling = [], banner = null, note = null, leanHint = null, goldenExplained = false;

// ----- the scene -----
const WALL_BANDS = 64; // plain stripes: the eye sees a gradient, the phone fills them at once
let wallKey = -1, wallColors = [];
function drawSky() {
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

}

// The party at the bottom of the climb: it sinks a little and fades as the pile rises above it.
const PARTY = { fadeFrom: 40, goneAt: 420, sink: .25 };
function drawParty() {
  const shown = 1 - Math.max(0, Math.min(1, (climb - PARTY.fadeFrom) / (PARTY.goneAt - PARTY.fadeFrom)));
  if (shown < 1) drawSky();
  if (!shown) return;
  const extra = Math.ceil(PARTY.goneAt * PARTY.sink), box = [viewLeft(), viewTop() - extra, viewWide(), viewBottom() - viewTop() + extra];
  ctx.globalAlpha = shown;
  const hasCouple = mode !== 'start'; // there the words and the button would lie over their faces
  stamp(`party ${hasCouple}`, box, () => { ART.wall(ctx, ...box); if (hasCouple) ART.pelaminan(ctx); }, 0, climb * PARTY.sink);
  ctx.globalAlpha = 1;
}

// Everything behind the balloons, kept as one opaque picture of the whole screen until the climb changes: copying that is
// far cheaper for a slow phone than laying a see-through wall over the sky in every frame.
const backdrop = document.createElement('canvas'), backdropContext = backdrop.getContext('2d', { alpha: false });
let backdropKey = '';
function drawBackdrop() {
  const key = `${mode === 'start'} ${Math.round(climb)} ${canvas.width} ${canvas.height}`;
  if (key !== backdropKey) {
    backdropKey = key;
    if (backdrop.width !== canvas.width || backdrop.height !== canvas.height) { backdrop.width = canvas.width; backdrop.height = canvas.height; }
    const before = ctx;
    ctx = backdropContext; ctx.setTransform(before.getTransform()); drawParty();
    ctx = before;
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(backdrop, 0, 0); ctx.restore();
}

// In 3D the wall, the table, the pile, the dishes and the cameraman are World3D's; this canvas keeps only the words over them.
const in3d = () => typeof World3D !== 'undefined' && World3D.ready;
function drawWall() {
  if (in3d()) World3D.render(); // on a phone too slow for it this ends 3D, and the same frame goes on flat
  if (in3d()) {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.restore();
    return;
  }
  drawBackdrop();
  const slide = game.travelled * .35, rise = climb * .6;
  for (let i = 0; i < 9; i++) { // balloons, then stars, as the pile climbs
    const y = -70 - i * 95 + rise, x = ((i * 137 - slide) % 440 + 440) % 440 - 40;
    if (y < -60 || y > 800) continue;
    if (i < 4) stamp(`balloon ${i % 3}`, [-20, -26, 40, 84], () => { curve([0, 22, 6, 40, 0, 56], '#ffffff', 1.5); oval(0, 0, 17, 22, INK); oval(0, 0, 15, 20, ['#ff8fa3', '#8fd3c8', '#ffd166'][i % 3]); oval(-6, -8, 4, 6, 'rgba(255,255,255,.6)'); }, x, y);
    else stamp('star', [-12, -12, 24, 24], () => shape('#fff3b0', [[0, -11], [3, -3], [11, 0], [3, 3], [0, 11], [-3, 3], [-11, 0], [-3, -3]]), x, y);
  }
  const tableY = PLATE_Y + 26 + climb;
  if (tableY < viewBottom()) {
    const left = viewLeft(), wide = viewWide() + ART.TABLE_REPEAT, high = viewBottom() - PLATE_Y - 26;
    stamp('table', [left, -2, wide, high + 2], () => ART.table(ctx, left, wide, high), -(game.travelled % ART.TABLE_REPEAT), tableY);
  }
}

const HINTS_END = 252; // above this the banner, the lean warning and its hint have the screen
// The heights, kept to the left edge so that the middle stays the food's: a short tick for each, gold once passed, with its
// landmark beside it. The next one to reach is named at the top (drawHudPictures), always, however far; reaching one is told
// by the note in the middle (sayGolden), with its landmark.
const isNoted = i => !!note && clock < note.until && note.landmark === i;
function drawHeightLines() {
  const next = linesPassed(game.height);
  for (let i = Math.max(0, next - 8); i <= next; i++) {
    const { height } = heightLine(i), y = PLATE_Y + climb - height, passed = i < next;
    if (y < HINTS_END || y > 610) continue; // clear of the hints and of the face
    const left = Math.max(viewLeft(), -2); // the edge of the screen, or of the column on a wide one
    stamp(`height tick ${passed}`, [0, -4, 30, 8], () => dashedLine(0, 22, 0, passed ? '#f5d79a' : '#ffffff', 1, 'rgba(42,16,32,.95)'), left, y); // a dark edge: the hall is white
    if (nearRivalTag(y - 10)) continue; // the other guest's face is there
    if (!passed || isNoted(i)) continue; // its picture is at the top now, by the next height or by the note
    ctx.save(); ctx.globalAlpha = .8; // its picture beside it, standing on the tick
    stamp(`tick landmark ${Math.min(i, ART.LADDER_PICTURES.length)}`, ART.LANDMARK_BOX.map(v => v * .58), () => { ctx.scale(.58, .58); ART.landmark(ctx, i); }, left + 34, y - 8);
    ctx.restore();
  }
}
function dashedLine(from, to, y, color, unit, edge = 'rgba(42,16,32,.45)') {
  ctx.lineCap = 'butt';
  for (const [paint, width] of [[edge, 5], [color, 2.5]]) {
    ctx.strokeStyle = paint; ctx.lineWidth = width * unit; ctx.setLineDash([12 * unit, 8 * unit]);
    ctx.beginPath(); ctx.moveTo(from, y); ctx.lineTo(to, y); ctx.stroke();
  }
  ctx.setLineDash([]);
}

// Where the dishes of the pile are drawn, sideways. The rules only count weight; here a dish that landed past the edge
// of the one below slides back until its middle is held, so nothing hangs in the air.
const REST_HALF_WIDTH = { kerupuk: 34, nasi: 26, sate: 38, bakso: 24, rendang: 26, ayam: 26, telur: 22, mie: 28, pete: 24, martabak: 30, escampur: 18,
  mendoan: 34, lumpia: 34, siomay: 26, kambing: 28, ikan: 34, klepon: 21, onde: 22, gado: 27, ketupat: 25, udang: 24, lapis: 28, pempek: 28, dawet: 16 };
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
  if (in3d()) return;
  const base = PLATE_Y + climb;
  if (base < viewBottom() + 30) {
    const down = Math.ceil(viewBottom() - PLATE_Y);
    stamp('arm', [-38, 8, 80, down], () => ART.arm(ctx, down), 180, base);
    stampTurned('plate', ART.PLATE_BOX, game.lean, () => { ART.plate(ctx); ART.fingers(ctx); }, 180, base);
    if (tipping() && Math.sin(clock * 30) > 0) {
      stampTurned('red rim', [-84, -18, 168, 40], game.lean, () => { ctx.strokeStyle = '#ff2b2b'; ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(0, 3, 77, 14, 0, 0, 7); ctx.stroke(); }, 180, base);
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
function drawGoldenShine(x, y) {
  [[-60, -18, 8], [58, -23, 10], [44, 16, 6], [-40, -40, 7]].forEach(([dx, dy, radius], i) => {
    const size = Math.round((.35 + Math.abs(Math.sin(clock * 5 + i * 1.6)) * .85) * radius);
    stamp(`sparkle ${size}`, ART.SPARKLE_BOX, () => ART.sparkle(ctx, size), x + dx, y + dy);
  });
  text(WORDS.golden.label, Math.min(VIEW.width - 62, x), y - 56, 21, '#f5d79a'); // read before the dish is all in sight
}

// The game is played in its column, VIEW.width wide, whatever the width of the screen (the party behind fills the rest): a dish
// passing is seen from just outside it, and fades in and out there.
const COLUMN_FADE = { edge: 204, over: 28 };
const dishShown = dish => Math.max(0, Math.min(1, (COLUMN_FADE.edge - Math.abs(dish.x)) / COLUMN_FADE.over));
function drawDishes() {
  const top = PLATE_Y + climb - game.height, hoverY = top - HOVER;
  const aimed = Rules.dishToTake(game);
  if (in3d()) { // the trays and dishes are 3D; the sparkle and the word of the last portion stay
    for (const dish of game.dishes) if (dish.golden && dish.x > -TUNING.reach) drawGoldenShine(180 + dish.x, hoverY);
    return;
  }
  for (const dish of game.dishes) {
    const x = 180 + dish.x;
    ctx.globalAlpha = dishShown(dish); // on a wide screen, the dishes come in and go out at the edges of the column
    if (dish.golden) stamp(`golden tray ${dish === aimed}`, ART.GOLD_BOX, () => ART.goldTray(ctx, dish === aimed), x, hoverY);
    else stamp(`tray ${dish === aimed}`, ART.TRAY_BOX, () => ART.tray(ctx, dish === aimed), x, hoverY);
    stampDish(dish.kind, x, hoverY);
    ctx.globalAlpha = 1;
    if (dish.golden && dish.x > -TUNING.reach) drawGoldenShine(x, hoverY); // gone past: too late
  }
  for (const falling of game.falling) {
    const t = 1 - Math.max(0, falling.landsAt - game.time) / TUNING.fallSeconds;
    stampDish(falling.kind, 180 + falling.x, hoverY + HOVER * t * t);
  }
}

const RING = { steps: 24, redSeconds: .3 };
// The lamp blinks while its ring fills during the warning. Full = beam, red for the last moment.
function drawLamp(x, y, lit) {
  const beam = game.camera.phase === 'beam', { seconds, share } = Rules.warningLeft(game);
  const step = beam ? RING.steps : game.camera.phase === 'warning' ? Math.floor((1 - share) * RING.steps) : 0;
  const urgent = beam || game.camera.phase === 'warning' && seconds < RING.redSeconds;
  stamp(`lamp ${step} ${urgent} ${lit}`, ART.LAMP_BOX, () => ART.lamp(ctx, { warn: step / RING.steps, urgent, lit }), x, y);
}
const CAMERAMAN_Y = 238;
const cameramanX = () => 180 + game.camera.side * (242 - cameramanIn * 112);
// Behind the pile, so that the dishes keep their colors. The wall is light already: the party goes darker around the beam.
function drawBeam() {
  if (game.camera.phase !== 'beam' || game.over || in3d()) return;
  const side = game.camera.side, x = cameramanX() - side * 45, low = viewBottom();
  coverScreen(game.press ? 'rgba(42,16,32,.25)' : 'rgba(42,16,32,.45)');
  ctx.globalAlpha = game.press ? .6 : .85;
  shape('#fff9c4', [[x, CAMERAMAN_Y - 10], [180 - side * 130, 420], [180 - side * 130, low], [180 + side * 100, low], [x, CAMERAMAN_Y + 16]]);
  ctx.globalAlpha = 1;
}
function drawCameraman() {
  if (cameramanIn < .01) return;
  if (in3d()) { // only the ring round his lamp, where the 3D lamp is seen
    const lamp = World3D.lampView(), lit = game.camera.phase === 'beam' || game.camera.phase === 'warning' && Math.sin(clock * 26) > 0;
    if (lamp) drawLamp(lamp.x, Math.max(40, lamp.y - 34), lit);
    return;
  }
  const side = game.camera.side, x = cameramanX(), y = CAMERAMAN_Y;
  const lit = game.camera.phase === 'beam' || game.camera.phase === 'warning' && Math.sin(clock * 26) > 0;
  const box = side > 0 ? ART.CAMERA_BOX : [-ART.CAMERA_BOX[0] - ART.CAMERA_BOX[2], ...ART.CAMERA_BOX.slice(1)];
  stamp(`cameraman ${side}`, box, () => { ctx.scale(side, 1); ART.cameraman(ctx); }, x, y);
  drawLamp(x + side * ART.LAMP.x, y + ART.LAMP.y, lit);
}

let look = 'cowok'; // the guest the player chose: one of ART.CHOICES
let playerName = 'tamu'; // the name the player goes by, filled in for them until they write their own

// ----- the other guest, beside the player: its pile stands on the left, a step behind, its top as high on the screen as its
// height says, so that the lines of the ladder measure both. World3D draws it in 3D; here its face and what it says; its name is at the top.
const RIVAL = { x: 30, depth: 60, size: 900 / (900 + 60) }; // in front of the buffet table, which begins 115 behind // size: how small it would look that far behind, without help
let rival = null, rivalSaid = null; // Rival.create(...) of this round; rivalSaid: { message, until }
const rivalTop = () => PLATE_Y + climb - rival.game.height;
const rivalTagY = () => Math.max(96, Math.min(600, rivalTop() - 30));
const nearRivalTag = y => !!rival && mode === 'play' && Math.abs(y - (rivalTagY() - 9)) < 26; // its face, and what it says above
function rivalMood() {
  const g = rival.game;
  if (g.endReason === 'toppled' || g.endReason === 'caught' || g.camera.phase === 'beam' && g.camera.struck) return 'shock';
  return g.press ? 'calm' : 'hungry';
}
function drawRival() {
  if (!rival || mode !== 'play') return;
  const y = rivalTagY(), mood = rivalMood();
  stamp(`rival face ${mood} ${rival.look}`, [-17, -17, 34, 34], () => { ctx.scale(.31, .31); ART.face(ctx, mood, rival.look); }, 20, y);
  if (rival.isLive) onlineDot(31, y + 11, 4.5); // a person who plays right now
  if (leanHint && clock < leanHint.until && y > 165 && y < 250) return; // its words would run under the hint that saves the plate
  if (rivalSaid && clock < rivalSaid.until) text(rivalSaid.message, 40, y - 19, 14, INK, 'left', '#ffffff');
}
// Drawn flat: smaller, as it would look a step behind, pressed towards its top so that the top stays true.
// A green dot on the other guest: they are here, now.
function onlineDot(x, y, r) {
  ctx.beginPath(); ctx.arc(x, y, r + 1.6, 0, Math.PI * 2); ctx.fillStyle = '#1c0a1c'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = '#31d158'; ctx.fill();
}
function drawRivalPile() {
  if (!rival || in3d()) return;
  const g = rival.game, k = RIVAL.size, top = rivalTop();
  ctx.save(); ctx.translate(RIVAL.x, top + g.height * k); ctx.scale(k, k);
  stampTurned('plate', ART.PLATE_BOX, g.lean, () => { ART.plate(ctx); ART.fingers(ctx); }, 0, 0);
  if (g.endReason !== 'toppled') {
    const settled = settledPile(g.pile);
    g.pile.forEach((item, i) => { const place = placeOnPile(item.bottom, settled[i], g.lean); stampDish(item.kind, place.x, place.y, item.tilt + place.angle); });
  }
  ctx.restore();
}
// The faces of a round are kept as sprites: those painted before the picture had come are thrown away when it has.
function loadFaces(...looks) {
  for (const who of looks) if (!ART.isFaceReady(who)) ART.loadFace(who).then(isThere => { if (isThere) { sprites.clear(); forgetStill(); } });
}
const ownFace = () => (ART.hasOwnPhoto() ? ART.OWN : look); // how the player looks to themself: their photo, or the guest. Others are told the guest
const stampFace = (mood, x, y) => stamp(`face ${mood} ${ownFace()}`, ART.FACE_BOX, () => ART.face(ctx, mood, ownFace()), x, y);

function drawSweat(x, y) {
  for (const [side, start] of [[-1, 0], [1, .5]]) {
    const t = (clock * 1.6 + start) % 1;
    stamp('sweat', [-8, -12, 16, 22], () => {
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.quadraticCurveTo(7, 1, 0, 6); ctx.quadraticCurveTo(-7, 1, 0, -9);
      ctx.fillStyle = '#6fc8ff'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    }, x + side * 28, y - 14 + t * 30);
  }
}

// The top of the screen: the player on the right (score, hearts, name), the other guest and the next height on the left.
// The player's face stands at the bottom, right of the middle, beside the arm; the hints are written left of it.
const HUD = { right: 344, left: 16, face: { x: 266, y: 690 }, hintX: 206 };
function drawHud() {
  text(formatScore(game.score), HUD.right, 32, 34, '#fff', 'right');
  text(fillWords(WORDS.playing.mine, { name: playerName, n: game.pile.length }), HUD.right, 88, 15, '#fff', 'right');
  if (rival) { // the race: the other guest's score on the left, gold while it leads
    const leads = rival.game.score > game.score;
    const badge = fillWords(WORDS.rival.badge, { name: rival.first, score: formatScore(rival.game.score) });
    text(badge, HUD.left, 30, Math.min(17, Math.floor(17 * 136 / textWidth(badge, 17))), leads ? '#f5d79a' : '#fff', 'left'); // up to the button in the middle
  }
  const watched = !game.over && game.camera.phase !== 'away', calm = !!game.press;
  const filmed = game.camera.phase === 'beam' && game.camera.struck; // too late to hold
  const urgent = watched && !calm && !filmed;
  const smiles = calm && (watched || !Rules.dishToTake(game)); // not yet while letting go still takes the dish
  const hint = smiles ? WORDS.playing.smile : urgent ? WORDS.playing.hold : !game.over && game.pile.length < 2 ? WORDS.playing.tap : '';
  if (Rules.canGrabGolden(game)) text(game.time < TUNING.dareFromSeconds ? WORDS.playing.grab : WORDS.playing.dare, HUD.hintX, HUD.face.y, 32, '#f5d79a', 'right');
  else if (hint) text(hint, HUD.hintX, HUD.face.y, urgent ? 32 : smiles ? 26 : 22, urgent && Math.sin(clock * 20) > 0 ? '#f5d79a' : smiles ? '#7dffb2' : '#fff', 'right');
  if (leaning()) {
    text(WORDS.lean.warning, 180, 190, 26, Math.sin(clock * 20) > 0 ? '#ff6b6b' : '#fff');
  }
  // How to save the plate: every time it leans and a second longer. Dishes come from the right, so a later tap places
  // further left. Silent under the camera, which says to hold, and until the cameraman has walked out of its way.
  if (leaning()) leanHint = { message: game.moment > 0 ? WORDS.lean.placeLeft : WORDS.lean.placeRight, until: clock + 1 };
  if (leanHint && clock < leanHint.until && !game.over && !watched && cameramanIn < .3) text(leanHint.message, 180, 220, 22, '#fff');
  if (banner && clock < banner.until) { // made smaller when it would not fit across
    const size = Math.min(28, Math.floor(28 * 336 / textWidth(banner.message, 28)));
    text(banner.message, 180, 150, size, banner.color);
  }
  if (note && clock < note.until && !game.over) {
    text(note.message, 180, 112, 22, note.color);
    if (note.landmark !== undefined) stampLandmark(note.landmark, 180 - textWidth(note.message, 22) / 2 - 22, 108);
  }
}

// What the top and the bottom of the screen show beside the words of drawHud: the hearts (and one breaking), the next height,
// and the player's face, which grows and shines while the player holds to smile.
let heartsShown = null, brokenHearts = [], hurtUntil = 0, smileGrow = 0, hudClock = 0;
const HEART_BREAK = { seconds: 1.1, hurt: .45 };
function drawHudPictures() {
  const dt = Math.min(.1, Math.max(0, clock - hudClock)); hudClock = clock;
  // a heart is lost: it swells, cracks and its halves fall; the others shake; the edges of the screen flush red
  if (heartsShown !== null && game.strikesLeft < heartsShown) {
    for (let i = game.strikesLeft; i < heartsShown; i++) brokenHearts.push({ i, at: clock });
    hurtUntil = clock + HEART_BREAK.hurt;
  }
  heartsShown = game.strikesLeft;
  brokenHearts = brokenHearts.filter(b => clock - b.at < HEART_BREAK.seconds);
  const heartX = i => HUD.right - 12 - (TUNING.strikes - 1 - i) * 30, heartY = 61, shake = clock < hurtUntil ? Math.sin(clock * 70) * 3 * (hurtUntil - clock) / HEART_BREAK.hurt : 0;
  for (let i = 0; i < TUNING.strikes; i++) {
    const full = i < game.strikesLeft, breaking = brokenHearts.find(b => b.i === i);
    if (breaking) { drawBreakingHeart(heartX(i), heartY, (clock - breaking.at) / HEART_BREAK.seconds); continue; }
    ctx.save(); ctx.translate(heartX(i) + (full ? shake : 0), heartY);
    if (full && game.strikesLeft === 1 && !game.over) { const beat = 1 + Math.max(0, Math.sin(clock * 9)) * .14; ctx.scale(beat, beat); } // the last one beats
    ctx.scale(.78, .78); stamp(`heart ${full}`, [-20, -20, 40, 38], () => ART.heart(ctx, full), 0, 0);
    ctx.restore();
  }
  if (clock < hurtUntil) { // red at the edges, fading
    const k = (hurtUntil - clock) / HEART_BREAK.hurt, w = viewWide(), h = viewBottom() - viewTop(), cx = viewLeft() + w / 2, cy = viewTop() + h / 2;
    const red = ctx.createRadialGradient(cx, cy, Math.min(w, h) * .35, cx, cy, Math.max(w, h) * .7);
    red.addColorStop(0, 'rgba(255,40,60,0)'); red.addColorStop(1, `rgba(255,40,60,${.55 * k})`);
    ctx.fillStyle = red; ctx.fillRect(viewLeft(), viewTop(), w, h);
  }
  // the next height, always one more to reach: its picture and name, made smaller when long
  const next = heightLine(linesPassed(game.height)), words = fillWords(WORDS.playing.next, { height: next.word });
  const size = Math.min(13, 13 * 196 / textWidth(words, 13));
  stamp(`small landmark ${Math.min(next.i, ART.LADDER_PICTURES.length)}`, ART.LANDMARK_BOX.map(v => v * .62), () => { ctx.scale(.62, .62); ART.landmark(ctx, next.i); }, HUD.left + 8, 58);
  text(words, HUD.left + 22, 58, Math.round(size * 2) / 2, '#f5d79a', 'left');
  // the face: bigger, raised and shining while holding to smile
  const calm = !!game.press && !game.over, mood = flash > .15 ? 'shock' : calm ? 'calm' : 'hungry';
  smileGrow += ((calm ? 1 : 0) - smileGrow) * Math.min(1, dt * (calm ? 14 : 8));
  const { x, y } = HUD.face, grow = 1 + .32 * smileGrow + (calm ? Math.sin(clock * 7) * .025 : 0), lift = -16 * smileGrow;
  if (smileGrow > .02) {
    const glow = ctx.createRadialGradient(x, y + lift, 30 * grow, x, y + lift, 78 * grow);
    glow.addColorStop(0, `rgba(125,255,178,${.55 * smileGrow})`); glow.addColorStop(1, 'rgba(125,255,178,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y + lift, 78 * grow, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save(); ctx.translate(x, y + lift); ctx.scale(grow, grow); stampFace(mood, 0, 0); ctx.restore();
  if (smileGrow > .3) for (let k = 0; k < 5; k++) { // sparkles going round the face
    const a = clock * 1.6 + k * Math.PI * 2 / 5, r = 60 * grow, twinkle = .5 + .5 * Math.sin(clock * 9 + k * 2);
    ctx.save(); ctx.globalAlpha = smileGrow * (.4 + .6 * twinkle); ctx.translate(x + Math.cos(a) * r, y + lift + Math.sin(a) * r * .9); ctx.scale(.5 + .5 * twinkle, .5 + .5 * twinkle);
    stamp('sparkle', ART.SPARKLE_BOX, () => ART.sparkle(ctx), 0, 0); ctx.restore();
  }
  if (leaning()) drawSweat(x, y + lift);
}
function drawBreakingHeart(x, y, t) { // t: 0 to 1
  const pop = t < .18 ? 1 + Math.sin(t / .18 * Math.PI) * .45 : 1, fall = Math.max(0, t - .18) / .82;
  ctx.save(); ctx.globalAlpha = 1 - fall * fall;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(x + side * (fall * 22 + (t < .18 ? 0 : 1.5)), y + fall * fall * 46 - Math.sin(fall * Math.PI) * 10);
    ctx.rotate(side * fall * 1.1); ctx.scale(.78 * pop, .78 * pop);
    ctx.beginPath(); // its half, cut along a crack
    if (side < 0) { ctx.moveTo(-30, -30); ctx.lineTo(1, -30); ctx.lineTo(-3, -9); ctx.lineTo(3, -2); ctx.lineTo(-2, 5); ctx.lineTo(1, 30); ctx.lineTo(-30, 30); }
    else { ctx.moveTo(30, -30); ctx.lineTo(1, -30); ctx.lineTo(-3, -9); ctx.lineTo(3, -2); ctx.lineTo(-2, 5); ctx.lineTo(1, 30); ctx.lineTo(30, 30); }
    ctx.closePath(); ctx.clip();
    ART.heart(ctx, t < .18);
    ctx.restore();
  }
  ctx.restore();
}
function drawEffects() {
  tumbling = tumbling.filter(d => clock - d.at < 1.5);
  if (!in3d()) for (const d of tumbling) {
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
  text(isPaused ? WORDS.playing.paused : WORDS.playing.resuming, 180, 340, 34, '#f5d79a');
}

// ----- pictures inside the start and result screens -----
// Sizes a small canvas to its place on the page, then paints on it in the units of the game.
function paintOn(picture, width, height, paint, sharpest = MAX_PIXEL_RATIO) {
  picture.width = picture.height = 1; // or the size of the last painting stretches the place that is measured now
  const ratio = Math.min(sharpest, window.devicePixelRatio || 1), box = picture.getBoundingClientRect();
  picture.width = Math.max(1, Math.round(box.width * ratio)); picture.height = Math.max(1, Math.round(box.height * ratio));
  const before = ctx, scale = Math.min(picture.width / width, picture.height / height);
  ctx = picture.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, picture.width / 2, picture.height);
  paint(picture.width / scale, picture.height / scale);
  ctx = before;
}
// A guest's face, or the bot's. Its picture may still be on its way: then once more when it is there, unless the place shows another by then.
const FACE_PIXEL_RATIO = 3;
function paintFace(picture, mood, who) {
  const paint = () => paintOn(picture, 104, 104, () => { ctx.translate(0, -52); ART.face(ctx, mood, who); }, FACE_PIXEL_RATIO);
  picture.painted = `${mood} ${who}`;
  paint();
  if (!ART.isFaceReady(who)) ART.loadFace(who).then(isThere => { if (isThere && picture.painted === `${mood} ${who}`) paint(); });
}
function paintDish(kind, x, y, tilt = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); paintDishShape(kind); ctx.restore();
}

// The two hints of the start screen show what the thumb does. Neither the guest (the slider has the face) nor a pile (the 3D plate behind has one).
function paintTaking() { // one dish on its way down to an empty plate
  ctx.save(); ctx.translate(0, -22); ART.plate(ctx); ctx.restore();
  paintDish('ayam', 0, -50, -.08);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  for (const [x, from, to] of [[-20, -98, -88], [0, -106, -92], [20, -98, -88]]) { ctx.beginPath(); ctx.moveTo(x, from); ctx.lineTo(x, to); ctx.stroke(); }
}
function paintHolding() { ctx.translate(0, -52); ART.holding(ctx); }

// The empty room above a small plate says what to reach next; a full frame has none.
function paintNextHeights(reached, below, scale, wide, high) {
  const pixel = 120 / ctx.canvas.getBoundingClientRect().width, size = 12 * pixel; // 12 pixels on the page, whatever the frame
  let last = Infinity, shown = 0; // y of the last line drawn: the next is drawn only with room for its words
  for (let i = linesPassed(reached); shown < 2; i++) { // the next two, no more: something to reach, not a list
    const { height, word } = heightLine(i), y = -(height + below) * scale, [first, ...rest] = word.split(' ');
    if (y - 2.6 * size < -high) break;
    if (height <= reached + 20 / scale || last - y < 2.8 * size) continue;
    last = y; shown++;
    dashedLine(-wide / 2, wide / 2, y, '#ffffff', pixel);
    ART.words(ctx, first, 0, y - 1.75 * size, size, '#F2C14E', 'center', null); ART.words(ctx, rest.join(' '), 0, y - .75 * size, size, '#F2C14E', 'center', null);
  }
}

// The whole pile of a finished round, as tall as its place allows, with half the lean so that it stays in its frame.
function paintFinishedPile(finished, wide, high) {
  const lean = finished.lean * .5, settled = settledPile(finished.pile);
  const places = finished.pile.map((item, i) => placeOnPile(item.bottom, settled[i], lean)), xs = places.map(place => place.x);
  const left = Math.min(-80, ...xs.map(x => x - 56)), right = Math.max(80, ...xs.map(x => x + 56));
  const below = 22 + Math.abs(Math.sin(lean)) * 76; // the low side of the plate
  const scale = Math.min(1, (high - 12) / (finished.height + below + 30), (wide - 8) / (right - left));
  paintNextHeights(finished.height, below, scale, wide, high);
  ctx.scale(scale, scale); ctx.translate(-(left + right) / 2, -below);
  ctx.save(); ctx.rotate(lean); ART.plate(ctx); ctx.restore();
  finished.pile.forEach((item, i) => paintDish(item.kind, places[i].x, places[i].y, item.tilt + places[i].angle));
}
