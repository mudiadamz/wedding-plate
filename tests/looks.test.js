'use strict';
// The guests a player can choose: the same in the drawings, the words and the page.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const page = vm.createContext({});
for (const name of ['src/words.js', 'src/drawings.js']) vm.runInContext(read(name), page, { filename: name });
const { looks, LOOKS } = vm.runInContext('({ looks: WORDS.looks, LOOKS: ART.LOOKS })', page);
const html = read('index.html');

test('many guests to choose from, each a cowok, a cewek or a hijab, the first the one a new player has', () => {
  assert.ok(LOOKS.length >= 12);
  assert.deepEqual([...LOOKS.slice(0, 3)], ['cowok', 'cewek', 'hijab']);
  const base = vm.runInContext('ART.baseLook', page), like = vm.runInContext('ART.lookLike', page);
  for (const look of LOOKS) assert.ok(['cowok', 'cewek', 'hijab'].includes(base(look)), look);
  for (const kind of ['cowok', 'cewek', 'hijab']) for (const r of [0, .5, .99]) assert.equal(base(like(kind, () => r)), kind);
});

test('each guest has its word, and a button on the start screen with that word', () => {
  for (const look of LOOKS) {
    assert.ok(looks[look], look);
    assert.match(html, new RegExp(`data-look="${look}"><canvas aria-hidden="true"></canvas><span>${looks[look]}</span>`), look);
  }
  assert.equal([...html.matchAll(/class="look"/g)].length, LOOKS.length);
  assert.ok(html.includes(`aria-label="${looks.choose}"`));
});

test('the first guest is the one chosen before anything is kept', () => {
  assert.match(html, /aria-checked="true" data-look="cowok"/);
  assert.equal([...html.matchAll(/aria-checked="true"/g)].length, 1);
});
