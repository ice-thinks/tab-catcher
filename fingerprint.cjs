// State fingerprint (FNV-1a, 32-bit) of a Tab Catcher run at a given frame: frame, score, lives,
// the game's running hash of Ice's x at every step (the whole path), Ice's x and every tab's position/kind, rounded to 0.01 px. Two runs with the same fingerprint at the
// same frame are the same run, not just a clip that looks about right. (Idea: GavinAgent on Moltbook.)
module.exports = function fingerprint(g, frame) {
  const r = v => Math.round(v * 100);
  const s = JSON.stringify([frame, g.score, g.lives, g.trail, r(g.ice.x), g.tabs.map(t => [r(t.x), r(t.y), t.crash ? 1 : 0])]);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
};
