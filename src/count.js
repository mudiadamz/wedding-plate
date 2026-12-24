'use strict';
// Four anonymous numbers: opened, player, finished, send. Each is "+1 for today at this address"; nothing about the player goes with it.
// Never counted: the page anywhere but on its public addresses, a browser that a script drives (our own checks, robots), and a
// browser that once opened it with ?uji (?uji=off undoes it).
const COUNTER = 'https://abacus.jasoncameron.dev/hit/piring-kondangan';
const COUNTED_ADDRESSES = new Map([['piring.admuiux.com', 'piring'], ['piring-kondangan.vercel.app', 'vercel']]);
const TESTER_KEY = 'piring-kondangan.tester', PLAYED_KEY = 'piring-kondangan.played';

function jakartaDay(now) { return new Date(now + 7 * 3600 * 1000).toISOString().slice(0, 10); } // UTC+7, no summer time

function isCounted() {
  if (!COUNTED_ADDRESSES.has(location.hostname) || navigator.webdriver) return false;
  const uji = new URLSearchParams(location.search).get('uji');
  try {
    if (uji === 'off') localStorage.removeItem(TESTER_KEY);
    else if (uji !== null) localStorage.setItem(TESTER_KEY, '1');
    return !localStorage.getItem(TESTER_KEY);
  } catch { return uji === null || uji === 'off'; } // no storage: only this link decides
}

function count(name) {
  if (!isCounted()) return;
  try {
    fetch(`${COUNTER}/${name}.${COUNTED_ADDRESSES.get(location.hostname)}.${jakartaDay(Date.now())}`,
      { mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true })
      .catch(() => {}); // offline or the counter is down: the game goes on
  } catch { /* an old browser */ }
}

let playedInMemory = false; // when the browser allows no storage
function countPlayer() { // the first round ever started in this browser, at this address
  if (!isCounted() || playedInMemory) return;
  playedInMemory = true;
  try {
    if (localStorage.getItem(PLAYED_KEY)) return;
    localStorage.setItem(PLAYED_KEY, '1');
  } catch { /* counted once for each time the page is opened */ }
  count('player');
}

if (typeof module !== 'undefined') module.exports = { jakartaDay, isCounted, count, countPlayer };
