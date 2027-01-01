'use strict';
// Anonymous numbers: opened, player, finished, send, and who comes back: again, day1, week1. A round given to a friend: send or
// copy from the result, ask from the lobby; friend: a round begun from such a link, friendDone: played to its end. Each is "+1 for today at this
// address"; nothing about the player goes with it. The days of the first and the last round stay on the phone.
// Never counted: the page anywhere but on its public addresses, a browser that a script drives (our own checks, robots), and a
// browser that once opened it with ?uji (?uji=off undoes it).
const COUNTER = 'https://abacus.jasoncameron.dev/hit/piring-kondangan';
const COUNTED_ADDRESSES = new Map([['piring.admuiux.com', 'piring'], ['piring-kondangan.vercel.app', 'vercel']]);
const TESTER_KEY = 'piring-kondangan.tester';
const PLAYED_KEY = 'piring-kondangan.played'; // the day of the first round; '1' from before days were kept
const LAST_PLAYED_KEY = 'piring-kondangan.last-played'; // the last day with a round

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

let countedDay = ''; // of this visit, also when the browser allows no storage
// Called as each round starts. player: the first round ever in this browser, at this address. again: the first round of a later
// day. With it day1, on the day right after the first, and week1, once, on the first return within seven days.
function countPlayer() {
  if (!isCounted()) return;
  const today = jakartaDay(Date.now());
  if (countedDay === today) return;
  const isNewVisit = !countedDay;
  countedDay = today;
  let first = null, last = null;
  try {
    first = localStorage.getItem(PLAYED_KEY); last = localStorage.getItem(LAST_PLAYED_KEY);
    localStorage.setItem(PLAYED_KEY, first || today);
    localStorage.setItem(LAST_PLAYED_KEY, today);
  } catch { // nothing is kept: a player once for each time the page is opened, and never a return
    if (isNewVisit && !first) count('player');
    return;
  }
  if (!first) { count('player'); return; }
  if (first === today || (last && last >= today)) return; // counted today, or the phone's clock went back
  count('again');
  if (first === '1') return; // played before days were kept: how long ago is not known
  const days = Math.round((Date.parse(today) - Date.parse(first)) / 86400000);
  if (days === 1) count('day1');
  if (days >= 1 && days <= 7 && last === first) count('week1');
}

if (typeof module !== 'undefined') module.exports = { jakartaDay, isCounted, count, countPlayer };
