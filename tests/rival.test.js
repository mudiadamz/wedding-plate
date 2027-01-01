'use strict';
// The other guest plays on the game's own rules, at the same buffet, about as well as the player.
// `node tests/rival.test.js calibrate` measures the table of skills again.
const test = require('node:test');
const assert = require('node:assert/strict');
const { Rival } = require('../src/rival.js');
const { Rules } = require('../src/rules.js');

const medianScore = (skill, rounds) => {
  const scores = Array.from({ length: rounds }, (_, i) => { const r = Rival.create(1000 + i * 37, skill, {}); Rival.finish(r); return r.game.score; });
  return scores.sort((a, b) => a - b)[Math.floor(rounds / 2)];
};

if (process.argv[2] === 'calibrate') {
  console.log(JSON.stringify(Rival.SKILLS.map(skill => medianScore(skill, 400))));
} else {
  test('the bot has no name, town or face made up for it: nothing passes it off as a person', () => {
    assert.equal(Rival.identity, undefined);
    assert.equal(Rival.CITIES, undefined);
  });

  test('the rival is at the same buffet: the same dishes and the same camera as the player', () => {
    const rival = Rival.create(42, .5, {}), alone = Rules.createGame(42), dishes = [], seen = [], visits = [];
    while (rival.game.time < 20 && !rival.game.over) {
      Rival.step(rival, 1 / 60); Rules.step(alone, 1 / 60);
      for (const dish of rival.game.dishes) dishes[dish.id] = dish.kind;
      for (const dish of alone.dishes) seen[dish.id] = dish.kind;
      visits.push([rival.game.camera.visits, alone.camera.visits]);
    }
    assert.ok(rival.game.pile.length >= 5, 'it took dishes');
    assert.deepEqual(dishes.slice(0, 15), seen.slice(0, 15));
    assert.ok(visits.every(([a, b]) => a === b), 'the camera came at other times');
  });

  test('a better rival scores more, and each skill scores what the table says', () => {
    const table = Rival.SKILL_SCORES;
    table.forEach((score, i) => assert.ok(!i || score > table[i - 1], `skill ${Rival.SKILLS[i]} scores no more than the one before`));
    assert.equal(table.length, Rival.SKILLS.length);
    for (const target of [180, 300, 450, 700, 1400, 2200]) {
      const got = medianScore(Rival.skillFor(target), 200);
      assert.ok(Math.abs(got - target) < target * .2, `aimed at ${target}, scored ${got}`);
    }
  });

  test('it aims at about the player\'s usual score, and low for a first round', () => {
    const random = Rules.makeRandom(1);
    for (let i = 0; i < 50; i++) {
      const first = Rival.targetFor([], random), later = Rival.targetFor([100, 1000, 1200, 900, 5000], random);
      assert.ok(first >= 180 && first <= 282, first);
      assert.ok(later >= 800 && later <= 1250, later);
    }
  });

  test('with two scores it follows the lower one; with one or three, the middle one', () => {
    const middling = () => 4 / 9; // neither above nor below the usual score
    assert.equal(Rival.targetFor([400, 1000], middling), 400);
    assert.equal(Rival.targetFor([1000, 400], middling), 400);
    assert.equal(Rival.targetFor([700], middling), 700);
    assert.equal(Rival.targetFor([900, 300, 500], middling), 500);
  });

  test('a player who scores low meets a bot that scores as low', () => {
    const random = Rules.makeRandom(2);
    for (const usual of [200, 300]) {
      const its = Array.from({ length: 200 }, (_, i) => {
        const r = Rival.create(1000 + i * 37, Rival.skillFor(Rival.targetFor([usual, usual, usual], random)), {});
        Rival.finish(r); return r.game.score;
      });
      const lost = its.filter(score => score > usual).length / its.length;
      assert.ok(lost > .3 && lost < .7, `who scores ${usual} loses ${Math.round(lost * 100)}% of the rounds`);
    }
  });

  test('a rival plays the same way from the same seed', () => {
    const play = () => { const r = Rival.create(9, .7, {}); Rival.finish(r); return [r.game.score, r.game.endReason, r.game.pile.length]; };
    assert.deepEqual(play(), play());
  });
}
