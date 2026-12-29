'use strict';
// The player's own photo in place of the drawn guest, on their own screen and on the picture they send themselves. It never leaves the
// phone by itself: no other file reads it, and the leaderboard, the chat and a match go on telling the drawn guest (look).
const Photo = (() => {
  const KEY = 'piring-kondangan.photo', SIDE = 256, HALFWAY = 1024, QUALITY = .85;
  const MOST_BYTES = 60e6, WAIT_SECONDS = 15, NOTE_SECONDS = 5;
  const part = id => document.getElementById(id);
  let turn = 0, noteTimer = null; // turn: a slow photo gives way to what was chosen after it

  function open(address) { // an image, turned as its camera held it; fails when the browser cannot read it
    return new Promise((done, fail) => {
      const image = new Image(), timer = setTimeout(() => fail(new Error('photo: too slow')), WAIT_SECONDS * 1000);
      image.onload = () => { clearTimeout(timer); if (image.naturalWidth && image.naturalHeight) done(image); else fail(new Error('photo: empty')); };
      image.onerror = () => { clearTimeout(timer); fail(new Error('photo: not readable')); };
      image.src = address;
    });
  }
  function square(image, wide, high, side) { // the middle of it
    const canvas = document.createElement('canvas'), c = canvas.getContext('2d'), from = Math.min(wide, high);
    canvas.width = canvas.height = side;
    c.fillStyle = '#EDD6DC'; c.fillRect(0, 0, side, side); // behind a see-through picture
    c.imageSmoothingQuality = 'high';
    c.drawImage(image, (wide - from) / 2, (high - from) / 2, from, from, 0, 0, side, side);
    return canvas;
  }
  // A small new JPEG: only the pixels go into it, so nothing of where and when the photo was taken.
  async function make(file) {
    if (!file || !file.size || file.size > MOST_BYTES || (file.type && !/^image\/(?!svg)/.test(file.type))) throw new Error('photo: not a photo');
    const address = URL.createObjectURL(file);
    try {
      const image = await open(address), half = square(image, image.naturalWidth, image.naturalHeight, HALFWAY); // in two steps, or it gets grainy
      image.src = ''; // a photo of 48 megapixels takes some 190 MB: given back now, or an iPhone may throw the whole page away
      const small = square(half, HALFWAY, HALFWAY, SIDE).toDataURL('image/jpeg', QUALITY);
      half.width = half.height = 0;
      if (!isPhoto(small)) throw new Error('photo: no picture came out');
      return small;
    } finally { URL.revokeObjectURL(address); }
  }
  const isPhoto = value => typeof value === 'string' && value.length > 100 && value.length < 300000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value);

  function show(image) {
    ART.setOwnPhoto(image); sprites.clear();
    part('look').setAttribute('aria-valuetext', image ? WORDS.photo.own : WORDS.looks[look]);
    paintPictures(); forgetStill();
  }
  function tell(message) {
    clearTimeout(noteTimer);
    part('photo-note').textContent = message; part('photo-note').hidden = false;
    noteTimer = setTimeout(() => { part('photo-note').hidden = true; }, NOTE_SECONDS * 1000);
  }
  function forget() { try { localStorage.removeItem(KEY); } catch { /* nothing is kept there */ } }
  async function use(file) { // whatever goes wrong, the face that was there stays
    const now = ++turn;
    try {
      const small = await make(file), image = await open(small);
      if (now !== turn) return;
      let isKept = true;
      try { localStorage.setItem(KEY, small); } catch { isKept = false; forget(); } // full or blocked: for this visit; not the old one the next time
      show(image); tell(isKept ? WORDS.photo.only : WORDS.photo.visit);
    } catch (error) { if (now === turn) tell(WORDS.photo.failed); console.info('No photo:', error && error.message); }
  }
  function drop() { // back to the drawn guest, and the photo is gone from the phone. False when there was none
    if (!ART.hasOwnPhoto()) return false;
    turn++; forget(); show(null); part('photo-note').hidden = true;
    return true;
  }
  async function restore() {
    let small = null; const now = turn;
    try { small = localStorage.getItem(KEY); } catch { /* blocked */ }
    if (!small) return;
    try { if (!isPhoto(small)) throw new Error('photo: broken'); const image = await open(small); if (now === turn) show(image); } catch { if (now === turn) forget(); }
  }
  let isPicking = false; // the phone's camera or gallery may be open, or its photo is still being made: nothing else comes up now
  let ready = Promise.resolve(); // settled once the photo of the last visit is there, or is not
  function start() { // called once by main.js
    part('photo').hidden = false;
    part('photo').addEventListener('click', () => { isPicking = true; part('photo-file').click(); }); // the phone asks: gallery or camera
    part('photo-file').addEventListener('cancel', () => { isPicking = false; });
    window.addEventListener('pointerdown', () => { isPicking = false; }, true); // the page is touched again, on a phone that does not tell
    part('photo-file').addEventListener('change', event => { const [file] = event.target.files; if (file) use(file).finally(() => { isPicking = false; }); else isPicking = false; event.target.value = ''; }); // the same photo can be picked again
    ready = restore();
  }
  return { start, use, drop, get isPicking() { return isPicking; }, get ready() { return ready; } };
})();
if (typeof module !== 'undefined') module.exports = { Photo };
