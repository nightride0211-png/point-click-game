// THE UNPAINTING — click rules: what happens when the player clicks a hotspot,
// an inventory item, or the room itself. Puzzles are solved from the story:
// the cat sits on the key, the sun hides the fireflies, the fountain hides the
// pearl, and the attic offers three different final choices.
import { ENDINGS, HOTSPOTS, ROOMS } from './rooms.js';
import { addItem, burst, hasItem, paintBlobs, removeItem, say } from './state.js';

function centre(h) {
  if (h.shape === 'circle') return { x: h.x, y: h.y };
  return { x: h.x + h.w / 2, y: h.y + h.h / 2 };
}

function blobName(h) {
  return { cat: 'Cat Paint', pot: 'Red Paint', clock: 'Clock Paint', sun: 'Sun Paint',
    tree: 'Tree Paint', fountain: 'Fountain Paint', mirror: 'Mirror Paint' }[h.id] ?? 'Paint';
}

/** Un-paint a hotspot: it dissolves, its paint flies to the inventory, the room forgets it. */
export function unpaint(state, h) {
  const c = centre(h);
  burst(state, c.x, c.y, h.color ?? '#e5484d');
  state.unpainted.add(h.id);
  state.unpaintedCount += 1;
  addItem(state, { id: `paint-${h.id}`, name: blobName(h), color: h.color ?? '#e5484d', kind: 'paint' });
  return c;
}

export function travelTo(state, room) {
  state.room = room;
  state.selected = -1;
  state.focusIndex = 0;
  if (!state.visited.includes(room)) state.visited.push(room);
  say(state, ROOMS[room].intro);
}

export function endGame(state, key) {
  state.ending = { key, ...ENDINGS[key] };
  say(state, `${ENDINGS[key].title} — click anywhere to play again.`);
}

/** The click handler for a hotspot. Returns true when the click did something. */
export function clickHotspot(state, h) {
  state.clicks += 1;
  const f = state.flags;

  // --- special objects first: doors, gates, revealed items, the final choice ---
  if (h.id === 'door') {
    if (f.doorOpen) { travelTo(state, 'garden'); return true; }
    if (hasItem(state, 'key')) {
      removeItem(state, 'key');
      f.doorOpen = true;
      say(state, 'PIP: "The brass key turns — and the door forgets it was ever locked. The garden is open!"');
      travelTo(state, 'garden');
      return true;
    }
    say(state, h.lines[state.clicks % h.lines.length]);
    return true;
  }
  if (h.id === 'gate') {
    if (f.gateOpen) { travelTo(state, 'attic'); return true; }
    if (hasItem(state, 'pearl')) {
      removeItem(state, 'pearl');
      f.gateOpen = true;
      say(state, 'PIP: "The moon pearl fits the gate like moonlight fits a keyhole. The attic stairs are open!"');
      travelTo(state, 'attic');
      return true;
    }
    say(state, h.lines[0]);
    return true;
  }
  if (h.id === 'cat' && !f.catGone) {
    unpaint(state, h);
    f.catGone = true;
    state.keyRevealed = true;
    say(state, 'PIP: "Miso? MISO? ...The rug doesn\'t remember her either. But look — she was sitting on a BRASS KEY!"');
    return true;
  }
  if (h.id === 'sun' && !f.sunGone) {
    unpaint(state, h);
    f.sunGone = true;
    f.night = true;
    state.fireflyOut = true;
    say(state, 'PIP: "Night falls all at once. And there — FIREFLIES. Click one and bottle its light."');
    return true;
  }
  if (h.id === 'fountain' && !f.fountainGone) {
    unpaint(state, h);
    f.fountainGone = true;
    state.pearlRevealed = true;
    say(state, 'PIP: "The water is gone — and at the bottom, a MOON PEARL. The gate has been waiting for it for years."');
    return true;
  }
  if (h.id === 'portrait' && !f.portraitGone) {
    unpaint(state, h);
    f.portraitGone = true;
    endGame(state, 'portrait');
    return true;
  }
  if (h.id === 'pip' && !f.pipGone) {
    unpaint(state, h);
    f.pipGone = true;
    endGame(state, 'pip');
    return true;
  }
  if (h.id === 'brush') {
    const blobs = paintBlobs(state);
    if (blobs >= 5) {
      f.repainted = true;
      endGame(state, 'repaint');
    } else {
      say(state, `PIP: "The Last Brush needs more paint — you only brought home ${blobs} of the 5 blobs it drinks. Un-paint more of the house first!"`);
    }
    return true;
  }
  if (h.id === 'chest' && !f.photoTaken) {
    f.photoTaken = true;
    addItem(state, { id: 'photo', name: 'Old Photo', color: '#d9c9a8', kind: 'keepsake' });
    say(state, 'PIP: "Inside: one photograph of a painter, a cat, and a sun — all still painted. Keep it. It is the only proof we were ever here."');
    return true;
  }

  // --- plain paintable objects ---
  if (h.paintable && !state.unpainted.has(h.id)) {
    unpaint(state, h);
    if (h.id === 'pot') f.potGone = true;
    if (h.id === 'clock') f.clockGone = true;
    if (h.id === 'tree') f.treeGone = true;
    if (h.id === 'mirror') f.mirrorGone = true;
    say(state, `PIP: "There goes the ${h.label.toLowerCase()}. Into the inventory, as ${blobName(h)}. The room already forgot it."`);
    return true;
  }

  // --- already gone, or scenery with a line to say ---
  if (state.unpainted.has(h.id)) {
    say(state, `PIP: "Nothing there now. The room forgot the ${h.label.toLowerCase()} — ask it and it will deny it ever existed."`);
    return true;
  }
  say(state, h.lines[state.clicks % h.lines.length]);
  return true;
}

/** Clicks on the revealed small items: the brass key, the moon pearl, a firefly. */
export function clickRevealed(state, kind) {
  if (kind === 'key' && state.keyRevealed && !state.flags.keyTaken) {
    state.flags.keyTaken = true;
    addItem(state, { id: 'key', name: 'Brass Key', color: '#f5b301', kind: 'tool' });
    say(state, 'PIP: "Brass Key, pocketed. The door will not know what unlocked it."');
    return true;
  }
  if (kind === 'pearl' && state.pearlRevealed && !state.flags.pearlTaken) {
    state.flags.pearlTaken = true;
    addItem(state, { id: 'pearl', name: 'Moon Pearl', color: '#e8f4ff', kind: 'tool' });
    say(state, 'PIP: "Moon Pearl, pocketed. It hums like moonlight. The gate will open for this."');
    return true;
  }
  if (kind === 'firefly' && state.fireflyOut && !state.flags.fireflyTaken) {
    state.flags.fireflyTaken = true;
    addItem(state, { id: 'firefly', name: 'Firefly Light', color: '#ffe95e', kind: 'tool' });
    say(state, 'PIP: "Firefly Light, bottled. It is the only light in the garden now that the sun is paint."');
    return true;
  }
  return false;
}

/** Inventory click: select an item; a selected item used on a hotspot is just a click. */
export function clickInventory(state, index) {
  if (index < 0 || index >= state.inventory.length) return false;
  state.selected = state.selected === index ? -1 : index;
  const item = state.inventory[index];
  say(state, state.selected >= 0
    ? `PIP: "${item.name} — selected. Click a hotspot to use it on the room."`
    : `PIP: "${item.name} — put away."`);
  return true;
}

export function hotspotAt(state, x, y) {
  const list = HOTSPOTS.filter((h) => h.room === state.room);
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const h = list[i];
    if (h.shape === 'circle') {
      const dx = x - h.x, dy = y - h.y;
      if (dx * dx + dy * dy <= h.r * h.r) return h;
    } else if (h.shape === 'ellipse') {
      const dx = (x - (h.x + h.w / 2)) / (h.w / 2), dy = (y - (h.y + h.h / 2)) / (h.h / 2);
      if (dx * dx + dy * dy <= 1) return h;
    } else if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}

/** Where the revealed small items sit, for clicks and for drawing. */
export function revealedSpots(state) {
  const spots = [];
  if (state.room === 'studio' && state.keyRevealed && !state.flags.keyTaken) {
    spots.push({ kind: 'key', x: 545, y: 500, r: 26, label: 'BRASS KEY' });
  }
  if (state.room === 'garden' && state.pearlRevealed && !state.flags.pearlTaken) {
    spots.push({ kind: 'pearl', x: 610, y: 420, r: 24, label: 'MOON PEARL' });
  }
  if (state.room === 'garden' && state.fireflyOut && !state.flags.fireflyTaken) {
    spots.push({ kind: 'firefly', x: 820, y: 240, r: 22, label: 'FIREFLY' });
  }
  return spots;
}

export function revealedAt(state, x, y) {
  for (const s of revealedSpots(state)) {
    const dx = x - s.x, dy = y - s.y;
    if (dx * dx + dy * dy <= s.r * s.r) return s;
  }
  return null;
}
