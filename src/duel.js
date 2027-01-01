'use strict';
// Playing against a real person (api/play.js): somebody who waits as well, a friend by handle, or a friend who opens a link.
// Both play the round of the same code. The other's plate comes as a list of the dishes that landed, and is built again here at the
// same second of the round; so it works live, a few seconds late, and just as well for a round played yesterday.
// The game plays without this file and without its server.
const Duel = (() => {
  const ADDRESS = '/api/play', PLAYER_KEY = 'piring-kondangan.player', HANDLE_KEY = 'piring-kondangan.handle', OWN_KEY = 'piring-kondangan.rooms', QUIET_KEY = 'piring-kondangan.quiet';
  const MS = { wait: 2000, waitLonger: 4000, waitLink: 8000, play: 3000, inbox: 6000, reply: 8000, online: 10000, asking: 4000, join: 1200, asks: 10000, gap: 60000, rest: 600000, quiet: 1800000, gone: 20000, here: 30000 };
  const QUICK_ASKS = 5; // then less often: each ask takes from the day's share of the server
  const WAIT_LIMIT = { find: 90, link: 600, handle: 70 }, IDLE_MINUTES = 10; // seconds; then nobody is asked for any more
  const LETTERS = '0123456789abcdefghijklmnopqrstuvwxyz';
  const part = id => document.getElementById(id), words = () => WORDS.people;
  const isAvailable = () => location.protocol === 'https:' && !navigator.webdriver && typeof fetch === 'function';
  const pause = ms => new Promise(done => setTimeout(done, ms));
  const kept = {}; // when the browser allows no storage
  const read = key => { try { return localStorage.getItem(key) ?? kept[key] ?? null; } catch { return kept[key] ?? null; } };
  const keep = (key, value) => { kept[key] = value; try { localStorage.setItem(key, value); } catch { /* for this visit */ } };
  const secret = () => [...crypto.getRandomValues(new Uint8Array(16))].map(byte => byte.toString(16).padStart(2, '0')).join('');
  function player() { // the same number as on the leaderboard
    if (!/^[0-9a-f]{32}$/.test(read(PLAYER_KEY) || '')) keep(PLAYER_KEY, secret());
    return read(PLAYER_KEY);
  }
  function ownHandle() { try { const own = JSON.parse(read(HANDLE_KEY)); return own && own.handle && own.pass ? own : null; } catch { return null; } }

  // ----- a code: the first six letters are the round, the last four the room. The same round can so be played with another friend. -----
  const letters = n => Array.from({ length: n }, () => LETTERS[Math.floor(Math.random() * 36)]).join('');
  const isCode = value => /^[0-9a-z]{10}$/.test(value || '');
  const newCode = round => (round ? round.slice(0, 6) : letters(6)) + letters(4);
  function seedOf(code) { // FNV-1a over the round's part
    let h = 2166136261;
    for (const letter of code.slice(0, 6)) h = Math.imul(h ^ letter.charCodeAt(0), 16777619);
    return h >>> 0;
  }

  // ----- the player's own round, as it is told -----
  let own = { game: null, log: [] };
  function record(game) {
    if (own.game !== game) own = { game, log: [] };
    const kinds = Object.keys(TUNING.dishes);
    while (own.log.length < game.pile.length) {
      const dish = game.pile[own.log.length];
      own.log.push([Math.round(dish.landedAt * 10), kinds.indexOf(dish.kind), Math.round(dish.x), game.score]);
    }
  }
  const stateOf = game => ({ buffet: game.buffet, phase: game.over ? 'over' : 'play', score: game.score, log: own.game === game ? own.log : [], time: Math.min(760, Math.round(game.time * 10)),
    ...(game.over ? { ending: game.endReason } : {}) });

  // ----- the other's plate -----
  function shorten(name) { const all = [...name]; return all.length > 10 ? all.slice(0, 9).join('') + '…' : name; }
  function createRival(other, code) {
    return { name: other.name || words().someone, first: shorten(other.name || words().someone), look: ART.LOOKS.includes(other.look) ? other.look : ART.LOOKS[0],
      remote: true, isLive: !!other.isLive, other, game: Rules.createGame(seedOf(code)) };
  }
  const hasEnded = other => !!other && other.phase === 'over';
  function stepRival(rival, time) { // what had happened on the other's plate by this second
    const game = rival.game, other = rival.other, log = other.log || [], kinds = Object.keys(TUNING.dishes);
    if (game.over) return;
    game.time = time;
    while (game.pile.length < log.length && log[game.pile.length][0] <= time * 10) {
      const [at, kind, x, score] = log[game.pile.length], name = kinds[kind] || kinds[0], dish = TUNING.dishes[name]; // a dish newer than this copy of the game
      game.pile.push({ kind: name, x, bottom: game.height, tilt: ((game.pile.length * 37) % 24 - 12) / 100, landedAt: at / 10 });
      game.height += dish.height; game.score = score;
    }
    if (!hasEnded(other)) return;
    if (!log.length) game.score = other.score; // only the score is known: it stands there from the start
    if (other.time && other.time > time * 10) return;
    game.score = other.score; game.over = true; game.endReason = other.ending || 'party';
    if (other.ending) game.events.push({ type: 'over', reason: other.ending });
  }

  // ----- the server -----
  async function ask(action, body) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), MS.reply);
    try {
      const response = await fetch(ADDRESS, { method: 'POST', signal: stop.signal, credentials: 'omit', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, player: player(), buffet: Rules.BUFFET, ...body }) });
      if (!response.ok) throw Object.assign(new Error(`play ${response.status}`), { status: response.status });
      return await response.json();
    } finally { clearTimeout(timer); }
  }
  const me = () => ({ name: playerName, look });
  const sync = (match, state) => ask('sync', { room: match.code, seat: match.seat, ...me(), state: { buffet: Rules.BUFFET, ...state } });

  // ----- a match: from waiting to the last word on the result. One at a time. -----
  let match = null, hooks = null;
  let linked = null; // the last round from a friend's link: { game, isFirst, isAgainstFriend, code, friend }
  function begin(other, isBot = false) {
    const now = match;
    hide(); now.phase = 'play'; if (seeking && !isJoining) closeSeeker();
    now.buffet = other ? Math.max(1, Math.min(Rules.BUFFET, other.buffet || 1)) : Rules.BUFFET; // the menu both know: a phone may still have an old copy
    now.rival = isBot ? null : createRival(other, now.code);
    now.isRecorded = !!now.rival && hasEnded(other); // the friend has played already and waits for nothing
    hooks.play({ code: now.code, rival: now.rival, buffet: now.buffet });
    follow(now);
  }
  const isGone = now => match !== now;

  // While the round runs and until both have ended: tells ours, hears theirs.
  async function follow(now) {
    const game = hooks.game();
    now.game = game; now.heardAt = now.otherAt = Date.now();
    for (;;) {
      const state = stateOf(game), isLast = state.phase === 'over';
      try {
        const { other } = isLast || !now.isRecorded ? await sync(now, state) : {};
        if (isGone(now)) return;
        now.heardAt = Date.now(); if (isLast) now.isTold = true;
        if (other) now.otherAt = Date.now();
        if (other && now.rival && !hasEnded(now.rival.other)) hear(now, other);
      } catch { if (isGone(now)) return; }
      const isSettled = () => !now.rival || hasEnded(now.rival.other) || now.lost;
      if (isLast && !isSettled() && Date.now() - Math.min(now.heardAt, now.otherAt) > MS.gone) now.lost = 'signal';
      if (isLast && now.rival && isSettled()) { now.rival.outcome = outcome(now); hooks.settled(game, now.rival.outcome); }
      if (isLast && (now.isTold || Date.now() - now.heardAt > MS.gone) && isSettled()) { match = null; return; }
      if (hooks.game() !== game) { match = null; return; }
      for (let i = 0; i < MS.play / 250 && !(game.over && !isLast); i++) await pause(250); // the end is told at once
      if (isGone(now)) return;
    }
  }
  function hear(now, other) {
    const before = now.rival.other;
    if (other.name) { now.rival.name = other.name; now.rival.first = shorten(other.name); }
    if (ART.LOOKS.includes(other.look) && other.look !== now.rival.look) { now.rival.look = other.look; loadFaces(other.look); }
    now.rival.other = { ...other, log: (other.log || []).length >= (before.log || []).length ? other.log : before.log }; // the cache may answer with something older
    now.rival.isLive = other.phase === 'play' && other.age < MS.gone;
    if (other.phase === 'left' || (other.phase !== 'over' && other.age > MS.gone && now.game.over)) now.lost = 'left';
  }
  // For the result: { name, look, score } once it is certain, else { pending }, { left } or { signal }.
  function outcome(now) {
    const { name, look: face, other } = now.rival;
    if (hasEnded(other)) return { name, look: face, score: other.score };
    return { name, look: face, [now.lost === 'left' ? 'left' : now.lost ? 'signal' : 'pending']: true };
  }
  const resultOf = rival => rival.outcome || (match && match.rival === rival ? outcome(match) : hasEnded(rival.other) ? { name: rival.name, look: rival.look, score: rival.other.score } : { name: rival.name, look: rival.look, signal: true });

  function leave() { // out of the waiting or the round. The other is told, unless the score is there already.
    const now = match; match = null; if (linked) linked.isRefused = true;
    if (!now || !now.code) return;
    if (now.game && now.game.over) { if (!now.isTold) sync(now, stateOf(now.game)).catch(() => {}); } // the last word, when the next round comes quickly
    else if (now.kind !== 'link' || now.phase === 'play') sync(now, { phase: 'left' }).catch(() => {}); // a link stays good for the friend who has it
  }

  // ----- waiting -----
  async function waitFor(now, step) {
    if (match) leave(); // the round before may not have told its score yet
    match = now;
    const until = Date.now() + WAIT_LIMIT[now.kind] * 1000;
    let failed = 0, asks = 0;
    while (!isGone(now)) {
      if (Date.now() > until) { match = null; show('nobody'); return; }
      try {
        if (document.visibilityState !== 'hidden') { const other = await step(); failed = 0; if (isGone(now)) return; if (other) { if (other.phase === 'no') { match = null; show('declined', now); } else begin(other); return; } }
      } catch (error) { if (isGone(now)) return; if (++failed >= 3 || error.status === 429) { match = null; show(error.status === 429 ? 'full' : 'down'); return; } }
      await pause((++asks < QUICK_ASKS ? MS.wait : now.kind === 'link' ? MS.waitLink : MS.waitLonger) + Math.random() * 400);
    }
  }
  // Both know of each other: the room, and the other's name and face when they are there already.
  async function meet(now, found) {
    Object.assign(now, { code: found.room, seat: found.seat });
    let { other } = await sync(now, { phase: 'play' });
    if (!other) { await pause(900); other = (await sync(now, { phase: 'play' })).other; }
    return { ...(other || {}), isLive: true, buffet: found.buffet };
  }
  function find() {
    const now = { kind: 'find' }, ticket = secret();
    show('finding');
    return waitFor(now, async () => {
      const found = await ask('find', { ticket, ...me() });
      if (!found.room) return null;
      return meet(now, found);
    });
  }
  const waitInRoom = now => waitFor(now, async () => {
    const { other } = await sync(now, { phase: 'wait' });
    return other && other.phase !== 'wait' && other.phase !== 'left' ? { ...other, isLive: other.phase === 'play' } : null;
  });
  function openRoom(kind, code = newCode()) {
    let codes = []; try { codes = JSON.parse(read(OWN_KEY)) || []; } catch { /* none */ }
    keep(OWN_KEY, JSON.stringify([...codes, code].slice(-20)));
    return { kind, code, seat: 'a' };
  }
  const isOwn = code => { try { return JSON.parse(read(OWN_KEY)).includes(code); } catch { return false; } };

  // ----- somebody is looking for an opponent right now: a small question to everybody else, also in a round against the bot -----
  const JOIN_TRIES = 7;
  let seekers = [], seeking = null, isJoining = false; // seeking: the one asked about now, { id, name, look, since, isLine, isGone }
  const notBefore = new Map(); // id -> when this seeker may be asked about again: in ten minutes; never, once refused
  // A minute of rest after each question, whoever is next. In a round it is only a small line, easily missed: it is counted apart, and
  // who was in the line without an answer still gets the large card once the round is over, if they are still looking.
  const rests = { card: { nextAt: 0, until: notBefore }, line: { nextAt: 0, until: new Map() } };
  const restOf = isLine => rests[isLine ? 'line' : 'card'];
  const mayAsk = (seeker, isLine) => !(notBefore.get(seeker.id) > Date.now()) && !(restOf(isLine).until.get(seeker.id) > Date.now());
  function closeSeeker(restMs = MS.rest) {
    const rest = restOf(seeking.isLine);
    (restMs === Infinity ? notBefore : rest.until).set(seeking.id, Date.now() + restMs); rest.nextAt = Date.now() + MS.gap;
    seeking = null; showInvite();
  }
  // The bell: no question for half an hour, neither a seeker's nor a friend's. The phone remembers until when.
  const isQuiet = () => Number(read(QUIET_KEY)) > Date.now();
  function showQuiet() { part('asks-start').setAttribute('aria-pressed', String(!isQuiet())); }
  function setQuiet(on) {
    keep(QUIET_KEY, String(on ? Date.now() + MS.quiet : 0)); showQuiet();
    if (on) { inviting = null; if (seeking && !isJoining) closeSeeker(); showInvite(); } // the friend waits a minute at most, and is told nothing
  }
  async function keepAsking() {
    for (;;) {
      if (inviting && !isFriendUp && !seeking && hooks.canAsk()) { isFriendUp = true; showInvite(); }
      else if (inviting && isFriendUp && Date.now() - invitedAt > MS.asks) { answered.add(inviting.room); inviting = null; showInvite(); } // no answer: it goes too
      offerSeeker(); showQuiet();
      await pause(500);
    }
  }
  function offerSeeker() { // several times a second: a new question, or the end of the one that is up
    if (isJoining || (seeking && seeking.isGone)) return;
    const isLine = hooks.isPlaying();
    if (seeking && seeking.isLine !== isLine) { seeking = null; showInvite(); } // a round has begun or ended: the other form, when it may
    if (seeking) {
      // no answer: it leaves by itself, and at once when the seeker is gone, a friend asks, or a camera comes in the round
      if (match || inviting || Date.now() - seeking.since > MS.asks || !seekers.some(({ id }) => id === seeking.id) || (hooks.isPlaying() && !hooks.canStay())) closeSeeker();
      return;
    }
    const next = !match && !inviting && !isQuiet() && Date.now() >= restOf(isLine).nextAt && hooks.canAsk() && seekers.find(seeker => mayAsk(seeker, isLine));
    if (next) { seeking = { ...next, isLine, since: Date.now() }; showInvite(); }
  }
  async function joinSeeker() { // the round against the bot waits, and is only given up once the seeker has answered
    const ticket = secret(), now = { kind: 'find' };
    let other = null;
    isJoining = true; hooks.hold(); showInvite();
    try {
      for (let i = 0; i < JOIN_TRIES && !match; i++) {
        const found = await ask('accept', { ticket, seeker: seeking.id });
        if (found.room) { other = await meet(now, found).catch(() => ({ isLive: true, buffet: found.buffet })); break; }
        if (found.gone) break;
        await pause(MS.join);
      }
    } catch { /* told as gone */ }
    isJoining = false;
    if (other && !match) { closeSeeker(); hooks.toStart(); match = now; begin(other); return; }
    if (other) sync(now, { phase: 'left' }).catch(() => {}); // another match began meanwhile
    seeking.isGone = true; showInvite();
    await pause(MS.join * 2);
    closeSeeker();
  }

  // A challenge accepted in the chat: { room, seat, buffet }. The match begins once the other is in the room too. False: nobody came.
  const ROOM_TRIES = 9;
  async function join(found, isWanted) {
    const now = { kind: 'find', code: found.room, seat: found.seat };
    for (let i = 0; i < ROOM_TRIES && isWanted() && !match; i++) {
      const { other } = await sync(now, { phase: 'play' }).catch(() => ({}));
      if (other && other.phase === 'left') break;
      if (other && isWanted() && !match) { hooks.toStart(); match = now; begin({ ...other, isLive: true, buffet: found.buffet }); return true; }
      await pause(MS.join);
    }
    sync(now, { phase: 'left' }).catch(() => {});
    return false;
  }

  // ----- by WhatsApp: opens it with a message to send, and sends nothing itself -----
  function linkTo(code, score, buffet = Rules.BUFFET) {
    const more = new URLSearchParams({ m: code, b: buffet, ...(score ? { s: score } : {}), g: ART.LOOKS.indexOf(look), ...(nameIsOwn() ? { n: playerName } : {}) });
    return `${GAME_LINK}#${more}`;
  }
  function openWhatsApp(message) {
    const address = `https://wa.me/?text=${encodeURIComponent(message)}`;
    if (!window.open(address, '_blank')) location.href = address;
  }
  function askByWhatsApp() {
    const now = openRoom('link');
    show('link'); waitInRoom(now);
    openWhatsApp(fillWords(words().message, { link: linkTo(now.code) }));
    if (typeof count === 'function') count('ask');
  }
  // From the result: a link to the same round, against this score. The room opens when the link is really given away: open(), once. Several friends may open it.
  function challenge(game) {
    const code = newCode(game.code), link = linkTo(code, game.score, game.buffet);
    let isOpen = false;
    return { link, open() { if (!isOpen) { isOpen = true; openChallenge(game, code); } } };
  }
  function openChallenge(game, code) {
    const now = openRoom('link', code);
    if (game.pile.every(dish => dish.landedAt >= 0)) record(game); // a result kept over a reload has lost the times
    sync(now, stateOf(game)).catch(() => {}); // the plate; without it the score in the link is enough
  }

  // ----- opening a friend's link -----
  function readLink() {
    const more = new URLSearchParams(location.hash.slice(1)), code = more.get('m'), score = Number(more.get('s'));
    if (!isCode(code) || isOwn(code)) return null;
    const isScore = Number.isInteger(score) && score > 0 && score <= 20000;
    return { code, name: cleanName(more.get('n')), look: ART.LOOKS[Number(more.get('g'))] || ART.LOOKS[0], phase: isScore ? 'over' : 'wait', score: isScore ? score : 0, log: [], buffet: Number(more.get('b')) || 1 };
  }
  async function openLink() {
    const friend = readLink();
    if (!friend) return false;
    history.replaceState(null, '', location.pathname + location.search); // read once
    const now = { kind: 'friend', code: friend.code, seat: 'b', friend };
    match = now; show('friend', now);
    try {
      const { other } = await sync(now, { phase: 'wait' });
      if (isGone(now) || now.phase === 'play' || !other || other.phase === 'left') return true;
      if (hasEnded(other) || !hasEnded(friend)) { now.friend = { ...other, name: friend.name || other.name, heardAt: Date.now() }; show('friend', now); }
    } catch { /* the link alone is enough for the round and the score */ }
    return true;
  }
  function playFriend() { // a friend who has played already waits for nothing: that round may wait a moment for the 3D world
    const now = match, start = () => { if (now && !isGone(now)) beginFriend(); };
    if (hooks.whenBuilt && hasEnded(now.friend)) hooks.whenBuilt(start); else start();
  }
  function beginFriend() {
    const { friend } = match, isHere = friend.heardAt && friend.age + Date.now() - friend.heardAt < MS.here && friend.phase !== 'over';
    const now = match, { code, isAgain } = now;
    if (hasEnded(friend)) begin(friend); else begin({ ...friend, isLive: true }, !isHere); // nobody there and no score yet: the bot, in the same round
    linked = { game: hooks.game(), isFirst: !isAgain, isAgainstFriend: !!now.rival, code, friend };
    if (!isAgain && typeof count === 'function') count('friend');
  }
  // Not beaten yet: Main lagi shows the friend and the score again, for the same dishes. The cross there, or the lobby, ends it.
  function offerAgain() {
    const last = linked, game = hooks.game();
    if (!last || last.isRefused || last.game !== game || !game.over || !hasEnded(last.friend) || game.score > last.friend.score) return false;
    leave(); // the round just played may not have told its score yet
    match = { kind: 'friend', code: last.code, seat: 'b', friend: last.friend, isAgain: true };
    show('friend', match);
    return true;
  }
  const isFromLink = game => !!linked && linked.game === game;
  const isFirstFromLink = game => isFromLink(game) && linked.isFirst;
  const isAgainstFriend = game => isFromLink(game) && linked.isAgainstFriend; // not when the bot stood in for a friend who was not there

  // ----- by handle -----
  const toHandle = value => String(value || '').trim().toLowerCase().replace(/^@/, '').replace(/[^a-z0-9_]/g, '').slice(0, 15);
  // The dice: a handle by chance, or the player's own. It only fills the box: a handle is for good, so it is claimed when it is
  // confirmed, or with the first invitation. One by chance that is taken already gives way to another; that costs no claim.
  const RANDOM_TRIES = 6;
  let isRandom = false, written = ''; // the handle the player wrote, back when the dice goes off
  const randomHandle = () => toHandle(Rival.defaultName(look, Math.random));
  function setRandom(on) { isRandom = on; part('own-dice').setAttribute('aria-pressed', String(on)); }
  function setHandle(handle) { part('own-handle').value = handle; part('own-text').textContent = words().you + handle; }
  function toggleDice() {
    const handle = part('own-handle').value;
    tell(words().askFriend);
    if (isRandom) setHandle(written || handle); else { written = handle; setHandle(randomHandle()); }
    setRandom(!isRandom);
  }
  // The pencil: the box takes the place of the handle and its two buttons, until Enter or a tap anywhere else. Claimed: neither pencil nor dice.
  let before = ''; // the handle when the box was opened
  function showHandleBox(isOpen) {
    part('own-handle').hidden = !isOpen; part('own-text').hidden = isOpen;
    part('own-edit').hidden = part('own-dice').hidden = isOpen || !!ownHandle();
  }
  function editHandle() {
    before = part('own-handle').value; tell(words().askFriend); showHandleBox(true);
    part('own-handle').focus(); part('own-handle').select();
  }
  function finishHandle() { // emptied or unchanged: as it was
    if (part('own-handle').hidden) return;
    showHandleBox(false);
    const handle = toHandle(part('own-handle').value) || before;
    setHandle(handle); if (handle !== before) setRandom(false);
  }
  // A slow answer about a handle is told only where it was asked: the player may have gone back meanwhile, or be in a round.
  const isOnWays = () => !part('people').hidden && !part('people-ways').hidden;
  const tellWays = message => { if (isOnWays()) tell(message); };
  async function claim() {
    const own = ownHandle();
    if (own) return own;
    let answer;
    for (let i = 0; i < RANDOM_TRIES; i++) {
      answer = await ask('claim', { handle: toHandle(part('own-handle').value) });
      if (answer.refused !== 'taken' || !isRandom || !isOnWays()) break;
      setHandle(randomHandle());
    }
    if (answer.refused) { tellWays(words()[answer.refused === 'full' ? 'handlesFull' : answer.refused === 'taken' ? 'taken' : 'badName']); return null; }
    keep(HANDLE_KEY, JSON.stringify({ handle: answer.handle, pass: answer.pass })); showHandle(); watchInbox();
    return answer;
  }
  function forgetHandle() { keep(HANDLE_KEY, 'null'); showHandle(); } // the server knows it no more: another can be taken
  async function saveHandle() { try { if (await claim()) tellWays(words().saved); } catch { tellWays(words().down); } }
  async function askByHandle() {
    const to = toHandle(part('handle').value);
    if (to.length < 3) { part('handle').focus(); return; }
    try {
      tell('...');
      const own = await claim();
      if (!own || !isOnWays()) return; // nobody is invited any more
      const now = openRoom('handle'); now.to = to;
      const answer = await ask('invite', { handle: own.handle, pass: own.pass, to, room: now.code, look });
      if (!isOnWays()) { if (!answer.refused) sync(now, { phase: 'left' }).catch(() => {}); return; } // the friend must not wait for nobody
      if (answer.refused) { tell(fillWords(words()[{ unknown: 'unknown', self: 'self' }[answer.refused] || 'busy'], { name: to })); return; }
      show('handle', now); waitInRoom(now);
    } catch (error) { if (error.status === 403) forgetHandle(); tellWays(words()[error.status === 429 ? 'full' : 'down']); }
  }
  let inviting = null, isWatching = false, touchedAt = Date.now();
  const answered = new Set();
  async function watchInbox() { // only with a handle, with the page in sight, between rounds, and not for ever
    if (isWatching || !isAvailable()) return;
    isWatching = true;
    while (ownHandle()) {
      const isFree = document.visibilityState !== 'hidden' && !hooks.isPlaying() && !match && !isQuiet() && Date.now() - touchedAt < IDLE_MINUTES * 60000;
      if (isFree) {
        try {
          const { handle, pass } = ownHandle(), { invite } = await ask('inbox', { handle, pass });
          inviting = invite && !answered.has(invite.room) && !hooks.isPlaying() && !match && !isQuiet() ? invite : null;
        } catch (error) { if (error.status === 403) { forgetHandle(); break; } }
      } else inviting = null;
      showInvite();
      await pause(MS.inbox);
    }
    isWatching = false;
  }
  let isFriendUp = false; // a friend's invitation may have to wait until the player is free
  let invitedAt = 0, invitedBy = '', focusBefore = null; // since when the question is up: a thumb that was on its way there does not answer it
  function showInvite() { // one question at a time: a friend's comes first
    if (!inviting) isFriendUp = false;
    const friend = isFriendUp && !isJoining ? inviting : null, who = friend ? null : seeking, by = who ? `${who.id} ${who.isLine}` : friend ? friend.room : '';
    const box = part('invite'), isLine = !!who && who.isLine, isNew = by !== invitedBy;
    for (const id of ['yes', 'no', 'quiet']) part(`invite-${id}`).hidden = isJoining || !!(who && who.isGone);
    if (by) {
      part('invite-name').textContent = who ? isLine ? shorten(who.name || words().someone) : who.name || words().someone : `@${friend.from}`;
      part('invite-line').textContent = isJoining ? '...' : words()[friend ? 'invites' : who.isGone ? 'gone' : 'seeks'];
    }
    if (!isNew) return;
    invitedBy = by; invitedAt = Date.now();
    box.hidden = true; if (by) void box.offsetWidth; // the motion and the time left begin anew
    box.setAttribute('data-form', isLine ? 'line' : 'card'); box.hidden = !by;
    if (by && !isLine) {
      const face = (who || friend).look;
      part('invite-face').hidden = !ART.LOOKS.includes(face); if (ART.LOOKS.includes(face)) paintFace(part('invite-face'), 'calm', face);
      focusBefore = document.activeElement; box.focus(); // or Enter would still press what lies beneath
      if (hooks.arrived) hooks.arrived();
    } else if (focusBefore) { if (!by && focusBefore.focus) focusBefore.focus(); focusBefore = null; }
  }
  const INVITE_DEAF_MS = 900; // the card has landed by then
  const isDeaf = () => Date.now() - invitedAt < INVITE_DEAF_MS || isJoining;
  function answerInvite(isYes) {
    if (isDeaf()) return;
    if (!isFriendUp && seeking) { if (isYes) joinSeeker(); else closeSeeker(Infinity); return; }
    const invite = isFriendUp ? inviting : null;
    if (!invite) return;
    answered.add(invite.room); inviting = null; showInvite();
    ask('inbox', { ...ownHandle(), answered: invite.room, ...(isYes ? {} : { declined: true }) }).catch(() => {});
    if (!isYes) return;
    hooks.toStart(); // out of whatever is open
    match = { kind: 'invited', code: invite.room, seat: 'b' };
    begin({ name: invite.from, look: invite.look, phase: 'play', log: [], isLive: true, buffet: invite.buffet });
  }

  // ----- how many are online: the server's own number, without this player. Not known: nothing is shown. -----
  let online = null, onlineAt = 0, screen = '';
  function showOnline() { // on the way to somebody, then while looking for one: never both
    for (const [id, where] of [['find-online', 'choose'], ['wait-online', 'finding']]) {
      part(id).setAttribute('data-n', String(online)); // 0: the dot is grey
      part(id).textContent = online !== null ? fillWords(words().online, { n: formatScore(online) }) : '';
      part(id).hidden = online === null || screen !== where;
    }
  }
  async function sayOnline() {
    onlineAt = Date.now();
    try { const answer = await ask('online', {}); online = Number.isInteger(answer.online) && answer.online >= 0 ? answer.online : null; seekers = Array.isArray(answer.seekers) ? answer.seekers : []; } catch { online = null; seekers = []; }
    showOnline();
  }
  async function keepOnline() { // while the page is in sight and somebody is there
    for (;;) {
      if (document.visibilityState !== 'hidden' && (hooks.isPlaying() || Date.now() - touchedAt < IDLE_MINUTES * 60000)) await sayOnline(); else { online = null; seekers = []; showOnline(); }
      for (let waited = 0; waited < (seeking ? MS.asking : MS.online); waited += 500) await pause(500);
    }
  }

  // ----- the screen: the ways to a person, or who is waited for. One thing at a time. -----
  function tell(message) { part('people-note').textContent = message; }
  function showHandle() {
    const own = ownHandle();
    if (own) setHandle(own.handle);
    else if (!part('own-handle').value) {
      const handle = toHandle(playerName), isShort = handle.length < 3; // a name of emoji, say
      setHandle(isShort ? randomHandle() : handle); setRandom(isShort || !nameIsOwn());
    }
    part('own-save').hidden = !!own; showHandleBox(false);
  }
  function show(what, now) {
    const isWaiting = ['finding', 'link', 'handle'].includes(what), isFriend = what === 'friend';
    part('people').hidden = false; part('start').inert = part('result').inert = true;
    part('people-choose').hidden = what !== 'choose';
    part('people-ways').hidden = part('people-back').hidden = what !== 'ways'; part('people-close').hidden = what === 'ways';
    part('people-dots').hidden = !isWaiting;
    screen = what; showOnline(); if (what === 'choose' && Date.now() - onlineAt > 10000) sayOnline();
    part('people-go').hidden = !isFriend;
    part('people-bot').hidden = what === 'choose' || what === 'ways' || isFriend;
    part('people-face').hidden = !isFriend;
    if (what === 'ways') { showHandle(); tell(words().askFriend); return; }
    if (isFriend) {
      const { name, score, look: face } = now.friend, who = name || words().someone;
      tell(fillWords(hasEnded(now.friend) ? words().dare : words().asks, { name: who, score: formatScore(score) }));
      paintFace(part('people-face'), 'calm', face);
      return;
    }
    tell(fillWords(words()[what], { name: now && now.to ? now.to : '' }));
  }
  function hide() { part('people').hidden = true; part('start').inert = part('result').inert = false; }
  function choose() { // a new round: against whom? False when there is only the bot (no server from disk)
    if (!hooks || !isAvailable()) return false;
    if (offerAgain()) return true;
    show('choose');
    return true;
  }
  function close() { // the round on the result behind it may still wait for the other's score: only what is waited for here ends
    if (match && match.phase !== 'play') leave();
    hide(); hooks.closed();
  }
  function goBack() { if (part('people-ways').hidden) close(); else show('choose'); }
  function playBot() { // now, and in the round of the link, so that the friend who comes later finds a score
    const now = match;
    if (now && now.kind === 'link' && now.phase !== 'play') { begin(null, true); return; }
    leave(); hide(); hooks.play({ code: null, rival: null });
  }

  function start(given) { // called once by main.js. hooks: play, game, isPlaying, canAsk, canStay, hold, settled, closed, toStart, and whenBuilt(start) if a round may wait for the 3D world
    hooks = given;
    if (!isAvailable()) return false;
    part('pick-bot').addEventListener('click', playBot);
    part('pick-friend').addEventListener('click', () => show('ways'));
    part('people-back').addEventListener('click', goBack);
    part('people-close').addEventListener('click', close);
    part('people-go').addEventListener('click', playFriend);
    part('people-bot').addEventListener('click', playBot);
    part('find').addEventListener('click', find);
    part('ask-whatsapp').addEventListener('click', askByWhatsApp);
    part('ask-handle').addEventListener('submit', event => { event.preventDefault(); askByHandle(); });
    part('own-dice').addEventListener('click', toggleDice);
    part('own-edit').addEventListener('click', editHandle);
    part('own-handle').addEventListener('blur', finishHandle);
    part('own-row').addEventListener('submit', event => { event.preventDefault(); finishHandle(); saveHandle(); });
    part('invite-yes').addEventListener('click', () => answerInvite(true));
    part('invite-no').addEventListener('click', () => answerInvite(false));
    part('invite-quiet').addEventListener('click', () => { if (!isDeaf()) setQuiet(true); });
    part('asks-start').hidden = false;
    part('asks-start').addEventListener('click', () => setQuiet(!isQuiet()));
    window.addEventListener('pointerdown', event => { touchedAt = Date.now(); if (event.target !== part('own-handle')) finishHandle(); }, true);
    window.addEventListener('keydown', event => { // the card is on top: Escape closes it alone
      if (event.key !== 'Escape' || part('invite').hidden) return;
      event.stopImmediatePropagation(); answerInvite(false);
    }, true);
    window.addEventListener('keydown', event => { if (event.key === 'Escape' && !part('people').hidden) goBack(); });
    window.addEventListener('hashchange', () => { if (readLink() && !hooks.isPlaying()) { leave(); hooks.toStart(); openLink(); } });
    watchInbox(); keepOnline(); keepAsking();
    return true;
  }
  return { start, player, join, choose, isAvailable, openLink, hasLink: () => isAvailable() && !!readLink(), leave, record, stepRival, resultOf, challenge, isFirstFromLink, isAgainstFriend, newCode, seedOf, createRival, toHandle, linkTo, get match() { return match; } };
})();
if (typeof module !== 'undefined') module.exports = { Duel };
