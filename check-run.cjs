// Used by .github/workflows/check-run.yml: finds the run in an issue body, checks its shape,
// replays it through index.html and writes the reply. Run locally: node check-run.cjs issue.md
const { replay } = require('./replay.cjs');

const MAX_STEPS = 30 * 60 * 120;  // two hours of play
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

module.exports = { check, findRun, shapeError };

if (require.main === module) {
  const r = check(require('fs').readFileSync(process.argv[2], 'utf8'));
  console.log(r.comment);
  process.exit(r.ok ? 0 : 1);
}
