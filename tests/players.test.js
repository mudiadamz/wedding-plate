'use strict';
// "What the scripts scored" in GDD.md, measured again on the rules as they are now.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const DESIGN = {
  careful: { score: 1684, seconds: 75, spilled: 20, filmedOut: 0 },
  bold: { score: 2377, seconds: 75, spilled: 28, filmedOut: 0 },
  greedy: { score: 2278, seconds: 75, spilled: 21, filmedOut: 13 },
  slowBold: { score: 2102, seconds: 75, spilled: 31, filmedOut: 6 },
  tapsAtAnything: { score: 503, seconds: 29, spilled: 26, filmedOut: 74 },
  firstTime: { score: 588, seconds: 37, spilled: 87, beforeSecond20: 7 },
};
const MEDIAN_TOLERANCE = 0.05, PERCENT_TOLERANCE = 4; // the second in percentage points

// Each style is its own process, so all six fit in the time of the slowest.
test('scripted players score what the design says', { concurrency: 6 }, async t => {
  await Promise.all(Object.entries(DESIGN).map(([name, design]) => t.test(name, async t => {
    const { stdout } = await promisify(execFile)(process.execPath, [path.join(__dirname, 'players.js'), name]);
    const now = JSON.parse(stdout);
    t.diagnostic(`${name}: ${Object.keys(design).map(key => `${key} ${now[key].toFixed(key === 'score' ? 0 : 1)} (design ${design[key]})`).join(', ')}`);
    for (const [key, expected] of Object.entries(design)) {
      const allowed = key === 'score' || key === 'seconds' ? expected * MEDIAN_TOLERANCE : PERCENT_TOLERANCE;
      assert.ok(Math.abs(now[key] - expected) <= allowed, `${name} ${key}: ${now[key]}, the design says ${expected}`);
    }
  })));
});
