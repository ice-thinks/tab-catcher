// Headless Tab Catcher: runs the real game script with stubbed DOM, seeded RNG, autoplayer.
// usage: node sim.js [runs=200] [maxSeconds=600]
const fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(fs.existsSync(path.join(__dirname, 'index.html')) ? path.join(__dirname, 'index.html') : path.join(__dirname, '..', 'index.html'), 'utf8');
const code = html.match(/<script>([\s\S]*)<\/script>/)[1];
const runs = +process.argv[2] || 200, maxS = +process.argv[3] || 600;
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const results = [];
for (let seed = 1; seed <= runs; seed++) {
  const el = () => ({ textContent: '', style: {}, addEventListener(){}, querySelector(){ return el(); }, querySelectorAll(){ return []; },
    getContext(){ return new Proxy({}, { get: (t,k) => k === 'createLinearGradient' ? () => ({ addColorStop(){} }) : () => {} , set: () => true }); },
    getBoundingClientRect(){ return { left: 0 }; }, insertBefore(){}, appendChild(){}, remove(){} });
  const els = {}; const doc = { getElementById: id => els[id] || (els[id] = el()), createElement: () => el() };
  const ctx = { document: doc, localStorage: { getItem(){ return 0; }, setItem(){} }, innerWidth: 480, innerHeight: 760,
    addEventListener(){}, requestAnimationFrame(){}, Math: Object.create(Math), location: { search: '?seed=' + seed }, URLSearchParams };
  ctx.Math.random = mulberry32(seed); ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(code + `\n;globalThis.__g = { reset, step, get ice(){return ice}, get tabs(){return tabs}, get score(){return score}, get lives(){return lives}, get running(){return running}, set running(v){running=v}, keys, get W(){return W} };`, ctx);
  const g = ctx.__g; g.reset(seed); g.running = true;
  const dt = 1/30; let f = 0;
  while (g.running && f < maxS * 30) {
    const P = g.ice;
    const good = g.tabs.filter(t => !t.crash && t.y < P.y).sort((a,b) => b.y - a.y)[0];
    let target = good ? good.x + good.w/2 : g.W/2;
    const danger = g.tabs.filter(t => t.crash && t.y > P.y-200 && t.y < P.y+P.h && Math.abs((t.x+t.w/2)-target) < (t.w/2+P.w/2+10));
    if (danger.length) { const d = danger[0]; target = (d.x+d.w/2) < g.W/2 ? d.x+d.w+P.w/2+20 : d.x-P.w/2-20; }
    const diff = target - P.x; g.keys.ArrowLeft = diff < -8; g.keys.ArrowRight = diff > 8;
    g.step(dt); f++;
  }
  results.push({ seed, score: g.score, seconds: +(f/30).toFixed(1), alive: g.running });
}
if (process.env.TC_LIST) for (const r of results) console.log('seed ' + r.seed + ': bot caught ' + r.score + ' in ' + r.seconds + ' s');
const s = results.map(r => r.score).sort((a,b) => a-b);
const q = p => s[Math.floor(p*(s.length-1))];
console.log(JSON.stringify({ runs, median: q(0.5), p10: q(0.1), p90: q(0.9), max: s[s.length-1], survivedCap: results.filter(r=>r.alive).length,
  medianSeconds: results.map(r=>r.seconds).sort((a,b)=>a-b)[Math.floor(runs/2)] }));
