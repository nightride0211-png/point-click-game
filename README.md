# THE UNPAINTING — a point-and-click game

**Every click un-paints the world.** You are Pip, a painter. Click any painted
object and it dissolves into paint strokes that fly into your inventory — and
the room forgets it was ever there.

- **3 rooms, 18 clickable clues, 3 puzzles, 3 endings** (numbers counted from
  `game/src/rooms.js`).
- **Puzzle 1 — The Studio:** the cat sits on something important. Un-paint her
  to find the brass key, then open the locked door.
- **Puzzle 2 — The Garden:** un-paint the sun and night falls; bottle a firefly,
  un-paint the fountain to find the moon pearl, open the iron gate.
- **Puzzle 3 — The Attic:** un-paint the portrait, un-paint yourself, or bring
  home 5 paint blobs and re-paint everything with the Last Brush. Three endings.
- Pip remembers what you did: his dialogue changes with every un-painting.

Play with mouse or keyboard (Tab/arrows browse hotspots, Enter uses one,
1–9 pick an inventory item, Esc puts it away). No network, no assets: all art
is drawn with canvas paths.

Built for the make.fun bounty "Make the best point and click game"
(best-point-and-click-game-20261206-2000). Serve with `node serve.ts` and open
http://localhost:8080.
