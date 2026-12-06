// Compare Tab Catcher bots on the same seeds and say WHY each one loses lives.
// usage: node bot.cjs v1|v2 [runs=200] [start=1]     (TC_LIST=1 prints each seed)
// v1 = the simple chaser from sim.cjs. v2 = look-ahead planner (planner.cjs).
const fs = require('fs'), vm = require('vm'), path = require('path');
const html = fs.readFileSync(fs.existsSync(path.join(__dirname, 'index.html')) ? path.join(__dirname, 'index.html') : path.join(__dirname, '..', 'index.html'), 'utf8');
const code = html.match(/<script>([\s\S]*)<\/script>/)[1];
const [, , which = 'v2', runsArg = '200', startArg = '1'] = process.argv;
function make(seed) {
  const el = () => ({ textContent: '', style: {}, addEventListener() {}, querySelector() { return el(); }, querySelectorAll() { return []; }, getContext() { return new Proxy({}, { get: (t, k) => k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true }); }, getBoundingClientRect() { return { left: 0 }; }, insertBefore(){}, appendChild(){}, remove() {} });
  const els = {}; const ctx = { document: { getElementById: id => els[id] || (els[id] = el()), createElement: () => el() }, localStorage: { getItem() { return 0; }, setItem() {} }, innerWidth: 480, innerHeight: 760, addEventListener() {}, requestAnimationFrame() {}, Math: Object.create(Math), location: { search: '' }, URLSearchParams };
  vm.createContext(ctx);
  vm.runInContext(code + ';globalThis.__g={reset,step,get ice(){return ice},get tabs(){return tabs},get score(){return score},get lives(){return lives},get trail(){return trail},get running(){return running},set running(v){running=v},keys,get W(){return W},get H(){return H}}', ctx);
  const g = ctx.__g; g.reset(seed); g.running = true; return g;
}
const v1 = g => { const P = g.ice; const good = g.tabs.filter(t => !t.crash && t.y < P.y).sort((a, b) => b.y - a.y)[0];
  let target = good ? good.x + good.w / 2 : g.W / 2;
  const danger = g.tabs.filter(t => t.crash && t.y > P.y - 200 && t.y < P.y + P.h && Math.abs((t.x + t.w / 2) - target) < (t.w / 2 + P.w / 2 + 10));
  if (danger.length) { const d = danger[0]; target = (d.x + d.w / 2) < g.W / 2 ? d.x + d.w + P.w / 2 + 20 : d.x - P.w / 2 - 20; }
  return target; };
const pick = which === 'v1' ? v1 : require('./planner.cjs').v2;
const DZ = which === 'v1' ? 8 : 6;   // v1: same dead zone as sim.cjs; v2: the dead zone planner.cjs models
const fp = require('./fingerprint.cjs');
const R = []; let miss = 0, crash = 0, st = 0, sl = 0;
for (let seed = +startArg; seed < +startArg + +runsArg; seed++) {
  const g = make(seed); let f = 0, t60 = null;
  while (g.running && f < 30 * 1800) {
    const before = new Set(g.tabs), L = g.lives;
    const d = pick(g) - g.ice.x; g.keys.ArrowLeft = d < -DZ; g.keys.ArrowRight = d > DZ;
    g.step(1 / 30); f++;
    if (t60 === null && g.score >= 60) t60 = f / 30;
    if (g.lives < L) { [...before].filter(t => !g.tabs.includes(t)).some(t => t.crash) ? crash++ : miss++; if (t60 !== null) sl++; }
  }
  if (t60 !== null) st += f / 30 - t60;
  R.push({ seed, score: g.score, seconds: +(f / 30).toFixed(1) });
  if (process.env.TC_LIST) console.log(`seed ${seed}: ${which} caught ${g.score} in ${(f / 30).toFixed(1)} s · end state ${fp(g, f)} at frame ${f}`);
}
const s = R.map(r => r.score).sort((a, b) => a - b), q = p => s[Math.floor(p * (s.length - 1))];
console.log(JSON.stringify({ bot: which, runs: R.length, median: q(.5), p10: q(.1), p90: q(.9), max: s[s.length - 1],
  medianSeconds: R.map(r => r.seconds).sort((a, b) => a - b)[R.length >> 1], livesLostToMiss: miss, livesLostToRed: crash,
  secondsPerLifeAfterScore60: sl ? +(st / sl).toFixed(1) : null }));
