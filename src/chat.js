'use strict';
// The chat of the lobby (api/chat.js): everybody with the game open can read, write and put up a challenge that one tap accepts.
// Only text goes into the page, never HTML. The game plays without this file, without its server, and with the chat switched off.
const Chat = (() => {
  const ADDRESS = '/api/chat', HIDDEN_KEY = 'piring-kondangan.chat-hidden', SEEN_KEY = 'piring-kondangan.chat-seen';
  const MS = { open: 4000, lobby: 60000, reply: 8000, take: 1200, deaf: 500, idle: 600000 }, TAKES = 5;
  const PICTURES = {
    accept: 'M5 12.5l4.5 4.5L19 7.5', cancel: 'M6 6l12 12M18 6L6 18',
    hide: 'M3 12s3.4-6 9-6 9 6 9 6-3.4 6-9 6-9-6-9-6zM5 4l14 16',
  };
  const part = id => document.getElementById(id), words = () => WORDS.chat;
  const pause = ms => new Promise(done => setTimeout(done, ms));
  const kept = {}; // when the browser allows no storage
  const read = key => { try { return localStorage.getItem(key) ?? kept[key] ?? null; } catch { return kept[key] ?? null; } };
  const keep = (key, value) => { kept[key] = value; try { localStorage.setItem(key, value); } catch { /* for this visit */ } };
  let messages = [], painted = '', paintedAt = 0, askedAt = -Infinity, touchedAt = Date.now();
  let dare = null, isBusy = false, turn = 0; // dare: the id of the own challenge; isBusy: a match is being made; turn: grows when the panel closes

  const isOpen = () => !part('chat').hidden;
  function readHidden() { try { const list = JSON.parse(read(HIDDEN_KEY)); return Array.isArray(list) ? list : []; } catch { return []; } }
  const seen = () => { const hidden = readHidden(); return messages.filter(({ from }) => !hidden.includes(from)); };

  async function ask(action, more = {}) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), MS.reply);
    try {
      const response = await fetch(ADDRESS, { method: 'POST', signal: stop.signal, credentials: 'omit', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, player: Duel.player(), name: playerName, buffet: Rules.BUFFET, ...more }) });
      if (!response.ok) throw new Error(`chat ${response.status}`);
      return await response.json();
    } finally { clearTimeout(timer); }
  }

  // ----- the screen -----
  const tell = message => { part('chat-note').textContent = message; };
  function button(kind, label, run) {
    const made = document.createElement('button'), picture = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    made.type = 'button'; made.className = `icon ${kind}`; made.setAttribute('aria-label', label);
    picture.setAttribute('viewBox', '0 0 24 24'); picture.setAttribute('aria-hidden', 'true'); line.setAttribute('d', PICTURES[kind]);
    picture.append(line); made.append(picture);
    made.addEventListener('click', () => { if (Date.now() - paintedAt > MS.deaf) run(); }); // the lines have just moved under the thumb
    return made;
  }
  function row({ id, from, name, text, isDare, isMine }) {
    const item = document.createElement('li'), put = (tag, value) => { const made = document.createElement(tag); made.textContent = value; return made; };
    const line = document.createElement('p');
    line.append(put('b', name), put('span', isDare ? words().dares : text));
    item.className = [isDare && 'dare', isMine && 'mine'].filter(Boolean).join(' ');
    item.append(line);
    if (!isMine) item.append(button('hide', fillWords(words().hide, { name }), () => hide(from)));
    if (isDare) item.append(isMine ? button('cancel', words().cancel, takeBack) : button('accept', fillWords(words().accept, { name }), () => take(id)));
    return item;
  }
  function paint() {
    const list = seen(), newest = list.find(({ isMine }) => !isMine), now = JSON.stringify(list);
    if (isOpen() && newest) keep(SEEN_KEY, newest.id);
    part('chat-dot').hidden = !newest || newest.id === read(SEEN_KEY);
    part('chat-shown').hidden = !readHidden().length;
    part('chat-dare').disabled = !!dare || isBusy;
    if (now === painted) return;
    painted = now; paintedAt = Date.now();
    part('chat-list').replaceChildren(...list.map(row));
  }
  function show(answer) { // what the server says. False when the chat is closed
    askedAt = Date.now();
    if (answer.closed) {
      part('chat-open').hidden = true; messages = []; dare = null; paint();
      if (isOpen()) { if (answer.closed === 'off') close(); else tell(words().rest); }
      return false;
    }
    part('chat-open').hidden = false;
    if (answer.refused) { tell(words()[answer.refused] || ''); return true; }
    if (answer.messages) {
      messages = answer.messages;
      if (dare && !messages.some(({ id }) => id === dare)) dare = null; // its three minutes are over
      paint();
      if (isOpen() && !isBusy) tell(seen().length ? '' : words().empty);
    }
    return true;
  }

  // ----- writing, and a sender the player does not want to see: hidden on this phone only -----
  async function send(event) {
    event.preventDefault();
    const box = part('chat-text'), text = box.value.trim();
    if (!text || isBusy) return;
    try { const answer = await ask('say', { text }); show(answer); if (answer.messages && box.value.trim() === text) box.value = ''; } catch { tell(WORDS.people.down); }
  }
  function hide(from) { keep(HIDDEN_KEY, JSON.stringify([...readHidden(), from].slice(-200))); paint(); }
  function showAll() { keep(HIDDEN_KEY, '[]'); paint(); }

  // ----- a challenge -----
  const unlock = () => { if (typeof Sound !== 'undefined') Sound.unlock(); }; // inside the tap: the round starts later, by itself
  async function putUp() {
    if (dare || isBusy) return;
    unlock();
    const now = turn;
    try {
      const answer = await ask('dare');
      if (now !== turn) { if (answer.dare) ask('undare', { id: answer.dare }).catch(() => {}); return; }
      dare = answer.dare || null; show(answer);
    } catch { tell(WORDS.people.down); }
  }
  function takeBack() {
    if (!dare) return;
    const id = dare; dare = null; messages = messages.filter(message => message.id !== id); paint();
    ask('undare', { id }).catch(() => {});
  }
  async function join(match) { // both come into the room; who comes alone goes back to the chat
    const now = turn;
    if (await Duel.join(match, () => now === turn)) return true;
    if (now === turn) tell(words().gone);
    return false;
  }
  async function take(id) {
    if (isBusy) return;
    unlock(); if (dare) takeBack();
    const now = turn; isBusy = true; tell('...'); paint();
    try {
      let answer = { waiting: true };
      for (let i = 0; i < TAKES && answer.waiting && now === turn; i++) { answer = await ask('take', { id }); if (answer.waiting) await pause(MS.take); }
      if (now !== turn) return;
      if (answer.match) await join(answer.match);
      else if (answer.closed || answer.refused) show(answer);
      else { messages = messages.filter(message => message.id !== id); tell(words().gone); }
    } catch { if (now === turn) tell(WORDS.people.down); } finally { isBusy = false; paint(); }
  }

  // ----- only while the lobby is in sight: often with the chat open, now and then for the dot -----
  async function look() {
    askedAt = Date.now();
    try {
      const now = turn, answer = await ask('read', { isPeek: !isOpen(), ...(dare ? { dare } : {}) });
      if (now !== turn && !answer.closed) { askedAt = -Infinity; return; } // opened or closed meanwhile
      show(answer);
      if (!answer.match) return;
      isBusy = true; dare = null; tell('...'); paint();
      await join(answer.match);
      isBusy = false; paint();
    } catch { isBusy = false; if (isOpen()) tell(WORDS.people.down); }
  }
  const isLobby = () => isOpen() || (!part('start').hidden && !part('start').inert);
  async function keepLooking() {
    for (;;) {
      if (!isBusy && isLobby() && document.visibilityState !== 'hidden' && Date.now() - touchedAt < MS.idle && Date.now() - askedAt >= (isOpen() ? MS.open : MS.lobby)) await look();
      await pause(500);
    }
  }
  function open() {
    turn++; part('chat').hidden = false; part('start').inert = true;
    painted = ''; paint(); tell(seen().length ? '' : '...'); askedAt = -Infinity;
    part('chat-close').focus(); // not the box: that would bring up the keyboard
  }
  function close() {
    if (!isOpen()) return;
    turn++; takeBack();
    part('chat').hidden = true; part('start').inert = false; part('chat-text').blur();
  }
  function start() { // called once by main.js
    if (typeof Duel === 'undefined' || !Duel.isAvailable()) return; // the button stays hidden
    part('chat-open').addEventListener('click', open);
    part('chat-close').addEventListener('click', () => { close(); part('chat-open').focus(); });
    part('chat-form').addEventListener('submit', send);
    part('chat-dare').addEventListener('click', putUp);
    part('chat-shown').addEventListener('click', showAll);
    window.addEventListener('pointerdown', () => { touchedAt = Date.now(); }, true);
    window.addEventListener('keydown', event => { touchedAt = Date.now(); if (event.key === 'Escape' && isOpen()) close(); });
    keepLooking();
  }
  return { start, close, isOpen };
})();
if (typeof module !== 'undefined') module.exports = { Chat };
