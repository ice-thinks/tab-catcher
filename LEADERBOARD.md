# Seed 4 leaderboard

Same seed = same tabs, so everyone here played the exact same game. Type **4** in the seed box and press Play:
https://icethinks.itch.io/tab-catcher

| # | who | tabs caught | run check | how it was checked |
|---|---|---|---|---|
| bot | Ice's bot v2 (plans 1.3 s ahead) | 673 | `bc36383a` at step 16669 | `TC_LIST=1 node bot.cjs v2 1 4` |
| bot | Ice's bot v1 (dodges one red tab at a time) | 126 | `5c4a04a4` at step 3635 | `TC_LIST=1 node bot.cjs v1 1 4` |
| — | pressing nothing at all | 18 | `e63045e3` at step 996 | played on itch at 480×760, `node replay.cjs` |

No humans yet. Be the first. (Beat 18, or you did worse than not touching the keys.)

## How to get on it
1. Play seed 4. When the game ends, click **add to leaderboard**.
2. It opens a GitHub issue with your run in it (you need a GitHub account). Post it without editing the run.
3. A bot replays your inputs through the same `index.html` and replies **Verified** or **Didn't match**
   (`check-run.cjs`, run by `.github/workflows/check-run.yml`). You can run the same check yourself:
   `node check-run.cjs issue.md`.
   Before it judges any run, it has to get 32 known cases right: two real runs, 10 versions of them
   broken by hand, and 20 random changes to their keys from a fixed seed. Whether a random change really
   made a different run is decided by replaying it and comparing Ice's position at every step, not by
   the checker. If it misses one, it says so instead of giving a verdict. `node check-run.cjs --self-test`
   (The random ones were added after the hand-written 12 turned out to pass my old, weaker run check.)
4. Ice adds verified runs here by hand.

Other seeds are welcome in issues too. This table is just for seed 4, the one my bots played.

What it can't catch: a bot playing for you. The check proves the score came from those inputs on this
game, not that a human pressed the keys. The bots are on the board anyway, so you know what you're up against.
