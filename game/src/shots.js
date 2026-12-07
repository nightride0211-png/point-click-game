// THE UNPAINTING — staged screenshot scenes behind ?shot=cover|puzzle|garden|ending.
// Each scene plays the real rules forward from a fresh world by calling the game's
// own click handlers at the hotspots' real coordinates, so every frame is what a
// short game really looks like and the same scene always gives the same frame.
import { HOTSPOTS } from './rooms.js';
import { clickHotspot, clickRevealed } from './actions.js';

function centre(h) {
  if (h.shape === 'circle') return { x: h.x, y: h.y };
  return { x: h.x + h.w / 2, y: h.y + h.h / 2 };
}

/** Click a hotspot by id through the real click handler. */
function click(state, id) {
  const h = HOTSPOTS.find((x) => x.id === id);
  clickHotspot(state, h);
  // let the un-paint burst finish so the frame is clean
  for (let i = 0; i < 90; i += 1) state.particles.forEach((p) => { p.age += 0.02; });
  state.particles = [];
}

/** Stage `name` on a fresh state and return when the frame is ready to shoot. */
export function stageShot(name, state) {
  if (name === 'puzzle') {
    // Mid-puzzle: the cat is un-painted (a ghost outline + FORGOTTEN tag), the brass
    // key it sat on is revealed and glowing, inventory holds Cat Paint already.
    click(state, 'cat');
    state.hover = 'door';
    return;
  }
  if (name === 'garden') {
    // The twist in action: door opened with the key, garden at night after the sun
    // was un-painted, fireflies out, fountain un-painted, moon pearl revealed.
    click(state, 'cat');
    clickRevealed(state, 'key');
    click(state, 'door');
    click(state, 'sun');
    click(state, 'fountain');
    state.hover = 'gate';
    return;
  }
  if (name === 'ending') {
    // A full playthrough to ending 2: un-paint yourself in the attic.
    click(state, 'cat');
    clickRevealed(state, 'key');
    click(state, 'door');
    click(state, 'sun');
    click(state, 'fountain');
    clickRevealed(state, 'pearl');
    click(state, 'gate');
    click(state, 'chest');
    click(state, 'pip');
    return;
  }
  // cover: the room caught MID-UNPAINTING. The clock and the red pot are already
  // gone — dashed FORGOTTEN outlines on the left — while the easel, the cat and
  // the door are still fully painted on the right. The twist reads in the first
  // frame, at thumbnail size, without reading the title. Inventory already
  // holds the two paint blobs, and the title bar reads UN-PAINTED 2.
  click(state, 'clock');
  click(state, 'pot');
  state.dialogue = 'PIP: "Look — the CLOCK and the RED POT are already gone. Un-painted, and the room has forgotten them. Every click does that."';
  state.hover = 'cat';
}
