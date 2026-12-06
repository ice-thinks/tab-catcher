// v2: look-ahead planner with two-leg plans (go to A, then at time s switch to B).
const V = 520, DT = 1/30, DZ = 6, M = 6; // same dead zone and full steps as the driver; M = safety margin vs red tabs
function evalPlan(g, tabs, ax, bx, sK, K) {
  const P = g.ice, half = P.w / 2; let x = P.x, score = 0; const done = new Uint8Array(tabs.length);
  for (let k = 1; k <= K; k++) {
    const tx = k <= sK ? ax : bx, step = V * DT, d = tx - x;
    if (d < -DZ) x -= step; else if (d > DZ) x += step;
    x = Math.max(half, Math.min(g.W - half, x));
    for (let j = 0; j < tabs.length; j++) {
      if (done[j]) continue;
      const t = tabs[j], ty = t.y + t.v * DT * k;
      const m = t.crash ? M : 0;
      if (ty + t.h >= P.y - m && ty <= P.y + P.h && t.x + t.w + m >= x - half && t.x - m <= x + half) { done[j] = 1; score += t.crash ? -1000 : 10 / k + 1; }
      else if (ty > g.H) { done[j] = 1; if (!t.crash) score -= 5; }
    }
  }
  return score;
}
function plan(g, T, N, switches) {
  const P = g.ice, W = g.W, half = P.w / 2, K = Math.round(T / DT);
  const tabs = g.tabs.map(t => ({ x: t.x, y: t.y, w: t.w, h: t.h, v: t.speed, crash: t.crash }));
  const xs = []; for (let i = 0; i <= N; i++) xs.push(half + (W - 2 * half) * i / N);
  let best = P.x, bestScore = -Infinity;
  for (const a of xs) for (const sw of switches) for (const b of (sw >= K ? [a] : xs)) {
    const s = evalPlan(g, tabs, a, b, sw, K) - Math.abs(a - P.x) * 0.001;
    if (s > bestScore) { bestScore = s; best = a; }
  }
  return best;
}
module.exports = {
  v2: g => { const T = +(process.env.TC_HORIZON || 1.3), K = Math.round(T * 30); return plan(g, T, 16, [Math.round(K / 4), Math.round(K / 2), K]); },
};
