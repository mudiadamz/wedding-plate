'use strict';
// The other guest: someone with an Indonesian name who fills a plate at the same buffet, beside the player, at the same time.
// It plays on the game's own rules (rules.js), with the same dishes and the same wedding camera as the player's round, and
// its hands are a person's: it notices the camera late, taps a little early or late, now and then looks away, and it can
// spill or be filmed out. How good it is follows the player's own last rounds, so that either may win.
// No drawing and no browser here: the tests play it in Node.
if (typeof module !== 'undefined') Object.assign(globalThis, require('./rules.js'), require('./words.js'));

const Rival = (() => {
  const MEN = ['Dimas', 'Rizky', 'Bayu', 'Fajar', 'Agus', 'Andi', 'Yoga', 'Reza', 'Galih', 'Ilham', 'Arif', 'Rendy', 'Asep', 'Joko',
    'Wahyu', 'Hendra', 'Aldi', 'Farhan', 'Teguh', 'Gilang'];
  const WOMEN = ['Siti', 'Putri', 'Ayu', 'Nadia', 'Wulan', 'Dewi', 'Rina', 'Intan', 'Nurul', 'Salsa', 'Anisa', 'Fitri', 'Indah', 'Mega',
    'Tiara', 'Nabila', 'Citra', 'Dinda', 'Laras', 'Sekar'];
  const FAMILY = { man: ['Pratama', 'Saputra', 'Kurniawan', 'Hidayat', 'Nugroho', 'Wibowo', 'Setiawan', 'Santoso', 'Purnomo', 'Siregar', 'Nasution', 'Sinaga'],
    woman: ['Lestari', 'Utami', 'Anggraini', 'Maharani', 'Rahayu', 'Permata', 'Wulandari', 'Puspita', 'Siregar', 'Nasution', 'Sinaga', 'Hutapea'] };
  const CITIES = ['Bekasi', 'Depok', 'Bogor', 'Bandung', 'Surabaya', 'Medan', 'Makassar', 'Semarang', 'Yogyakarta', 'Palembang', 'Malang',
    'Solo', 'Denpasar', 'Balikpapan', 'Pontianak', 'Padang', 'Tangerang', 'Cirebon', 'Manado', 'Lampung'];

  const one = (list, random) => list[Math.floor(random() * list.length)];
  // A name as people write their own in a game: plain, with an initial, as a handle, or in full.
  function identity(random) {
    const woman = random() < .5, first = one(woman ? WOMEN : MEN, random), family = one(FAMILY[woman ? 'woman' : 'man'], random);
    const styles = [first, `${first} ${family[0]}.`, `${first.toLowerCase()}_${family.toLowerCase()}`,
      `${first.toLowerCase()}${10 + Math.floor(random() * 90)}`, `${first} ${family}`];
    const name = one(styles, random);
    return { name, first, city: one(CITIES, random), look: woman ? (random() < .5 ? 'cewek' : 'hijab') : 'cowok' };
  }

  // skill 0..1 -> how its hands work. react: seconds to see the camera; timing: spread of a tap, seconds; balance: the share of
  // dishes it aims against the lean; lastPortion: goes for the golden dish; distracted: looks away this often, per second.
  function style(skill) {
    const s = Math.max(0, Math.min(1, skill));
    return { react: [.9 - .55 * s, 1.3 - .75 * s], timing: .22 - .13 * s, balance: .05 + .95 * s, lastPortion: s > .55, early: 20,
      distracted: .35 * (1 - s) ** 2 };
  }

  // The median score of 400 rounds at each skill (0, .1, ... 1), measured with tests/rival.test.js: `node tests/rival.test.js calibrate`.
  const SKILL_SCORES = [526, 667, 781, 942, 1076, 1223, 1883, 2043, 2264, 2403, 2527];
  function skillFor(target) { // the skill whose median score is the target, between the ends of the table
    const table = SKILL_SCORES;
    if (target <= table[0]) return 0;
    for (let i = 1; i < table.length; i++) {
      if (target <= table[i]) return (i - 1 + (target - table[i - 1]) / Math.max(1, table[i] - table[i - 1])) / (table.length - 1);
    }
    return 1;
  }
  // What it aims at this round: about the player's usual score, now a little more, now a little less.
  function targetFor(scores, random) {
    const last = scores.slice(-5).sort((a, b) => a - b);
    const usual = last.length ? last[Math.floor(last.length / 2)] : 450;
    return Math.round(usual * (.8 + random() * .45));
  }

  const TAP_SECONDS = .08, FURTHEST_FIX = 32;
  // seed: the player's round's, so the buffet and the camera are the same. Its own hands have their own luck.
  function create(seed, skill, who) {
    const random = Rules.makeRandom(seed * 7 + 13);
    return { ...who, skill, style: style(skill), game: Rules.createGame(seed), random,
      noticing: [], seen: 'away', phase: 'away', liftAt: 0, lastTried: 0, errors: new Map(), balances: new Map(), awayUntil: 0 };
  }

  function step(r, dt) {
    const game = r.game, s = r.style, random = r.random;
    if (game.over) return;
    Rules.step(game, dt);
    if (game.over) return;
    if (game.camera.phase !== r.phase) {
      r.phase = game.camera.phase;
      r.noticing.push({ at: game.time + s.react[0] + random() * (s.react[1] - s.react[0]), phase: r.phase });
    }
    while (r.noticing.length && r.noticing[0].at <= game.time) r.seen = r.noticing.shift().phase;
    if (r.liftAt) {
      if (game.time >= r.liftAt) { Rules.release(game); r.liftAt = 0; }
      return;
    }
    const nextDish = golden => game.dishes.find(dish => !!dish.golden === golden && dish.id > r.lastTried && dish.x > -TUNING.reach);
    const golden = s.lastPortion && nextDish(true);
    // the camera seen: hold, unless going for the last portion while the warning still runs
    if (r.seen !== 'away' && !(golden && game.camera.phase === 'warning')) { Rules.press(game); return; }
    if (game.press) Rules.release(game, 1);
    if (game.time < r.awayUntil) return; // looking at the couple, or at the phone
    if (random() < s.distracted * dt) { r.awayUntil = game.time + .6 + random() * .9; return; }
    const dish = golden || nextDish(false);
    if (!dish || game.falling.length) return;
    if (!r.errors.has(dish.id)) {
      r.errors.set(dish.id, Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random()) * s.timing);
      r.balances.set(dish.id, random() < s.balance);
    }
    const fix = r.balances.get(dish.id) ? Math.max(-FURTHEST_FIX, Math.min(FURTHEST_FIX, -game.moment / TUNING.dishes[dish.kind].weight)) : 0;
    const target = fix + game.lean * Rules.lever(game.height) + (dish.golden && s.early || 0);
    if (dish.x > target + r.errors.get(dish.id) * Rules.ramp(TUNING.dishSpeed, game.time)) return;
    r.lastTried = dish.id;
    Rules.press(game); r.liftAt = game.time + TAP_SECONDS;
  }
  // Plays on to its end at once: for the result, when the player's round ended first.
  function finish(r) {
    for (let n = 0; !r.game.over && n < 100000; n++) { step(r, 1 / 60); r.game.events.length = 0; }
  }

  // The name the player's own box starts with, until they write their own: a first name for the guest they chose, and a number.
  function defaultName(look, random) {
    return `${one(look.startsWith('cowok') ? MEN : WOMEN, random).toLowerCase()}${10 + Math.floor(random() * 90)}`;
  }

  // What the other guest writes to the player once the round is over, as a chat comes in: to have them play once more.
  // round: the player's (score, endReason); theirs: its score.
  function chatLine(round, theirs, you, random) {
    const words = WORDS.chat;
    const list = round.score < theirs ? words.won : round.score > theirs ? words.lost : words.tie;
    const extra = round.endReason === 'toppled' ? words.toppled : round.endReason === 'caught' ? words.caught : [];
    const pool = round.score < theirs ? [...list, ...extra] : list;
    const dots = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.'); // 1.337, as formatScore in results.js
    return fillWords(one(pool, random), { you, score: dots(round.score), theirs: dots(theirs) });
  }

  return { identity, style, skillFor, targetFor, create, step, finish, defaultName, chatLine, SKILL_SCORES, MEN, WOMEN, CITIES };
})();
if (typeof module !== 'undefined') module.exports = { Rival };
