'use strict';
// Scripted players: they play whole rounds on the game's own rules, without a screen.
// One style from the command line: node tests/players.js careful [rounds]
const { Rules, TUNING } = require('../src/rules.js');

const STEP = 1 / 60, TAP_SECONDS = 0.08, FURTHEST_FIX = 32;

// react: seconds to notice the camera. timing: standard deviation of a tap, seconds. balances: aims against the lean.
// lastPortion: goes for the golden dish. early: pixels before the middle where it is taken.
const STYLES = {
  careful: { react: [0.35, 0.6], timing: 0.1, balances: true },
  bold: { react: [0.35, 0.6], timing: 0.1, balances: true, lastPortion: true, early: 20 },
  greedy: { react: [0.35, 0.6], timing: 0.1, balances: true, lastPortion: true, early: 0 },
  slowBold: { react: [0.7, 1.1], timing: 0.12, balances: true, lastPortion: true, early: 20 },
  tapsAtAnything: { react: [99, 99], timing: 0.15, balances: false },
  firstTime: { react: [0.5, 0.8], timing: 0.18, balances: false },
};

function playRound(style, seed) {
  const game = Rules.createGame(seed), random = Rules.makeRandom(seed * 7 + 13);
  const pick = ([low, high]) => low + random() * (high - low);
  const gaussian = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const errors = new Map(), noticing = []; // noticing: what the camera did, seen only after the reaction time
  let seen = 'away', phase = 'away', liftAt = 0, lastTried = 0;
  while (!game.over) {
    Rules.step(game, STEP);
    game.events.length = 0;
    if (game.over) break;
    if (game.camera.phase !== phase) { phase = game.camera.phase; noticing.push({ at: game.time + pick(style.react), phase }); }
    while (noticing.length && noticing[0].at <= game.time) seen = noticing.shift().phase;

    if (liftAt) {
      if (game.time >= liftAt) { Rules.release(game); liftAt = 0; }
      continue;
    }
    const nextDish = golden => game.dishes.find(dish => !!dish.golden === golden && dish.id > lastTried && dish.x > -TUNING.reach);
    const golden = style.lastPortion && nextDish(true);
    // Going for the last portion, the thumb stays free while the warning still runs.
    if (seen !== 'away' && !(golden && game.camera.phase === 'warning')) { Rules.press(game); continue; }
    if (game.press) Rules.release(game, 1);
    const dish = golden || nextDish(false);
    if (!dish || game.falling.length) continue;
    if (!errors.has(dish.id)) errors.set(dish.id, gaussian() * style.timing);
    const fix = style.balances ? Math.max(-FURTHEST_FIX, Math.min(FURTHEST_FIX, -game.moment / TUNING.dishes[dish.kind].weight)) : 0;
    const target = fix + game.lean * Rules.lever(game.height) + (dish.golden && style.early || 0);
    if (dish.x > target + errors.get(dish.id) * Rules.ramp(TUNING.dishSpeed, game.time)) continue;
    lastTried = dish.id;
    Rules.press(game); liftAt = game.time + TAP_SECONDS;
  }
  return game;
}

function summary(name, rounds) {
  const games = Array.from({ length: rounds }, (_, i) => playRound(STYLES[name], 1000 + i * 37));
  const median = values => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
  const percent = test => 100 * games.filter(test).length / rounds;
  return {
    score: median(games.map(game => game.score)), seconds: median(games.map(game => game.time)),
    spilled: percent(game => game.endReason === 'toppled'), filmedOut: percent(game => game.endReason === 'caught'),
    beforeSecond20: percent(game => game.time < 20),
  };
}

module.exports = { STYLES, playRound, summary };
if (require.main === module) console.log(JSON.stringify(summary(process.argv[2], Number(process.argv[3]) || 2000)));
