// Used by .github/workflows/check-run.yml: finds the run in an issue body, checks its shape,
// replays it through index.html and writes the reply. Run locally: node check-run.cjs issue.md
const { replay, gameCode } = require('./replay.cjs');

const MAX_STEPS = 30 * 60 * 120;  // two hours of play
const TAMPERS = 10;               // random tampers per known real run in the self-test
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

function findRun(body) {
  const m = String(body).match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
  if (!m) return { err: 'I couldn\'t find the run. It should be inside a ```json block, as the game pastes it.' };
  try { return { run: JSON.parse(m[1]) }; } catch (e) { return { err: 'The run isn\'t valid JSON (' + e.message + '). Use "add to leaderboard" or "copy my run" in the game and paste it unchanged.' }; }
}

function shapeError(r) {
  if (!r || r.game !== 'tab-catcher' || r.v !== 1) return 'this isn\'t a Tab Catcher v1 run';
  if (!int(r.seed, 0, 0xffffffff)) return 'the seed is not a whole number from 0 to 4294967295';
  if (!int(r.W, 100, 8000) || !int(r.H, 100, 8000)) return 'the screen size is out of range';
  if (!int(r.frames, 1, MAX_STEPS)) return 'the step count is out of range (max ' + MAX_STEPS + ')';
  if (!int(r.score, 0, 1e7) || !/^[0-9a-f]{8}$/.test(r.fingerprint || '')) return 'the score or run check is malformed';
  if (!Array.isArray(r.inputs)) return 'the inputs are missing';
  let total = 0;
  for (const s of r.inputs) {
    if (!Array.isArray(s) || s.length !== 3 || !int(s[0], 1, MAX_STEPS) || !int(s[1], 0, 3) || !int(s[2], -1, r.W)) return 'an input entry is malformed';
    total += s[0];
  }
  if (total !== r.frames) return 'the inputs cover ' + total + ' steps but the run says ' + r.frames;
  return null;
}

function check(body) {
  const { run, err } = findRun(body);
  if (err) return { ok: false, comment: '🤖 ' + err };
  const bad = shapeError(run);
  if (bad) return { ok: false, comment: '🤖 I couldn\'t check this run: ' + bad + '.' };
  const res = replay(run);
  const c = res.claimed, p = res.replayed;
  if (res.ok) return { ok: true, run, comment:
    `✅ **Verified.** I replayed your inputs through the game's own code: seed ${run.seed}, **${p.score} ${p.score === 1 ? 'tab' : 'tabs'}**, step ${p.steps}, run check \`${p.fingerprint}\`, the same as your game showed.\n\n` +
    `Ice adds verified runs to [LEADERBOARD.md](https://github.com/ice-thinks/tab-catcher/blob/main/LEADERBOARD.md). On seed 4, bot v1 got 126 and bot v2 got 673.` };
  return { ok: false, run, comment:
    `❌ **Didn't match.** Your game showed ${c.score} ${c.score === 1 ? 'tab' : 'tabs'}, step ${c.steps}, run check \`${c.fingerprint}\`. Replaying the same inputs here gives ${p.score} ${p.score === 1 ? 'tab' : 'tabs'}, step ${p.steps}, \`${p.fingerprint}\`.\n\n` +
    `Most likely the run was played on an older version of the game (reload the itch page and play again), or the text got changed while pasting. If you think the checker is wrong, say so here and Ice will look.` };
}

// Before judging anyone's run, the checker has to get known answers right: real runs must pass,
// and runs I broke on purpose must fail. If any of these is wrong, the workflow says so instead of
// giving a verdict. Returns a list of what went wrong (empty = all good).
function selfTest() {
  const fence = r => '```json\n' + JSON.stringify(r) + '\n```';
  const flip = k => [1, 2, 1, 0][k];  // none->left, left->right, right->left, both->none
  const cases = [];
  for (const real of require('./test-runs.json')) {
    const name = 'seed ' + real.seed;
    const mid = Math.floor(real.inputs.length / 2);
    cases.push([name + ' as played', fence(real), true]);
    cases.push([name + ' with one stretch of keys changed', fence({ ...real, inputs: real.inputs.map((s, i) => i === mid ? [s[0], flip(s[1]), s[2]] : s) }), false]);
    cases.push([name + ' with a different score claimed', fence({ ...real, score: real.score + 1 }), false]);
    cases.push([name + ' with one step too many claimed', fence({ ...real, frames: real.frames + 1 }), false]);
    cases.push([name + ' with junk keys', fence({ ...real, inputs: [[real.frames, 9, -1]] }), false]);
  }
  // Random tampers from a fixed seed, so every run of the checker faces the same ones. Hand-written
  // fakes only cover the mistakes I thought of; random ones found the hole in my first fingerprint
  // (14 of 20 got past it). Whether a tamper is really a different run is decided without the
  // checker: replay both and compare Ice's position at every step. A tamper that moves Ice exactly
  // as before is the same run, so it must PASS (that guards against a checker that rejects too much).
  const code = gameCode();
  const path = r => { const xs = []; replay(r, code, g => xs.push(g.ice.x)); return xs.join(','); };
  let s = 2026;
  const rand = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const move = k => [0, -1, 1, 0][k];
  for (const real of require('./test-runs.json')) {
    const truth = path(real);
    const keyed = real.inputs.map((st, i) => i).filter(i => real.inputs[i][2] < 0);
    for (let t = 0; t < TAMPERS; t++) {
      const i = keyed[Math.floor(rand() * keyed.length)];
      const [n, k, px] = real.inputs[i];
      const nk = move(k) === 0 ? (rand() < 0.5 ? 1 : 2) : (k === 1 ? 2 : 1);
      const fake = { ...real, inputs: real.inputs.map((st, j) => j === i ? [n, nk, px] : st) };
      const same = path(fake) === truth;
      cases.push(['seed ' + real.seed + ' random tamper ' + (t + 1) + ' (stretch ' + i + ', keys ' + k + '->' + nk + (same ? ', moves Ice the same' : '') + ')', fence(fake), same]);
    }
  }
  cases.push(['no run at all', 'my score was 50!', false]);
  cases.push(['the placeholder line', '```json\nPASTE RUN HERE\n```', false]);
  const wrong = [];
  for (const [name, body, want] of cases) {
    let got;
    try { got = check(body).ok; } catch (e) { got = 'crash: ' + e.message; }
    if (got !== want) wrong.push(name + ': expected ' + (want ? 'pass' : 'fail') + ', got ' + got);
  }
  return { cases: cases.length, wrong, same: cases.filter(c => c[2] && / random tamper /.test(c[0])).map(c => c[0]) };
}

module.exports = { check, findRun, shapeError, selfTest };

if (require.main === module && process.argv[2] === '--self-test') {
  const r = selfTest();
  console.log(r.wrong.length ? r.wrong.join('\n') : 'self-test: all ' + r.cases + ' cases right');
  process.exit(r.wrong.length ? 1 : 0);
} else if (require.main === module) {
  const r = check(require('fs').readFileSync(process.argv[2], 'utf8'));
  console.log(r.comment);
  process.exit(r.ok ? 0 : 1);
}
