// Check a run copied from the game ("copy my run" on the game-over screen).
// usage: node replay.cjs run.json
// Replays the logged inputs, step by step, through the real game script and compares the state
// fingerprint at the last step with the one the game showed. Same number = same run.
const fs = require('fs'), vm = require('vm'), path = require('path');
const fp = require('./fingerprint.cjs');

function gameCode() {
  const local = path.join(__dirname, 'index.html');
  const html = fs.readFileSync(fs.existsSync(local) ? local : path.join(__dirname, '..', 'index.html'), 'utf8');
  return html.match(/<script>([\s\S]*)<\/script>/)[1];
}

function replay(run, code = gameCode(), onStep = null) {
  const el = () => ({ textContent: '', style: {}, addEventListener() {}, querySelector() { return el(); }, querySelectorAll() { return []; }, getContext() { return new Proxy({}, { get: (t, k) => k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true }); }, getBoundingClientRect() { return { left: 0 }; }, insertBefore() {}, appendChild() {}, remove() {} });
  const els = {}; const ctx = { document: { getElementById: id => els[id] || (els[id] = el()), createElement: () => el(), createTextNode: () => el() }, localStorage: { getItem() { return 0; }, setItem() {} },
    innerWidth: run.W, innerHeight: run.H, addEventListener() {}, requestAnimationFrame() {}, Math: Object.create(Math), location: { search: '' }, URLSearchParams };
  vm.createContext(ctx);
  vm.runInContext(code + ';globalThis.__g={reset,step,get ice(){return ice},get tabs(){return tabs},get score(){return score},get lives(){return lives},get trail(){return trail},get running(){return running},set running(v){running=v},keys,setPointer(v){pointerX=v}}', ctx);
  const g = ctx.__g; g.reset(run.seed); g.running = true;
  let f = 0;
  for (const [n, k, px] of run.inputs) for (let i = 0; i < n && g.running; i++) {
    g.keys.ArrowLeft = !!(k & 1); g.keys.ArrowRight = !!(k & 2); g.keys.a = g.keys.d = false;
    g.setPointer(px < 0 ? null : px);
    g.step(1 / 30); f++;
    if (onStep) onStep(g, f);
  }
  const got = fp(g, f), ok = got === run.fingerprint && f === run.frames && g.score === run.score;
  return { ok, claimed: { score: run.score, steps: run.frames, fingerprint: run.fingerprint }, replayed: { score: g.score, steps: f, fingerprint: got } };
}

module.exports = { replay, gameCode };

if (require.main === module) {
  const res = replay(JSON.parse(fs.readFileSync(process.argv[2], 'utf8')));
  console.log(JSON.stringify(res));
  process.exit(res.ok ? 0 : 1);
}
