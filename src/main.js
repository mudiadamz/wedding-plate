'use strict';
// The loop, the touch and the screens.
// ----- effects -----
function say(message, color = '#fff', seconds = 1.1) { banner = { message, color, until: clock + seconds }; }
function sayGolden(message) { note = { message, color: '#ffe14d', until: clock + 1.6 }; } // above the banner: both can be up at once
function rise(message, x, y, size, color) { floats.push({ message, x, y, size, color, at: clock }); }
function handleEvents() {
  const top = PLATE_Y + climb - game.height;
  for (const event of game.events.splice(0)) {
    if (event.type === 'landed') {
      rise(`+${event.points}`, 180 + event.x + 62, top - 10, event.centred ? 26 : 21, event.centred ? '#ffe14d' : '#fff');
      if (event.golden) sayGolden(WORDS.golden.landed);
      if (event.centred) rise(WORDS.playing.centred, 180 + event.x - 62, top - 10, 24, '#ffe14d');
    } else if (event.type === 'lost') {
      tumbling.push({ kind: event.kind, x: 180 + event.x, y: top, vx: event.side * 130, vy: -120, spin: event.side * 4, at: clock });
      rise(WORDS.playing.lost, 180, top - 30, 22, '#ffb3b3');
    } else if (event.type === 'empty') rise(WORDS.playing.empty, 180, top - 60, 20, '#fff');
    else if (event.type === 'warning') {
      say(WORDS.camera.coming, '#ffe14d', .9);
      if (navigator.vibrate) navigator.vibrate(30);
      if (event.golden && !goldenExplained) { goldenExplained = true; sayGolden(WORDS.golden.first); }
    }
    else if (event.type === 'caught') { flash = 1.1; say(WORDS.camera.caught, '#ff8c8c', 1.2); }
    else if (event.type === 'cameraGone' && !event.struck) say(WORDS.camera.safe, '#b8f5cf', .8);
    else if (event.type === 'firstLean') leanHint = { message: event.placeLeft ? WORDS.lean.placeLeft : WORDS.lean.placeRight, until: clock + 2.2 };
    else if (event.type === 'partyWarning') say(WORDS.ending.soon, '#ffc08a', 1.4);
    else if (event.type === 'over') {
      endedAt = clock;
      if (event.reason !== 'toppled') continue;
      say(WORDS.ending.spilled, '#ff8c8c', 2);
      const side = Math.sign(game.lean);
      for (const item of game.pile.slice(-22)) {
        tumbling.push({ kind: item.kind, x: pileX(item.bottom) + item.x, y: PLATE_Y + climb - item.bottom, at: clock,
          vx: side * (60 + Math.random() * 220), vy: -60 - Math.random() * 260, spin: side * (2 + Math.random() * 5) });
      }
    }
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min(FRAME.maxCatchUp, (now - lastFrame) / 1000 || 0));
  lastFrame = now; clock += dt;
  if (mode === 'play') {
    for (unspent += dt; unspent >= FRAME.step; unspent -= FRAME.step) Rules.step(game, FRAME.step);
    handleEvents();
    if (game.over && clock - endedAt > (game.endReason === 'toppled' ? 1.3 : .8)) mode = 'end';
  }
  if (mode !== 'play') { // these screens do not move: painted once, then left alone
    const picture = `${mode} ${pressedButton}`;
    if (picture === still) return;
    still = picture;
  } else still = '';
  climb += (Math.max(0, game.height - (PLATE_Y - PILE_TOP_Y)) - climb) * Math.min(1, dt * 5);
  cameramanIn += ((game.camera.phase === 'away' ? 0 : 1) - cameramanIn) * Math.min(1, dt * 9);
  flash = Math.max(0, flash - dt * 2);

  ctx.setTransform(camera.unit, 0, 0, camera.unit, camera.x * camera.ratio, camera.y * camera.ratio);
  drawWall();
  if (mode === 'start') return drawStart();
  if (mode === 'end') return drawEnd();
  drawPile(); drawCameraman(); drawDishes(); drawEffects(); drawHud();
}

// ----- touch -----
function toView(event) {
  const box = canvas.getBoundingClientRect();
  return { x: (event.clientX - box.left - camera.x) / camera.scale, y: (event.clientY - box.top - camera.y) / camera.scale };
}
const onButton = p => p.x > BUTTON.x - 10 && p.x < BUTTON.x + BUTTON.width + 10 && p.y > BUTTON.y - 10 && p.y < BUTTON.y + BUTTON.height + 16;
function startRound() {
  game = Rules.createGame(Date.now());
  mode = 'play'; climb = 0; cameramanIn = 0; flash = 0; unspent = 0; floats = []; tumbling = []; banner = null; note = null; goldenExplained = false; leanHint = null; touch = null;
}

canvas.addEventListener('pointerdown', event => {
  event.preventDefault();
  const point = toView(event);
  if (mode !== 'play') { pressedButton = onButton(point); return; }
  ripples.push({ x: point.x, y: point.y, at: clock });
  if (touch || game.over) return;
  canvas.setPointerCapture(event.pointerId);
  touch = { id: event.pointerId, at: event.timeStamp };
  Rules.press(game);
});
function lift(event) {
  if (pressedButton) {
    pressedButton = false;
    if (event.type === 'pointerup' && mode !== 'play' && onButton(toView(event))) startRound();
    return;
  }
  if (!touch || touch.id !== event.pointerId) return;
  Rules.release(game, (event.timeStamp - touch.at) / 1000, event.type === 'pointercancel');
  touch = null;
  if (mode === 'play') handleEvents();
}
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('contextmenu', event => event.preventDefault());
window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
