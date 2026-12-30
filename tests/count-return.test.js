'use strict';
// Who comes back: again, day1 and week1, each on the right day and never twice.
const test = require('node:test'), assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../src/count.js'), 'utf8');
const PLAYED = 'piring-kondangan.played', LAST = 'piring-kondangan.last-played';

// One phone; visit(day) opens the page anew at that Jakarta time and gives back what a round started there sends.
function phone({ kept = {}, canRead = true, canWrite = true, search = '' } = {}) {
  const store = new Map(Object.entries(kept)), clock = { now: 0 };
  const refuse = () => { throw new Error('no storage'); };
  const localStorage = {
    getItem: canRead ? key => store.get(key) ?? null : refuse,
    setItem: canWrite ? (key, value) => { store.set(key, String(value)); } : refuse,
    removeItem: key => store.delete(key),
  };
  class PhoneDate extends Date { static now() { return clock.now; } }
  function open() {
    const sent = [], module = { exports: {} };
    vm.runInNewContext(source, { module, navigator: {}, URLSearchParams, Date: PhoneDate, localStorage,
      location: { hostname: 'piring.admuiux.com', search }, fetch: to => { sent.push(to); return Promise.resolve(); } });
    return (day, time = '20:00') => {
      clock.now = Date.parse(`${day}T${time}:00+07:00`);
      const before = sent.length;
      module.exports.countPlayer();
      return sent.slice(before).map(to => {
        const [what, address, counted] = to.split('/').pop().split('.');
        assert.equal(address, 'piring'); assert.equal(counted, day);
        return what;
      });
    };
  }
  return { store, open, visit: (day, time) => open()(day, time) };
}

test('back the next day: again, day1 and week1, and only once that day', () => {
  const mine = phone();
  assert.deepEqual(mine.visit('2026-12-31', '12:05'), ['player']);
  assert.deepEqual(mine.visit('2026-12-31', '23:59'), []);
  assert.deepEqual(mine.visit('2027-01-01', '00:01'), ['again', 'day1', 'week1']);
  assert.deepEqual(mine.visit('2027-01-01'), []);
  assert.deepEqual(mine.visit('2027-01-02'), ['again']);
});

test('back on the seventh day is within the week, on the eighth it is not', () => {
  const seventh = phone(); seventh.visit('2026-12-31');
  assert.deepEqual(seventh.visit('2027-01-07'), ['again', 'week1']);
  const eighth = phone(); eighth.visit('2026-12-31');
  assert.deepEqual(eighth.visit('2027-01-08'), ['again']);
  assert.deepEqual(eighth.visit('2027-01-09'), ['again']);
});

test('a player from before days were kept comes back as again, never as day1, week1 or a new player', () => {
  const old = phone({ kept: { [PLAYED]: '1' } });
  assert.deepEqual(old.visit('2027-01-01'), ['again']);
  assert.deepEqual(old.visit('2027-01-01'), []);
  assert.deepEqual(old.visit('2027-01-02'), ['again']);
  assert.equal(old.store.get(PLAYED), '1');
});

test('a page left open over midnight counts the new day once', () => {
  const round = phone().open();
  assert.deepEqual(round('2026-12-31', '23:58'), ['player']);
  assert.deepEqual(round('2027-01-01', '00:02'), ['again', 'day1', 'week1']);
  assert.deepEqual(round('2027-01-01', '00:04'), []);
});

test('a clock that goes back counts nothing', () => {
  const mine = phone(); mine.visit('2027-01-02'); mine.visit('2027-01-03');
  assert.deepEqual(mine.visit('2027-01-01'), []);
});

test('nothing kept: a player once a visit, never a return', () => {
  const round = phone({ canRead: false, canWrite: false }).open();
  assert.deepEqual(round('2026-12-31'), ['player']);
  assert.deepEqual(round('2027-01-01'), []);
});

test('a full storage does not turn an old player into a new one', () => {
  assert.deepEqual(phone({ kept: { [PLAYED]: '2026-12-31', [LAST]: '2026-12-31' }, canWrite: false }).visit('2027-01-01'), []);
});

test('a tester keeps no day and is not counted', () => {
  const tester = phone({ search: '?uji' });
  assert.deepEqual(tester.visit('2026-12-31'), []);
  assert.equal(tester.store.has(PLAYED), false);
});
