// THE UNPAINTING — bootstrap: fixed-timestep loop, canvas scaling, ?shot= staging,
// and the debug hooks the playtest uses (window.__shotReady, window.__debugState).
import { VIEW } from './config.js';
import { createState, stepParticles } from './state.js';
import { draw } from './render.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const state = createState();

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

attachInput(canvas, state, () => { status.textContent = state.dialogue; });

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(shot, state);
  window.__shotReady = true;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  stepParticles(state, dt);
  draw(ctx, state);
  status.textContent = state.dialogue;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__debugState = () => ({
  room: state.room,
  dialogue: state.dialogue,
  inventory: state.inventory.map((i) => i.name),
  unpainted: [...state.unpainted],
  ending: state.ending ? state.ending.key : null,
  clicks: state.clicks,
});
