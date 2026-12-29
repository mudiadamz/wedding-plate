'use strict';
// The inline script in index.html: what it does when a script of the game does not arrive.
const test = require('node:test'), assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..'), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const inline = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const files = [...html.matchAll(/<script src="\.\/(src\/[^"]+)"/g)].map(found => found[1]);
const PLAYS_WITHOUT = ['src/card-art.js', 'src/chat.js', 'src/count.js', 'src/duel.js', 'src/food3d.js', 'src/leaderboard.js', 'src/photo.js', 'src/qr.js', 'src/set3d.js', 'src/share-card.js', 'src/sound.js', 'src/world3d.js'];

// Loads the page with one file lost; says how often it reloads itself. The store lives on from one load to the next.
function reloadsWithout(file, store = new Map(), setItem = (key, value) => store.set(key, value)) {
  const heard = {}, listen = (type, listener) => { heard[type] = listener; };
  let reloads = 0;
  vm.runInNewContext(inline, { window: { addEventListener: listen }, document: { addEventListener: listen }, setTimeout() {},
    location: { reload() { reloads++; } }, sessionStorage: { getItem: key => store.get(key) ?? null, setItem, removeItem: key => store.delete(key) } });
  if (file) heard.error({ target: { tagName: 'SCRIPT', src: `https://piring.admuiux.com/${file}` } });
  else heard.DOMContentLoaded();
  return reloads;
}

test('every file in src is on the page, after the inline script', () => {
  assert.deepEqual([...files].sort(), fs.readdirSync(path.join(root, 'src')).map(name => `src/${name}`).sort());
  assert.ok(html.indexOf('<script>') < html.search(/<script src|<link rel="stylesheet"/));
});
test('the page reloads for every script but those the game plays without', () => {
  assert.deepEqual(files.filter(file => !reloadsWithout(file)).sort(), PLAYS_WITHOUT);
});
test('it reloads itself once in a row, and again only after a good load', () => {
  const store = new Map();
  assert.deepEqual(['src/main.js', 'src/main.js', 'src/art.js', null, 'src/main.js'].map(file => reloadsWithout(file, store)), [1, 0, 0, 0, 1]);
});
test('it never reloads itself when the browser keeps no note of it', () => {
  assert.equal(reloadsWithout('src/main.js', new Map(), () => {}), 0);
  assert.equal(reloadsWithout('src/main.js', new Map(), () => { throw new Error('no storage'); }), 0);
});
