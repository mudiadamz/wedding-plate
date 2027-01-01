'use strict';
// The loop, the touch and the screens around a round.
// ----- effects -----
function say(message, color = '#fff', seconds = 1.1) { banner = { message, color, until: clock + seconds }; }
function sayGolden(message, landmark) { note = { message, color: '#f5d79a', until: clock + 1.6, landmark }; } // above the banner: both can be up at once
function rise(message, x, y, size, color) { floats.push({ message, x, y, size, color, at: clock }); }
// Sound is a file of its own, and the game plays without it.
const sound = (name, data) => { if (typeof Sound !== 'undefined') Sound.play(name, data); };
const buzz = pattern => { if (navigator.vibrate) navigator.vibrate(pattern); };
let streak = 0, bestStreak = 0; // Pas! in a row, in this round: it changes no points, only how it looks and sounds
function handleEvents() {
  const top = PLATE_Y + climb - game.height;
  for (const event of game.events.splice(0)) {
    if (event.type === 'landed') {
      sound('land', { kind: game.pile[game.pile.length - 1].kind });
      streak = event.centred ? streak + 1 : 0; bestStreak = Math.max(bestStreak, streak);
      // One line on the right: the left belongs to the names of the heights.
      if (event.centred) {
        const words = streak >= 2 ? fillWords(WORDS.streak.more, { n: streak }) : WORDS.playing.centred;
        const message = `+${event.points} ${words}`, size = Math.min(32, 23 + streak), half = textWidth(message, size) / 2 + 10;
        rise(message, Math.max(half, Math.min(VIEW.width - half, 180 + event.x + 100)), top - 10, size, '#f5d79a'); // whole on the screen
        sound('streak', { n: streak });
        const cheer = WORDS.streak.cheers[streak];
        if (cheer) { rise(cheer, 180, top - 72, 32, '#f5d79a'); buzz(20); }
      } else rise(`+${event.points}`, 180 + event.x + 62, top - 10, 21, '#fff');
      if (event.golden) sound('golden');
      const line = heightLine(linesAnnounced);
      if (game.height >= line.height) {
        linesAnnounced++;
        sound('height');
        if (navigator.vibrate) navigator.vibrate(30);
        if (!note || clock >= note.until || note.message !== WORDS.golden.first) sayGolden(`${line.word}!`, line.i);
      } else if (event.golden) sayGolden(WORDS.golden.landed);
    } else if (event.type === 'lost') {
      streak = 0; sound('lost');
      tumbling.push({ kind: event.kind, x: 180 + event.x, y: top, vx: event.side * 130, vy: -120, spin: event.side * 4, at: clock });
      rise(WORDS.playing.lost, 180, top - 30, 22, '#ffb3b3');
    } else if (event.type === 'empty') { rise(WORDS.playing.empty, 180, top - 60, 20, '#fff'); sound('empty'); }
    else if (event.type === 'warning') {
      say(WORDS.camera.coming, '#f5d79a', .9); sound('warning');
      if (navigator.vibrate) navigator.vibrate(30);
      if (event.golden && !goldenExplained) { goldenExplained = true; sayGolden(WORDS.golden.first); }
    }
    else if (event.type === 'caught') { flash = 1.1; say(WORDS.camera.caught, '#ff8c8c', 1.2); sound('caught'); buzz(80); }
    else if (event.type === 'cameraGone' && !event.struck) { say(WORDS.camera.safe, '#b8f5cf', .8); sound('safe'); }
    else if (event.type === 'partyWarning') say(WORDS.ending.soon, '#ffc08a', 1.4);
    else if (event.type === 'over') {
      endedAt = clock;
      if (typeof Sound !== 'undefined') Sound.stopMusic();
      if (event.reason !== 'toppled') { sound('end'); continue; }
      say(WORDS.ending.spilled, '#ff8c8c', 2); sound('spill'); buzz([60, 40, 120]);
      const side = Math.sign(game.lean);
      for (const item of game.pile.slice(-22)) {
        tumbling.push({ kind: item.kind, x: pileX(item.bottom) + item.x, y: PLATE_Y + climb - item.bottom, at: clock,
          vx: side * (60 + Math.random() * 220), vy: -60 - Math.random() * 260, spin: side * (2 + Math.random() * 5) });
      }
    }
  }
}

// The other guest: what it says now and then, and its dishes when it spills.
const RIVAL_TALK_GAP = 5; // seconds between two things it says
let rivalTalkAt = -99, rivalLead = 0;
const anyOf = list => list[Math.floor(Math.random() * list.length)];
function rivalSays(list, always = false) {
  if (rival.remote) return; // no words are put in the mouth of a person
  if (!always && clock - rivalTalkAt < RIVAL_TALK_GAP) return;
  rivalTalkAt = clock; rivalSaid = { message: anyOf(list), until: clock + 1.8 };
}
function handleRival() {
  if (!rival) return;
  const g = rival.game, words = WORDS.rival;
  for (const event of g.events.splice(0)) {
    if (event.type === 'caught' && !g.over) rivalSays(words.caught);
    else if (event.type === 'over') {
      rivalSays(event.reason === 'toppled' ? words.spilled : words.caught, true);
      if (event.reason !== 'toppled') continue;
      const side = Math.sign(g.lean) || 1, k = RIVAL.size, top = rivalTop();
      for (const item of g.pile.slice(-14)) {
        tumbling.push({ kind: item.kind, x: RIVAL.x + item.x * k, y: top + (g.height - item.bottom) * k, at: clock,
          vx: side * (40 + Math.random() * 160), vy: -60 - Math.random() * 220, spin: side * (2 + Math.random() * 5) });
      }
    }
  }
  if (game.over || game.time < 4) return;
  const lead = Math.sign(g.score - game.score); // who leads now: 1 the other guest, -1 the player
  if (lead && lead !== rivalLead) { if (rivalLead) rivalSays(lead > 0 ? words.ahead : words.behind); rivalLead = lead; }
}

const STEP = 1 / 60, MAX_CATCH_UP = .25; // seconds; a slow phone runs more steps per frame, not a slower game
const END_PAUSE = { toppled: 1.3, caught: .8, party: .8 }; // seconds to see what happened, before the result
let lastFrame = 0, unspent = 0, endedAt = 0, touch = null;
// Every thumb on the page, oldest first: pointer id -> { at: when it went down, onlyHolds: put down while the round stood
// still, onCanvas }.
const thumbs = new Map();
let linesAnnounced = 0;      // lines of the ladder passed and said, in this round
let isStill = false;         // the wall behind the start and result screens is painted once
let startFrames = 0;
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
// The result is kept too: a phone short of memory throws the page away while WhatsApp is open.
function leavePage() { if (waiting) waiting.isLeft = true; thumbs.clear(); pauseRound(); if (mode === 'end') keepResult(game, !element('best').hidden); if (typeof Sound !== 'undefined') Sound.pause(); }
function resumeRound() { paused = false; resumeIn = RESUME_SECONDS; isStill = false; if (typeof Sound !== 'undefined') Sound.resume(); }

const climbFor = round => Math.max(0, round.height - (PLATE_Y - PILE_TOP_Y));
function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.max(0, Math.min(MAX_CATCH_UP, (now - lastFrame) / 1000 || 0)), dt = standsStill() ? 0 : elapsed;
  lastFrame = now; clock += dt;
  if (!paused) resumeIn = Math.max(0, resumeIn - elapsed);
  if (mode === 'play') {
    for (unspent += dt; unspent >= STEP; unspent -= STEP) { Rules.step(game, STEP); if (rival && !rival.remote) Rival.step(rival, STEP); }
    if (rival && rival.remote) Duel.stepRival(rival, game.time);
    if (typeof Duel !== 'undefined') Duel.record(game);
    handleEvents(); handleRival();
    if (typeof Sound !== 'undefined') Sound.setPace(game.time, game.camera.phase === 'beam' && !game.over);
    if (game.over && clock - endedAt > END_PAUSE[game.endReason]) showResult();
  }
  if (mode === 'end') openResultWhenQuiet();
  // The start screen keeps moving in 3D, at half the frames: the rest stands still once it is painted.
  if ((mode !== 'play' || paused) && isStill && !(mode === 'start' && in3d() && (startFrames++ & 1))) return;
  climb += (climbFor(game) - climb) * Math.min(1, dt * 5);
  cameramanIn += ((game.camera.phase === 'away' ? 0 : 1) - cameramanIn) * Math.min(1, dt * 9);
  flash = Math.max(0, flash - dt * 2);

  ctx.setTransform(camera.unit, 0, 0, camera.unit, camera.x * camera.ratio, camera.y * camera.ratio);
  drawWall();
  if (mode !== 'play') { isStill = true; return; }
  drawRivalPile(); drawHeightLines(); drawBeam(); drawPile(); drawRival(); drawCameraman(); drawDishes(); drawEffects(); drawHud(); drawHudPictures();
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

// Main and Main lagi ask first against whom; nothing starts before the player has picked. A friend's link or invitation starts by itself.
const CHOICE_DEAF_SECONDS = .4; // the pictures come up where the thumb has just tapped
let choiceOpenedAt = -1e9; // performance.now()
function askOpponent() {
  finishName();
  if (typeof Sound !== 'undefined') Sound.unlock(); // inside the tap, as an iPhone wants it: a round against a person starts later, by itself
  const tappedAt = globalThis.mainTappedAt || performance.now(); globalThis.mainTappedAt = 0; // the tap index.html kept while the scripts loaded
  if (typeof Duel === 'undefined' || !Duel.choose()) { startSoon(undefined, tappedAt); return; } // only the bot is there
  choiceOpenedAt = performance.now();
}
// A round against the bot may wait a moment for the 3D world. One against a person never does: Duel.begin() calls startRound itself.
const startSoon = (given, tappedAt) => { if (typeof World3D === 'undefined') startRound(given); else whenBuilt(() => startRound(given), tappedAt); };
// The code of a new round with the bot: the dish that the next title asks for is on its menu.
function newRoundCode() {
  const next = Collection.next(Collection.read(titleStore), readBest());
  let code = Duel.newCode();
  for (let i = 0; i < 20 && next && next.dish && !Rules.menuOf(Duel.seedOf(code)).includes(next.dish); i++) code = Duel.newCode();
  return code;
}
function startRound(given) { // given: { code, rival } from the choice, the rival null for the bot; none when there was nothing to choose
  const match = given && 'rival' in given ? given : null, hasDuel = typeof Duel !== 'undefined';
  if (hasDuel && !match) Duel.leave();
  if (typeof Chat !== 'undefined') Chat.close();
  stopWaiting();
  if (typeof World3D !== 'undefined') World3D.newRound(); // what is not built by now comes with a later round: this one is drawn flat
  if (typeof Sound !== 'undefined') { Sound.unlock(); Sound.startMusic(); }
  streak = 0; bestStreak = 0;
  sendPicture = null; pictureFile = null; pictureFailed = false; resultPhoto = null;
  const code = hasDuel ? match && match.code || newRoundCode() : null, seed = hasDuel ? Duel.seedOf(code) : Date.now();
  game = Rules.createGame(seed, match && match.code ? match.buffet : undefined);
  if (code) game.code = code; // whoever has it plays the same dishes and the same camera
  // the other guest: a person, or the bot, about as good as this player has been lately
  rival = match && match.rival || Rival.create(seed, Rival.skillFor(Rival.targetFor(readScores(), Math.random)), { name: WORDS.rival.bot, first: WORDS.rival.bot, look: 'bot' }, game.buffet);
  loadFaces(look, rival.look);
  if (in3d()) World3D.setRivalLook(ART.baseLook(rival.look));
  mode = 'play'; climb = 0; cameramanIn = 0; flash = 0; unspent = 0; floats = []; ripples = []; tumbling = [];
  banner = null; note = null; leanHint = null; linesAnnounced = 0; goldenExplained = false; touch = null; isStill = false; paused = false; resumeIn = 0;
  element('start').hidden = true; element('result').hidden = true; element('exit').hidden = false;
  rivalTalkAt = -99; rivalLead = 0; rivalSaid = null;
  rivalSays(WORDS.rival.hello);
  forgetResult();
  countPlayer();
}

// May a small question about somebody who looks for an opponent come up now? In a round against the bot only while no camera is
// near and no thumb is down; it stays through a tap, and leaves when a camera comes. Between rounds it is a large card: not while
// the player types, picks a photo or has just tapped, so that no tap meant for something else lands on it.
const canStay = () => !(rival && rival.remote) && !game.over && !standsStill() && game.camera.phase === 'away';
function canAsk() {
  if (mode === 'play') return canStay() && !touch;
  if (typeof Chat !== 'undefined' && Chat.isOpen()) return false; // challenges stand there already
  const isTyping = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || ''), isPicking = typeof Photo !== 'undefined' && Photo.isPicking;
  if (document.visibilityState === 'hidden' || isTyping || isPicking || thumbs.size || performance.now() - lastTouchAt < RESULT_READY.quietSeconds * 1000) return false;
  return mode !== 'end' || (resultReady && element('picture').hidden);
}

// The player's last scores, on the phone: how good the next rival is.
const SCORES_KEY = 'piring-kondangan.scores';
let scoresInMemory = [];
function readScores() {
  try { const kept = JSON.parse(localStorage.getItem(SCORES_KEY)); if (Array.isArray(kept)) return kept.filter(Number.isFinite); } catch { /* none kept */ }
  return scoresInMemory;
}
function keepScore(score) {
  scoresInMemory = [...readScores(), score].slice(-10);
  try { localStorage.setItem(SCORES_KEY, JSON.stringify(scoresInMemory)); } catch { /* kept while the page is open */ }
}
function showResult() {
  if (rival && rival.remote) game.rival = Duel.resultOf(rival); // may still be playing: settled() tells the rest
  else if (rival) { Rival.finish(rival); game.rival = { name: rival.name, score: rival.game.score, look: rival.look }; } // the bot plays its round to the end
  keepScore(game.score);
  const before = readBest(), isBest = game.score > before;
  if (isBest) keepBest(game.score);
  const title = describeRound(game).title, kept = Collection.add(titleStore, title);
  lastCollected = { title, isNew: kept.isNew };
  // So that the result comes back the same after WhatsApp: which title was new in the round just finished.
  try { if (kept.isNew) sessionStorage.setItem(FRESH_KEY, title); else sessionStorage.removeItem(FRESH_KEY); } catch { /* then it comes back without */ }
  openResult(isBest);
  if (isBest) sound('best');
  if (typeof Leaderboard !== 'undefined') Leaderboard.finished(game, { name: playerName, look });
  count('finished');
  if (typeof Duel !== 'undefined' && Duel.isFirstFromLink(game)) count('friendDone');
}
// The titles had so far, on the phone; in memory when the browser keeps nothing.
const titleStore = (() => { try { localStorage.getItem(Collection.KEY); return localStorage; } catch { return memoryStorage(); } })();
let lastCollected = null; // { title, isNew } of the round just finished
const FRESH_KEY = 'piring-kondangan.fresh';
// The titles so far beside a medal, and +1 for a new one. A tap on it says which to go for next.
function showProgress() {
  const have = Collection.read(titleStore);
  element('fresh').hidden = !(lastCollected && lastCollected.isNew && lastCollected.title === describeRound(game).title);
  element('medal-count').textContent = fillWords(WORDS.collection.count, { n: have.length, total: Collection.ALL.length });
}
function sayNextTitle() {
  const next = Collection.next(Collection.read(titleStore), Math.max(readBest(), game.score)), words = WORDS.collection;
  element('copied').textContent = next ? fillWords(words.next, next) : words.all;
}
function showRecord() { // under Main: the best score and the titles so far, once there are any
  const have = Collection.read(titleStore), best = readBest(), titles = fillWords(WORDS.collection.count, { n: have.length, total: Collection.ALL.length });
  element('record').hidden = !best;
  element('record-best').textContent = formatScore(best); element('record-titles').textContent = titles;
  element('record-words').textContent = fillWords(WORDS.record, { score: formatScore(best), n: have.length, total: Collection.ALL.length });
}
// The guest the player chose, kept on the phone.
const LOOK_KEY = 'piring-kondangan.look';
function setLook(chosen, keep = true) {
  look = ART.choiceOf(chosen); // one kept from before may be gone: then the one most like it
  if (keep) try { localStorage.setItem(LOOK_KEY, look); } catch { /* chosen for this visit */ }
  element('look').setAttribute('aria-valuenow', String(ART.CHOICES.indexOf(look) + 1));
  element('look').setAttribute('aria-valuetext', WORDS.looks[look]);
  if (in3d()) World3D.setLook(ART.baseLook(look));
  if (keep && !nameIsOwn()) setName(Rival.defaultName(look, Math.random), false); // the name given matches the guest chosen; at the next visit it stays
  paintPictures(); forgetStill();
  loadFaces(look, nextLook(1), nextLook(-1)); // and those one tap away
}
const nextLook = by => ART.CHOICES[(ART.CHOICES.indexOf(look) + by + ART.CHOICES.length) % ART.CHOICES.length];
function keptLook() { try { return localStorage.getItem(LOOK_KEY); } catch { return null; } }
// The player's name: one by chance while the dice is on, else their own. The one they wrote is kept, and is back when the dice goes off.
const NAME_KEY = 'piring-kondangan.name', OWN_NAME_KEY = 'piring-kondangan.name-own', WRITTEN_NAME_KEY = 'piring-kondangan.name-written';
const keptText = key => { try { return localStorage.getItem(key); } catch { return null; } };
const keptName = () => keptText(NAME_KEY);
let isOwnName = keptText(OWN_NAME_KEY) === '1' && !!keptName(), writtenName = keptText(WRITTEN_NAME_KEY);
const nameIsOwn = () => isOwnName;
const cleanName = value => String(value || '').replace(/\s+/g, ' ').trim().slice(0, 18);
function setName(value, own) {
  playerName = cleanName(value) || Rival.defaultName(look, Math.random);
  element('name-text').textContent = playerName;
  isOwnName = own; if (own) writtenName = playerName;
  element('name-dice').setAttribute('aria-pressed', String(!own));
  try { localStorage.setItem(NAME_KEY, playerName); localStorage.setItem(OWN_NAME_KEY, own ? '1' : '0'); if (own) localStorage.setItem(WRITTEN_NAME_KEY, playerName); } catch { /* for this visit */ }
}
function toggleNameDice() {
  if (nameIsOwn()) setName(Rival.defaultName(look, Math.random), false);
  else setName(writtenName || playerName, true);
}
// The pencil: the box takes the place of the name and its two buttons, until Enter or a tap anywhere else.
function showNameBox(isOpen) {
  element('name').hidden = !isOpen;
  for (const id of ['name-edit', 'name-text', 'name-dice']) element(id).hidden = isOpen;
}
function editName() {
  element('name').value = playerName; showNameBox(true);
  element('name').focus(); element('name').select();
}
function finishName() { // only now it counts, whole: nothing half typed is kept. Emptied: a name by chance; unchanged: as it was
  if (element('name').hidden) return;
  showNameBox(false);
  const name = cleanName(element('name').value);
  if (name !== playerName) setName(name, !!name);
}
function showSoundChoice() {
  const off = typeof Sound === 'undefined' || Sound.muted;
  for (const id of ['sound-start', 'sound-end']) {
    element(id).hidden = typeof Sound === 'undefined';
    element(id).setAttribute('aria-pressed', String(!off)); // styles.css strikes the picture through
  }
}
// The result kept before the page left for WhatsApp, if there is one. It was counted and measured against the best score then.
function reopenResult() {
  const kept = readKeptResult();
  if (!kept) return false;
  game = kept.round; climb = climbFor(game);
  const title = describeRound(game).title;
  let fresh = null;
  try { fresh = sessionStorage.getItem(FRESH_KEY); } catch { /* none kept */ }
  lastCollected = { title, isNew: fresh === title };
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
  showVersus();
  for (const [name, { n, words }] of Object.entries(result.counts)) { element(`${name}-count`).textContent = n; element(`${name}-words`).textContent = words; }
  element('copied').textContent = ''; element('picture-line').textContent = WORDS.cover.line;
  showProgress(); showSoundChoice();
  element('start').hidden = true; element('result').hidden = false; element('exit').hidden = true;
  paintPictures();
  // Its picture is made: now the world, or what is still missing of it, for the next round.
  prepareResultPicture().then(() => { if (mode === 'end' && typeof World3D !== 'undefined' && !in3d()) { World3D.newRound(); start3d(); } });
}
// Who won. A person may still be playing, or be gone.
function showVersus() {
  const versus = game.rival, words = WORDS.rival;
  element('versus').hidden = !versus;
  if (!versus) return;
  const which = ['pending', 'left', 'signal'].find(key => versus[key]) || (game.score > versus.score ? 'won' : game.score < versus.score ? 'lost' : 'tie');
  element('versus').textContent = fillWords(words[which], { name: versus.name, score: formatScore(versus.score) });
  element('versus').classList.toggle('won', which === 'won' || which === 'left');
}

// The picture is made while the buttons still wait, because a phone opens its share menu only right inside the tap.
// Without a picture (not ready, or failed) the text goes alone. A picture that cannot be shared from here is shown first.
let sendPicture = null, pictureFile = null, pictureFailed = false, resultPhoto = null; // all of this round
// The link that goes with the result: the same round, against this score. Its room opens once it is given away; without the match file, the game's own.
let invitation = null; // { link, open }
const resultLink = () => (invitation ? invitation.link : GAME_LINK);
const giveLink = () => { if (invitation) invitation.open(); };
const resultMessage = round => messageFor(round, resultLink(), { isSameRound: !!invitation, isReply: typeof Duel !== 'undefined' && Duel.isAgainstFriend(round) });
// What the result picture of a round shows: its words, the guest the player chose, and its 3D photo when there is one.
const pictureOptions = round => PiringCard.options(round, GAME_LINK, ownFace(), resultPhoto, playerName);
const FACE_WAIT_SECONDS = 1.5; // the face on the picture, when it is still on its way
async function prepareResultPicture() {
  invitation = game.code && game.score && typeof Duel !== 'undefined' && Duel.isAvailable() ? Duel.challenge(game) : null;
  const round = game, text = resultMessage(round);
  try {
    await new Promise(done => setTimeout(done, 350)); // the result slides in first
    if (typeof Photo !== 'undefined') await Photo.ready;
    if (!ART.isFaceReady(ownFace())) await Promise.race([ART.loadFace(look), new Promise(done => setTimeout(done, FACE_WAIT_SECONDS * 1000))]);
    if (game !== round) return; // the next round has begun
    resultPhoto = in3d() ? World3D.photo(round, ShareCard.CARD.width, ShareCard.CARD.height, PiringCard) : null; // the pile in 3D, or drawn flat
    const file = await ShareCard.makePicture(pictureOptions(round));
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
// Without a share menu (computers, browsers inside apps) the same tap copies the link. The cover may open before the copy is done.
async function copyLink() {
  if (navigator.share) return;
  const round = game, link = resultLink(), isCopied = await copyText(link);
  if (game !== round) return; // the next round has begun
  element('copied').textContent = isCopied ? WORDS.sending.linkCopied : `${WORDS.sending.copyByHand} ${link}`;
  element('picture-line').textContent = isCopied ? WORDS.cover.lineCopied : WORDS.cover.line;
  // the old way of copying takes the focus away from a cover that is open by then
  if (!element('picture').hidden && document.activeElement === document.body) element('picture-send').focus();
}
function sendText() { giveLink(); shareMessage(resultMessage(game), () => keepResult(game, !element('best').hidden)); }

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
    paintOn(element('take-picture'), 160, 114, paintTaking); paintOn(element('hold-picture'), 104, 104, paintHolding);
    paintFace(element('look').firstElementChild, 'calm', ownFace()); // the only place on this screen with the guest's face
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

element('play').addEventListener('click', askOpponent);
element('people').addEventListener('click', event => {
  if (performance.now() - choiceOpenedAt < CHOICE_DEAF_SECONDS * 1000) event.stopImmediatePropagation();
}, true);
// The next screen has a button where the thumb is: the bot under "Cari lawan", WhatsApp under "Ajak teman". A double tap must not take it.
for (const id of ['find', 'pick-friend']) element(id).addEventListener('click', () => { choiceOpenedAt = performance.now(); });
// The guests come one at a time: the arrows beside the face, a swipe over it, or the arrow keys. After the last comes the first again.
function turnLook(by) {
  if (typeof Photo !== 'undefined' && Photo.drop()) return; // from the photo first back to the guest that the others see
  setLook(nextLook(by));
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  element('look').firstElementChild.animate?.([{ transform: `translateX(${by * 36}px)`, opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 170, easing: 'ease-out' });
}
element('look-back').addEventListener('click', () => turnLook(-1));
element('look-next').addEventListener('click', () => turnLook(1));
const SWIPE_PIXELS = 24;
let swipeFrom = null; // { id, x } of the finger on the face
element('look').addEventListener('pointerdown', event => { swipeFrom = { id: event.pointerId, x: event.clientX }; element('look').setPointerCapture(event.pointerId); });
element('look').addEventListener('pointerup', event => {
  if (!swipeFrom || swipeFrom.id !== event.pointerId) return;
  const moved = event.clientX - swipeFrom.x; swipeFrom = null;
  if (Math.abs(moved) >= SWIPE_PIXELS) turnLook(moved < 0 ? 1 : -1); // as a page is turned: to the left for the next
});
element('look').addEventListener('pointercancel', () => { swipeFrom = null; });
window.addEventListener('keydown', event => {
  const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!by || mode !== 'start' || event.target === element('name') || !element('board').hidden || !element('people').hidden || !element('chat').hidden || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault(); turnLook(by);
});
for (const id of ['sound-start', 'sound-end']) element(id).addEventListener('click', () => { Sound.setMuted(!Sound.muted); showSoundChoice(); });
element('again').addEventListener('click', askOpponent);
if (typeof Leaderboard !== 'undefined') Leaderboard.start(() => { if (mode === 'end') setResultReady(false); }); // closed: a second tap must not hit what lies beneath
// Out of the round or the result, back to the start screen: to choose another guest or name, or to stop. A round left counts nothing.
function leaveToStart() {
  if (typeof Duel !== 'undefined') Duel.leave();
  if (typeof Sound !== 'undefined') Sound.stopMusic();
  if (!element('picture').hidden) closeCover();
  mode = 'start'; game = Rules.createGame(1); rival = null; rivalSaid = null; touch = null; paused = false; resumeIn = 0; isStill = false;
  climb = 0; cameramanIn = 0; flash = 0; banner = null; note = null; leanHint = null; floats = []; ripples = []; tumbling = [];
  element('result').hidden = true; element('exit').hidden = true; element('start').hidden = false;
  forgetResult(); showRecord(); paintPictures(); forgetStill();
  if (typeof Leaderboard !== 'undefined') Leaderboard.refresh();
  if (typeof World3D !== 'undefined' && !in3d()) { World3D.newRound(); setTimeout(start3d, 30); } // after a round too slow for it, or a result that came back
}
element('exit').addEventListener('click', leaveToStart);
element('leave').addEventListener('click', leaveToStart);
element('send').addEventListener('click', copyLink); // first: WhatsApp may open in this very tap, and a page behind it cannot copy. With a share menu it does nothing
element('send').addEventListener('click', sendResult);
element('send').addEventListener('click', giveLink); // after the share menu was asked for: an iPhone wants that first in the tap
element('medal').addEventListener('click', sayNextTitle);
element('send').addEventListener('click', () => count('send')); // apart and after: without count.js the share menu still opens
element('picture').addEventListener('click', event => {
  if (performance.now() - coverOpenedAt < COVER_DEAF_SECONDS * 1000) event.stopImmediatePropagation();
}, true);
element('picture-send').addEventListener('click', () => { closeCover(); sendText(); }); // closed first: WhatsApp may take over this window
element('picture-close').addEventListener('click', closeCover);
window.addEventListener('keydown', event => { if (event.key === 'Escape' && !element('picture').hidden) closeCover(); });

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
  else { // a phone may have thrown the picture away meanwhile, or the whole 3D
    forgetStill(); comeBack();
  }
});
const comeBack = () => { if (waiting) waiting.isLeft = false; if (typeof World3D !== 'undefined' && document.visibilityState !== 'hidden') World3D.comeBack(); };
window.addEventListener('pageshow', comeBack);
window.addEventListener('focus', comeBack); // the camera or the gallery of an iPhone closes: the page was never hidden
window.addEventListener('pagehide', leavePage);
window.addEventListener('blur', leavePage);
window.addEventListener('keydown', event => {
  if (!paused || event.repeat || event.key !== 'Enter') return;
  event.preventDefault(); resumeRound();
});
// On a computer the space bar is the thumb: pressed and let go soon takes a dish, held is the smile. As a thumb, it goes on a
// paused round, and while it is down the result's buttons sleep.
const SPACE = 'space';
const isSpace = event => event.code === 'Space' || event.key === ' ';
window.addEventListener('keydown', event => {
  if (!isSpace(event) || mode !== 'play') return;
  event.preventDefault(); // no scrolling, and no button under the focus pressed
  if (event.repeat || thumbs.has(SPACE)) return;
  const onlyHolds = standsStill();
  thumbs.set(SPACE, { at: event.timeStamp, onlyHolds, onCanvas: true }); lastTouchAt = performance.now();
  if (paused) resumeRound();
  if (touch || game.over) return;
  holdWith(SPACE, event.timeStamp, onlyHolds);
});
window.addEventListener('keyup', event => {
  if (!isSpace(event) || !thumbs.has(SPACE)) return;
  if (mode === 'play') event.preventDefault();
  thumbs.delete(SPACE); lastTouchAt = performance.now();
  lift({ pointerId: SPACE, timeStamp: event.timeStamp, type: 'keyup' });
});
window.addEventListener('resize', () => { resize(); if (in3d()) World3D.resize(); paintPictures(); });
resize();
// The 3D world is built once the start screen is up, a little at a time, so that taps and frames come first: in one go a slow phone
// stood still for ten seconds. A result that comes back from WhatsApp is shown over the flat drawing: its picture comes first, then the world.
// Nothing is built during a round, and 3D never comes in the middle of one: what is left goes on at the result or in the lobby.
const HIDDEN_MS = 500; // how often a page out of sight looks whether it is seen again
let isBuilding = false;
function start3d() { // begins, or goes on. Also called by world3d.js, when graphics that were lost may be back
  if (typeof World3D === 'undefined' || isBuilding || World3D.ready || mode === 'play') return;
  if (World3D.forced()) { if (World3D.init()) show3d(); return; } // ?3d, for our tests: in one go
  if (!World3D.mayBuild()) return;
  isBuilding = true; setTimeout(buildMore, 0);
}
function buildMore() {
  if (waiting && !waiting.isSeen) { setTimeout(buildMore, 4); return; } // first the button says that the tap was heard
  if (waiting && World3D.hasScene && performance.now() > waiting.until - LAST_PIECES_MS) stopWaiting().start(); // the long pieces would take too long
  if (mode === 'play') { isBuilding = false; return; }
  if (document.visibilityState === 'hidden') { setTimeout(buildMore, HIDDEN_MS); return; }
  if (!World3D.buildSome()) { setTimeout(buildMore, 0); return; }
  isBuilding = false;
  if (World3D.ready) show3d();
  if (waiting) stopWaiting().start(); // in 3D, or flat when it did not work out
}
function show3d() { World3D.resize(); World3D.setLook(ART.baseLook(look)); if (rival) World3D.setRivalLook(ART.baseLook(rival.look)); forgetStill(); }

// A tap on Main before 3D is ready: the button answers at once, and the round waits for 3D, but not for long. Then it is drawn flat.
// A phone that will not get 3D waits for nothing.
const WORLD_WAIT_MS = 2000, LAST_PIECES_MS = 1200; // in all, from the tap; the renderer and the warming up are not begun later than this before the end
let waiting = null; // { start, until, isSeen, isLeft, words, before, screen, timer }
function whenBuilt(start, tappedAt = performance.now()) {
  if (waiting) return; // a double tap is one round
  if (!in3d()) { World3D.newRound(); start3d(); } // a round that was too slow is over now
  const left = tappedAt + WORLD_WAIT_MS - performance.now();
  if (!isBuilding || left <= 0) { start(); return; }
  const button = element(!element('people').hidden ? 'people-go' : mode === 'end' ? 'again' : 'play'), words = button.lastChild, screen = button.closest('.screen');
  const now = waiting = { until: tappedAt + WORLD_WAIT_MS, isSeen: false, isLeft: false, words, before: words.textContent, screen,
    start() { start(); if (now.isLeft) leavePage(); }, // the player went away meanwhile: the round stands still until they are back
    timer: setTimeout(() => stopWaiting().start(), left) };
  words.textContent = WORDS.starting; screen.inert = true;
  requestAnimationFrame(() => setTimeout(() => { now.isSeen = true; }, 0));
}
function stopWaiting() { // gives back what waited, for who wants to start it now
  const now = waiting;
  if (!now) return null;
  waiting = null; clearTimeout(now.timer);
  now.words.textContent = now.before; now.screen.inert = false;
  return now;
}
setName(keptName() || Rival.defaultName(keptLook() || 'cowok', Math.random), nameIsOwn());
setLook(keptLook(), false);
if (typeof Photo !== 'undefined') Photo.start();
element('name-edit').addEventListener('click', editName);
element('name-dice').addEventListener('click', toggleNameDice);
element('name').addEventListener('blur', finishName);
element('name').addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); finishName(); element('name-edit').focus(); } }); // prevented: or the same key would press the pencil
window.addEventListener('pointerdown', event => { if (event.target !== element('name')) finishName(); }, true); // an iPhone does not always let go of the box
window.addEventListener('pagehide', finishName);
const isInvited = typeof Duel !== 'undefined' && Duel.hasLink(); // a friend's link comes before an old result
const reopened = !isInvited && reopenResult();
if (typeof Duel !== 'undefined') {
  // a round with a code is a match, or a friend's: the other may be playing already
  Duel.start({ play: given => (given.code ? startRound(given) : startSoon(given)), whenBuilt: typeof World3D === 'undefined' ? null : whenBuilt, game: () => game, isPlaying: () => mode === 'play', canAsk: () => !waiting && canAsk(), canStay, hold: pauseRound, arrived: () => { sound('challenge'); buzz([90, 60, 90, 60, 200]); }, toStart: () => { stopWaiting(); if (!element('board').hidden) element('board-close').click(); if (mode !== 'start') leaveToStart(); },
    settled: (round, outcome) => { if (game === round && mode === 'end') { game.rival = outcome; showVersus(); } },
    closed: () => { stopWaiting(); if (mode === 'end') setResultReady(false); } });
  window.addEventListener('click', () => { if (mode !== 'play' && typeof Sound !== 'undefined') Sound.unlock(); }, true); // so that a challenge can be heard in the lobby
  element('invite-yes').addEventListener('click', () => { if (typeof Sound !== 'undefined') Sound.unlock(); }); // the round starts later, by itself
  if (isInvited) requestAnimationFrame(() => Duel.openLink());
}
if (typeof Chat !== 'undefined') Chat.start();
if (!reopened) requestAnimationFrame(() => setTimeout(start3d, 30));
if (!reopened) paintPictures();
showRecord(); showSoundChoice(); Hints.start();
if (typeof Leaderboard !== 'undefined') Leaderboard.refresh(reopened ? game : null);
// A computer with a mouse is told about the space bar; a phone is not.
element('keys').hidden = !(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
// and, on a screen wide enough for it, how to play on a phone: the QR code of the game
if (typeof QR !== 'undefined' && !element('keys').hidden && innerWidth >= 700) {
  const code = element('phone-code'); QR.draw(code.querySelector('canvas').getContext('2d'), 0, 0, 132); code.hidden = false;
}
// Until the game's own font has arrived, words are measured and drawn in another one.
document.fonts.load(`800 20px ${FONT}`).then(() => { measured.clear(); sprites.clear(); forgetStill(); paintPictures(); }, () => {});
requestAnimationFrame(frame);
if (!reopened) count('opened');
