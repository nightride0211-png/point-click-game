// THE UNPAINTING — mouse + keyboard input: hover changes the cursor to say what
// answers back, Tab/arrows browse hotspots, Enter uses one, number keys pick an
// inventory item, Esc puts it away. Clicks are reported in canvas coordinates.
import { LAYOUT } from './config.js';
import { HOTSPOTS } from './rooms.js';
import { clickHotspot, clickInventory, clickRevealed, hotspotAt, revealedAt } from './actions.js';
import { createState } from './state.js';

export function attachInput(canvas, state, onRestart) {
  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  function inventoryIndexAt(x, y) {
    if (y < LAYOUT.inventory.y + 10 || y > LAYOUT.inventory.y + 70) return -1;
    if (x < 330) return -1;
    const i = Math.floor((x - 330) / 106);
    return i < state.inventory.length ? i : -1;
  }

  canvas.addEventListener('mousemove', (event) => {
    const { x, y } = toCanvas(event);
    const h = hotspotAt(state, x, y);
    state.hover = h ? h.id : null;
    canvas.style.cursor = h || revealedAt(state, x, y) || inventoryIndexAt(x, y) >= 0 ? 'pointer' : 'default';
  });

  canvas.addEventListener('click', (event) => {
    const { x, y } = toCanvas(event);
    if (state.ending) {
      const fresh = createState();
      Object.assign(state, fresh);
      onRestart();
      return;
    }
    const inv = inventoryIndexAt(x, y);
    if (inv >= 0) { clickInventory(state, inv); return; }
    const spot = revealedAt(state, x, y);
    if (spot) { clickRevealed(state, spot.kind); return; }
    const h = hotspotAt(state, x, y);
    if (h) clickHotspot(state, h);
  });

  window.addEventListener('keydown', (event) => {
    if (state.ending) {
      if (event.key === 'Enter' || event.key === ' ') {
        const fresh = createState();
        Object.assign(state, fresh);
        onRestart();
      }
      return;
    }
    const list = HOTSPOTS.filter((h) => h.room === state.room);
    if (event.key === 'Tab' || event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      state.keyboardUsed = true;
      state.focusIndex = (state.focusIndex + 1) % list.length;
      state.hover = list[state.focusIndex].id;
      event.preventDefault();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      state.keyboardUsed = true;
      state.focusIndex = (state.focusIndex - 1 + list.length) % list.length;
      state.hover = list[state.focusIndex].id;
      event.preventDefault();
    } else if (event.key === 'Enter' || event.key === ' ') {
      state.keyboardUsed = true;
      clickHotspot(state, list[state.focusIndex % list.length]);
      event.preventDefault();
    } else if (event.key === 'Escape') {
      state.selected = -1;
    } else if (/^[1-9]$/.test(event.key)) {
      clickInventory(state, Number(event.key) - 1);
    }
  });
}
