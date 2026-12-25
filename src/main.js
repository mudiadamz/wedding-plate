'use strict';
// The loop, the touch and the screens around a round.
// ----- effects -----
function say(message, color = '#fff', seconds = 1.1) { banner = { message, color, until: clock + seconds }; }
function sayGolden(message) { note = { message, color: '#ffe14d', until: clock + 1.6 }; } // above the banner: both can be up at once
function rise(message, x, y, size, color) { floats.push({ message, x, y, size, color, at: clock }); }
function handleEvents() {
  const top = PLATE_Y + climb - game.height;
  for (const event of game.events.splice(0)) {
    if (event.type === 'landed') {
      // One line on the right: the left belongs to the names of the heights.
      if (event.centred) rise(`+${event.points} ${WORDS.playing.centred}`, Math.min(VIEW.width - 58, 180 + event.x + 92), top - 10, 24, '#ffe14d');
      else rise(`+${event.points}`, 180 + event.x + 62, top - 10, 21, '#fff');
      const line = HEIGHT_LINES[linesPassed];
      if (line && game.height >= line.height) {
        linesPassed++;
        if (navigator.vibrate) navigator.vibrate(30);
        if (!note || clock >= note.until || note.message !== WORDS.golden.first) sayGolden(`${line.word}!`);
      } else if (event.golden) sayGolden(WORDS.golden.landed);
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

const STEP = 1 / 60, MAX_CATCH_UP = .25; // seconds; a slow phone runs more steps per frame, not a slower game
const END_PAUSE = { toppled: 1.3, caught: .8, party: .8 }; // seconds to see what happened, before the result
let lastFrame = 0, unspent = 0, endedAt = 0, touch = null;
// Every thumb on the page, oldest first: pointer id -> { at: when it went down, onlyHolds: put down while the round stood
// still, onCanvas }.
const thumbs = new Map();
let linesPassed = 0;         // of HEIGHT_LINES, in this round
let isStill = false;         // the wall behind the start and result screens is painted once
function forgetStill() { isStill = false; }

// Leaving the page pauses the round; a tap goes on. The rules and the effects wait RESUME_SECONDS more, so that a player
// who comes back under the camera has time to put the thumb down.
const RESUME_SECONDS = 1;
let paused = false, resumeIn = 0;
const standsStill = () => paused || resumeIn > 0;

function pauseRound() {
  if (mode !== 'play' || game.over || paused) return;
  if (touch) { Rules.release(game, null, true); touch = null; }
  paused = true; resumeIn = 0; isStill = false;
}
// Away from the page a lift can get lost: then a thumb must not count as down for ever.
function leavePage() { thumbs.clear(); pauseRound(); }
function resumeRound() { paused = false; resumeIn = RESUME_SECONDS; isStill = false; }

const climbFor = round => Math.max(0, round.height - (PLATE_Y - PILE_TOP_Y));
function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.max(0, Math.min(MAX_CATCH_UP, (now - lastFrame) / 1000 || 0)), dt = standsStill() ? 0 : elapsed;
  lastFrame = now; clock += dt;
  if (!paused) resumeIn = Math.max(0, resumeIn - elapsed);
  if (mode === 'play') {
    for (unspent += dt; unspent >= STEP; unspent -= STEP) Rules.step(game, STEP);
    handleEvents();
    if (game.over && clock - endedAt > END_PAUSE[game.endReason]) showResult();
  }
  if (mode === 'end') openResultWhenQuiet();
  if ((mode !== 'play' || paused) && isStill) return;
  climb += (climbFor(game) - climb) * Math.min(1, dt * 5);
  cameramanIn += ((game.camera.phase === 'away' ? 0 : 1) - cameramanIn) * Math.min(1, dt * 9);
  flash = Math.max(0, flash - dt * 2);

  ctx.setTransform(camera.unit, 0, 0, camera.unit, camera.x * camera.ratio, camera.y * camera.ratio);
  drawWall();
  if (mode !== 'play') { isStill = true; return; }
  drawHeightLines(); drawBeam(); drawPile(); drawCameraman(); drawDishes(); drawEffects(); drawHud();
  if (standsStill()) drawPauseCover(paused);
  isStill = paused;
}

// ----- the start and result screens: real buttons and text over the canvas -----
const element = id => document.getElementById(id);
const BEST_KEY = 'piring-kondangan.best';
let bestInMemory = 0; // when the browser allows no storage

function readBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || bestInMemory; } catch { return bestInMemory; }
}
function keepBest(score) {
  bestInMemory = score;
  try { localStorage.setItem(BEST_KEY, String(score)); } catch { /* still kept while the page is open */ }
}

function startRound() {
  sendPicture = null; pictureFile = null; pictureFailed = false;
  game = Rules.createGame(Date.now());
  mode = 'play'; climb = 0; cameramanIn = 0; flash = 0; unspent = 0; floats = []; ripples = []; tumbling = [];
  banner = null; note = null; leanHint = null; linesPassed = 0; goldenExplained = false; touch = null; isStill = false; paused = false; resumeIn = 0;
  element('start').hidden = true; element('result').hidden = true;
  forgetResult();
  countPlayer();
}

function showResult() {
  const isBest = game.score > readBest();
  if (isBest) keepBest(game.score);
  openResult(isBest);
  count('finished');
}
// The result kept before the page left for WhatsApp, if there is one. It was counted and measured against the best score then.
function reopenResult() {
  const kept = readKeptResult();
  if (!kept) return false;
  game = kept.round; climb = climbFor(game);
  openResult(kept.isBest);
  return true;
}
function openResult(isBest) {
  mode = 'end'; isStill = false; touch = null;
  resultShownAt = performance.now(); setResultReady(false);
  const result = describeRound(game);
  element('heading').textContent = result.heading;
  element('title').textContent = result.title;
  element('score').textContent = result.score;
  element('best').hidden = !isBest;
  element('line').textContent = result.line;
  element('counts').replaceChildren(...result.counts.map(words => Object.assign(document.createElement('li'), { textContent: words })));
  element('copied').textContent = '';
  element('start').hidden = true; element('result').hidden = false;
  paintPictures();
  prepareResultPicture();
}

// The picture is made while the buttons still wait, because a phone opens its share menu only right inside the tap.
// Without a picture (not ready, or failed) the text goes alone. A picture that cannot be shared from here is shown first.
let sendPicture = null, pictureFile = null, pictureFailed = false; // all of this round
async function prepareResultPicture() {
  const round = game, text = messageFor(round, GAME_LINK);
  try {
    await new Promise(done => setTimeout(done, 350)); // the result slides in first
    if (game !== round) return; // the next round has begun
    const file = await ShareCard.makePicture(PiringCard.options(round, GAME_LINK));
    if (game !== round) return;
    sendPicture = ShareCard.createSender({ file, text, nav: navigator, copy: copyText,
      onTextCopied: () => { element('copied').textContent = WORDS.sending.copiedForPicture; } });
    pictureFile = file;
  } catch (error) {
    if (game === round) pictureFailed = true;
    console.info('No result picture:', error);
  }
}
async function sendResult() {
  const round = game, outcome = sendPicture ? await sendPicture() : 'failed', note = element('copied');
  if (game !== round) return; // the next round has begun
  // no picture went out: nothing to paste under
  if ((outcome === 'cancelled' || outcome === 'failed') && note.textContent === WORDS.sending.copiedForPicture) note.textContent = '';
  if (outcome !== 'failed') return;
  if (pictureFile) openCover(); else sendText();
}
function sendText() { shareMessage(messageFor(game, GAME_LINK), () => keepResult(game, !element('best').hidden)); }

// The cover with the picture, for a browser that cannot share it: the player takes a screenshot, then sends the text.
const COVER_DEAF_SECONDS = .6; // its buttons lie where the thumb has just tapped
let coverOpenedAt = 0; // performance.now()
function openCover() {
  element('picture-image').src = URL.createObjectURL(pictureFile);
  element('picture').hidden = false; element('result').inert = true;
  element('picture-send').focus();
  coverOpenedAt = performance.now();
}
function closeCover() {
  const image = element('picture-image');
  element('picture').hidden = true; element('result').inert = false;
  URL.revokeObjectURL(image.src); image.removeAttribute('src');
  element('send').focus();
  setResultReady(false); // until the thumb is quiet: a second tap must not hit what lies beneath
}

function paintPictures() {
  if (mode === 'start') {
    paintOn(element('pile-picture'), 160, 114, paintExamplePile); paintOn(element('smile-picture'), 104, 104, paintSmile);
  } else if (mode === 'end') {
    paintOn(element('own-pile'), 120, 100, (wide, high) => paintFinishedPile(game, wide, high));
  }
}

// The result comes while the thumb is still tapping. Its buttons are dimmed and do nothing until it has been up for a
// second, the thumb is lifted and nobody has tapped for a moment. They also wait for the picture, unless it failed, until
// the result has been up for pictureWaitSeconds. This guards the whole screen, so also whatever is put on it later.
const RESULT_READY = { shownSeconds: 1, quietSeconds: .7, pictureWaitSeconds: 2.5 };
let resultShownAt = 0, lastTouchAt = 0; // performance.now(), milliseconds: goes on when frames do not
let resultReady = false, tapBeganReady = false;

function setResultReady(ready) {
  resultReady = ready;
  if (!ready) tapBeganReady = false;
  element('result').classList.toggle('waiting', !ready);
  for (const button of element('result').querySelectorAll('button')) button.setAttribute('aria-disabled', String(!ready));
}
function openResultWhenQuiet() {
  if (thumbs.size) return; // a thumb that still holds when the round ends keeps the buttons asleep
  const now = performance.now();
  if (!sendPicture && !pictureFailed && now - resultShownAt < RESULT_READY.pictureWaitSeconds * 1000) return;
  if (!resultReady && now - resultShownAt >= RESULT_READY.shownSeconds * 1000 && now - lastTouchAt >= RESULT_READY.quietSeconds * 1000) setResultReady(true);
}
window.addEventListener('pointerdown', event => {
  thumbs.set(event.pointerId, { at: event.timeStamp, onlyHolds: standsStill(), onCanvas: event.target === canvas });
  lastTouchAt = performance.now(); tapBeganReady = mode === 'end' && resultReady;
}, true);
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, event => { thumbs.delete(event.pointerId); lastTouchAt = performance.now(); }, true);
element('result').addEventListener('click', event => {
  const byKeyboard = event.detail === 0; // no touch came before it
  if (resultReady && (tapBeganReady || byKeyboard)) return;
  event.preventDefault(); event.stopImmediatePropagation();
}, true);

element('play').addEventListener('click', startRound);
element('again').addEventListener('click', startRound);
element('send').addEventListener('click', sendResult);
element('send').addEventListener('click', () => count('send')); // apart and after: without count.js the share menu still opens
element('picture').addEventListener('click', event => {
  if (performance.now() - coverOpenedAt < COVER_DEAF_SECONDS * 1000) event.stopImmediatePropagation();
}, true);
element('picture-send').addEventListener('click', () => { closeCover(); sendText(); }); // closed first: WhatsApp may take over this window
element('picture-close').addEventListener('click', closeCover);
window.addEventListener('keydown', event => { if (event.key === 'Escape' && !element('picture').hidden) closeCover(); });
element('copy').addEventListener('click', async () => {
  element('copied').textContent = await copyText(GAME_LINK) ? WORDS.sending.linkCopied : `${WORDS.sending.copyByHand} ${GAME_LINK}`;
});

// ----- touch -----
function toView(event) {
  const box = canvas.getBoundingClientRect();
  return { x: (event.clientX - box.left - camera.x) / camera.scale, y: (event.clientY - box.top - camera.y) / camera.scale };
}
canvas.addEventListener('pointerdown', event => {
  event.preventDefault();
  if (mode !== 'play') return;
  const { onlyHolds } = thumbs.get(event.pointerId); // a thumb put down before the round goes on smiles, and never takes a dish
  if (paused) resumeRound();
  if (!onlyHolds) ripples.push({ ...toView(event), at: clock });
  if (touch || game.over) return;
  canvas.setPointerCapture(event.pointerId);
  holdWith(event.pointerId, event.timeStamp, onlyHolds);
});
function holdWith(id, at, onlyHolds) {
  touch = { id, at, onlyHolds };
  Rules.press(game);
  if (onlyHolds) game.press.dish = null; // so no tray lights up
}
function lift(event) {
  if (!touch || touch.id !== event.pointerId) return;
  Rules.release(game, (event.timeStamp - touch.at) / 1000, touch.onlyHolds || event.type === 'pointercancel');
  touch = null;
  // Another thumb still down takes over, so that a player with two thumbs keeps smiling.
  const next = [...thumbs].find(([, thumb]) => thumb.onCanvas);
  if (next && mode === 'play' && !game.over) holdWith(next[0], next[1].at, next[1].onlyHolds || standsStill());
  if (mode === 'play') handleEvents();
}
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
document.addEventListener('contextmenu', event => { if (event.target !== element('picture-image')) event.preventDefault(); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') leavePage();
  else forgetStill(); // a phone may have thrown the picture away meanwhile
});
window.addEventListener('pagehide', leavePage);
window.addEventListener('blur', leavePage);
window.addEventListener('keydown', event => {
  if (!paused || event.repeat || event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault(); resumeRound();
});
window.addEventListener('resize', () => { resize(); paintPictures(); });
resize();
const reopened = reopenResult();
if (!reopened) paintPictures();
// Until the game's own font has arrived, words are measured and drawn in another one.
document.fonts.load(`bold 20px ${FONT}`).then(() => { measured.clear(); sprites.clear(); forgetStill(); paintPictures(); }, () => {});
requestAnimationFrame(frame);
if (!reopened) count('opened');
