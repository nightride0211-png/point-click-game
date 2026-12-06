// THE UNPAINTING — game state: flags, inventory, particles, endings.
// Pip, the NPC painter, remembers what the player did: dialogue and the attic's
// final choice change with the flags set here.
import { HOTSPOTS, ROOMS, START_INVENTORY } from './rooms.js';

export function createState() {
  return {
    room: 'studio',
    visited: ['studio'],
    // One flag per story beat; the attic ending and Pip's lines read these.
    flags: {
      catGone: false, potGone: false, clockGone: false,
      keyTaken: false, doorOpen: false,
      sunGone: false, night: false, fireflyTaken: false,
      treeGone: false, fountainGone: false, pearlTaken: false, gateOpen: false,
      portraitGone: false, mirrorGone: false, photoTaken: false,
      pipGone: false, repainted: false,
    },
    unpainted: new Set(),
    inventory: START_INVENTORY.map((i) => ({ ...i })),
    selected: -1,
    dialogue: ROOMS.studio.intro,
    speaker: 'PIP',
    particles: [],
    log: ['You are Pip, a painter. Everything you click gets UN-PAINTED.'],
    clicks: 0,
    unpaintedCount: 0,
    ending: null,
    hover: null,
    focusIndex: 0,
    keyboardUsed: false,
    keyRevealed: false,
    pearlRevealed: false,
    fireflyOut: false,
  };
}

export function roomHotspots(state) {
  return HOTSPOTS.filter((h) => h.room === state.room);
}

export function isUnpainted(state, id) {
  return state.unpainted.has(id);
}

export function addItem(state, item) {
  state.inventory.push(item);
}

export function removeItem(state, id) {
  const i = state.inventory.findIndex((it) => it.id === id);
  if (i >= 0) state.inventory.splice(i, 1);
  if (state.selected >= state.inventory.length) state.selected = -1;
}

export function hasItem(state, id) {
  return state.inventory.some((it) => it.id === id);
}

export function paintBlobs(state) {
  return state.inventory.filter((it) => it.kind === 'paint').length;
}

export function say(state, text) {
  state.dialogue = text;
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

/** Burst of paint strokes flying from (x, y) toward the inventory strip. */
export function burst(state, x, y, color, n = 42) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = 60 + Math.random() * 260;
    state.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60,
      life: 0.9 + Math.random() * 0.5, age: 0, color,
      size: 3 + Math.random() * 7,
    });
  }
}

export function stepParticles(state, dt) {
  for (const p of state.particles) {
    p.age += dt;
    // After the burst, drift down toward the inventory strip.
    p.vy += 260 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
  }
  state.particles = state.particles.filter((p) => p.age < p.life);
}
