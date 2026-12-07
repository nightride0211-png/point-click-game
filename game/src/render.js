// THE UNPAINTING — all drawing: three painted rooms, Pip the painter, hotspots
// with their name tags, ghost outlines where things were un-painted, the dialogue
// box, the inventory strip, and the ending screen. No external assets: every
// brush stroke is drawn with canvas paths.
import { LAYOUT, PALETTE, VIEW } from './config.js';
import { HOTSPOTS, ROOMS } from './rooms.js';
import { revealedSpots, hotspotAt } from './actions.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Deterministic PRNG (mulberry32): screenshots must be byte-identical across runs,
    so no Math.random() anywhere in the render path. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function blob(ctx, x, y, rx, ry, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A few loose brush strokes over a shape, for the painted look.
    Seeded, so the same frame is drawn every run. */
function strokes(ctx, x, y, w, h, color, n = 8, seed = 1) {
  const r = rng(seed);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i += 1) {
    const sx = x + r() * w, sy = y + r() * h;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 14 + r() * 26, sy + (r() - 0.5) * 10);
    ctx.stroke();
  }
  ctx.restore();
}

function tag(ctx, x, y, text, highlight) {
  ctx.save();
  ctx.font = 'bold 13px sans-serif';
  const w = ctx.measureText(text).width + 18;
  const bx = Math.max(8, Math.min(VIEW.width - w - 8, x - w / 2));
  ctx.fillStyle = highlight ? '#e5484d' : 'rgba(43,29,18,0.88)';
  rr(ctx, bx, y, w, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#fff6e0';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + 9, y + 12);
  ctx.restore();
}

function ghostOutline(ctx, h, color = 'rgba(43,29,18,0.55)') {
  ctx.save();
  ctx.setLineDash([7, 6]);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  if (h.shape === 'circle') {
    ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.stroke();
  } else {
    rr(ctx, h.x, h.y, h.w, h.h, 12); ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
  const cx = h.shape === 'circle' ? h.x : h.x + h.w / 2;
  let cy = h.shape === 'circle' ? h.y - h.r - 16 : h.y - 14;
  if (cy < 64) cy = (h.shape === 'circle' ? h.y + h.r : h.y + h.h) + 26;
  tag(ctx, cx, cy, 'FORGOTTEN', false);
}

// ---- Pip, the painter: round head, beret, smock, big brush. Reads by silhouette. ----
function drawPip(ctx, x, y, scale, gone) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (gone) {
    // Un-painted Pip: a puddle of red paint and a floating beret.
    blob(ctx, 0, 78, 58, 14, '#e5484d');
    blob(ctx, -30, 74, 18, 8, '#e5484d');
    blob(ctx, 34, 76, 14, 7, '#e5484d');
    ctx.fillStyle = '#2b4a8f';
    ctx.beginPath(); ctx.ellipse(-8, 30, 34, 10, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }
  // legs
  ctx.fillStyle = '#3a2a1a';
  ctx.fillRect(-16, 52, 13, 30);
  ctx.fillRect(4, 52, 13, 30);
  // smock
  ctx.fillStyle = '#fff6e0';
  rr(ctx, -30, -6, 60, 62, 14); ctx.fill();
  ctx.fillStyle = '#e5484d'; ctx.beginPath(); ctx.arc(-12, 22, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4db2e8'; ctx.beginPath(); ctx.arc(10, 30, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f5b301'; ctx.beginPath(); ctx.arc(2, 12, 5, 0, Math.PI * 2); ctx.fill();
  // arm + big brush
  ctx.strokeStyle = '#f2c89b'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(24, 8); ctx.lineTo(52, -6); ctx.stroke();
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(48, -10); ctx.lineTo(66, -34); ctx.stroke();
  ctx.fillStyle = '#e5484d';
  ctx.beginPath(); ctx.moveTo(66, -34); ctx.lineTo(78, -52); ctx.lineTo(56, -50); ctx.closePath(); ctx.fill();
  // head
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath(); ctx.arc(0, -28, 24, 0, Math.PI * 2); ctx.fill();
  // beret
  ctx.fillStyle = '#2b4a8f';
  ctx.beginPath(); ctx.ellipse(-2, -46, 28, 11, -0.12, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-24, -48, 8, 6);
  // face
  ctx.fillStyle = '#2b1d12';
  ctx.beginPath(); ctx.arc(-8, -30, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(8, -30, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2b1d12'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, -22, 8, 0.15, Math.PI - 0.15); ctx.stroke();
  ctx.restore();
}

// ---- Room scenes ----
function drawStudio(ctx, state) {
  const room = ROOMS.studio;
  // Deep warm wall: a gradient, not a flat sheet — dusk light from the window.
  const wallGrad = ctx.createLinearGradient(0, 54, 0, 394);
  wallGrad.addColorStop(0, '#ffcf7d');
  wallGrad.addColorStop(1, '#f0a24c');
  ctx.fillStyle = wallGrad; ctx.fillRect(0, 54, 1280, 340);
  // skirting board
  ctx.fillStyle = '#a06a35'; ctx.fillRect(0, 378, 1280, 16);
  ctx.fillStyle = 'rgba(255,246,224,0.5)'; ctx.fillRect(0, 378, 1280, 3);
  // floorboards
  const floorGrad = ctx.createLinearGradient(0, 394, 0, 568);
  floorGrad.addColorStop(0, '#c98a4b');
  floorGrad.addColorStop(1, '#a96f36');
  ctx.fillStyle = floorGrad; ctx.fillRect(0, 394, 1280, 174);
  ctx.strokeStyle = 'rgba(43,29,18,0.25)'; ctx.lineWidth = 2;
  for (const y of [424, 456, 488, 520, 550]) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1280, y); ctx.stroke();
  }
  for (const [x, y] of [[180, 394, 424], [520, 424, 456], [900, 456, 488], [320, 488, 520], [760, 520, 550]]) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 32); ctx.stroke();
  }
  strokes(ctx, 0, 60, 1280, 330, '#ffffff', 26, 11);
  // warm light shaft from the window onto the floor
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.moveTo(90, 262); ctx.lineTo(260, 262); ctx.lineTo(430, 560); ctx.lineTo(170, 560);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // soft shadows under the furniture and the painter
  for (const [x, y, rx] of [[545, 518, 78], [700, 432, 66], [1017, 414, 120], [198, 544, 56], [1220, 442, 52], [895, 514, 48], [315, 472, 34]]) {
    blob(ctx, x, y, rx, 11, 'rgba(43,29,18,0.20)');
  }
  // rug, with a gold border and diamonds
  ctx.fillStyle = '#c94f6d'; rr(ctx, 380, 470, 460, 78, 20); ctx.fill();
  ctx.fillStyle = '#e8a0b0'; rr(ctx, 400, 482, 420, 54, 14); ctx.fill();
  ctx.strokeStyle = '#f5b301'; ctx.lineWidth = 2.5;
  rr(ctx, 408, 490, 404, 38, 10); ctx.stroke();
  ctx.fillStyle = '#c94f6d';
  for (const dx of [470, 610, 750]) {
    ctx.beginPath(); ctx.moveTo(dx, 501); ctx.lineTo(dx + 8, 509); ctx.lineTo(dx, 517); ctx.lineTo(dx - 8, 509); ctx.closePath(); ctx.fill();
  }
  // window: blue sky, sun, hills — plus deep red curtains
  const win = HOTSPOTS.find((h) => h.id === 'window');
  ctx.fillStyle = '#7ec8f7'; ctx.fillRect(win.x, win.y, win.w, win.h);
  blob(ctx, win.x + 150, win.y + 42, 26, 26, '#ffe95e');
  ctx.fillStyle = '#5fbf6a';
  ctx.beginPath(); ctx.moveTo(win.x, win.y + win.h); ctx.lineTo(win.x, win.y + 130);
  ctx.quadraticCurveTo(win.x + 100, win.y + 100, win.x + win.w, win.y + 132);
  ctx.lineTo(win.x + win.w, win.y + win.h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 8;
  ctx.strokeRect(win.x, win.y, win.w, win.h);
  ctx.beginPath(); ctx.moveTo(win.x + win.w / 2, win.y); ctx.lineTo(win.x + win.w / 2, win.y + win.h); ctx.stroke();
  ctx.fillStyle = '#a83246';
  ctx.beginPath(); ctx.moveTo(56, 84); ctx.lineTo(104, 84); ctx.lineTo(96, 268); ctx.lineTo(62, 268); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(282, 84); ctx.lineTo(234, 84); ctx.lineTo(242, 268); ctx.lineTo(276, 268); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c94f6d';
  ctx.fillRect(52, 84, 236, 10);
  // shelf of paint jars on the wall, between window and clock
  ctx.fillStyle = '#7a4a21'; ctx.fillRect(300, 122, 220, 10);
  ctx.fillRect(312, 132, 10, 14); ctx.fillRect(498, 132, 10, 14);
  const jarColors = ['#e5484d', '#4db2e8', '#f5b301', '#3f9e4d', '#8a5a9e'];
  jarColors.forEach((c, i) => {
    const jx = 316 + i * 40;
    ctx.fillStyle = c; rr(ctx, jx, 96, 28, 26, 6); ctx.fill();
    ctx.fillStyle = '#fff6e0'; ctx.fillRect(jx + 4, 92, 20, 6);
    blob(ctx, jx + 14, jx % 2 ? 104 : 112, 5, 4, 'rgba(255,255,255,0.45)');
  });
  // two small framed paintings on the wall, between clock and easel
  for (const [fx, mini] of [[672, 'sun'], [744, 'hill']]) {
    ctx.fillStyle = '#fff6e0'; ctx.fillRect(fx, 72, 56, 46);
    ctx.strokeStyle = '#f5b301'; ctx.lineWidth = 4; ctx.strokeRect(fx, 72, 56, 46);
    ctx.fillStyle = '#7ec8f7'; ctx.fillRect(fx + 5, 77, 46, 24);
    if (mini === 'sun') blob(ctx, fx + 34, 88, 8, 8, '#ffe95e');
    ctx.fillStyle = '#5fbf6a';
    ctx.beginPath(); ctx.moveTo(fx + 5, 112); ctx.quadraticCurveTo(fx + 28, 96, fx + 51, 112);
    ctx.lineTo(fx + 51, 113); ctx.lineTo(fx + 5, 113); ctx.closePath(); ctx.fill();
  }
  // standing lamp with a warm glow, left of the rug
  const lampGlow = ctx.createRadialGradient(315, 318, 8, 315, 318, 100);
  lampGlow.addColorStop(0, 'rgba(255,214,110,0.35)');
  lampGlow.addColorStop(1, 'rgba(255,214,110,0)');
  ctx.fillStyle = lampGlow; ctx.beginPath(); ctx.arc(315, 318, 100, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a4a21'; ctx.fillRect(311, 340, 8, 128);
  ctx.fillStyle = '#2b1d12'; ctx.beginPath(); ctx.ellipse(315, 470, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e5484d';
  ctx.beginPath(); ctx.moveTo(292, 300); ctx.lineTo(338, 300); ctx.lineTo(330, 342); ctx.lineTo(300, 342); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f5b301'; ctx.fillRect(290, 298, 50, 5);
  blob(ctx, 315, 322, 14, 10, '#ffe9a8');
  // clock
  const clock = HOTSPOTS.find((h) => h.id === 'clock');
  if (!state.unpainted.has('clock')) {
    blob(ctx, clock.x, clock.y, clock.r, clock.r, '#fff6e0');
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(clock.x, clock.y, clock.r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#2b1d12'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(clock.x, clock.y); ctx.lineTo(clock.x, clock.y - 30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(clock.x, clock.y); ctx.lineTo(clock.x + 22, clock.y + 8); ctx.stroke();
    blob(ctx, clock.x, clock.y, 5, 5, '#e5484d');
  }
  // easel + painting of a sun
  const easel = HOTSPOTS.find((h) => h.id === 'easel');
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(easel.x + 20, easel.y + easel.h); ctx.lineTo(easel.x + 60, easel.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(easel.x + easel.w - 20, easel.y + easel.h); ctx.lineTo(easel.x + easel.w - 60, easel.y); ctx.stroke();
  ctx.fillStyle = '#fff6e0'; ctx.fillRect(easel.x + 18, easel.y + 12, easel.w - 36, easel.h - 70);
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 5; ctx.strokeRect(easel.x + 18, easel.y + 12, easel.w - 36, easel.h - 70);
  blob(ctx, easel.x + easel.w / 2, easel.y + 78, 34, 34, '#ffe95e');
  ctx.strokeStyle = '#f5b301'; ctx.lineWidth = 3;
  for (let i = 0; i < 6; i += 1) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.5;
    ctx.beginPath();
    ctx.moveTo(easel.x + easel.w / 2 + Math.cos(a) * 40, easel.y + 78 + Math.sin(a) * 40);
    ctx.lineTo(easel.x + easel.w / 2 + Math.cos(a) * 50, easel.y + 78 + Math.sin(a) * 50);
    ctx.stroke();
  }
  ctx.strokeStyle = '#2b1d12'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(easel.x + 60, easel.y + 52, 7, Math.PI, 0); ctx.stroke();
  ctx.beginPath(); ctx.arc(easel.x + 78, easel.y + 46, 7, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#5fbf6a';
  ctx.beginPath(); ctx.moveTo(easel.x + 18, easel.y + 150); ctx.quadraticCurveTo(easel.x + easel.w / 2, easel.y + 120, easel.x + easel.w - 18, easel.y + 150);
  ctx.lineTo(easel.x + easel.w - 18, easel.y + easel.h - 58); ctx.lineTo(easel.x + 18, easel.y + easel.h - 58); ctx.closePath(); ctx.fill();
  // paint pot
  const pot = HOTSPOTS.find((h) => h.id === 'pot');
  if (!state.unpainted.has('pot')) {
    ctx.fillStyle = '#e5484d'; rr(ctx, pot.x, pot.y, pot.w, pot.h, 10); ctx.fill();
    ctx.fillStyle = '#f7b95c'; ctx.fillRect(pot.x + 8, pot.y - 6, pot.w - 16, 12);
    blob(ctx, pot.x + pot.w / 2, pot.y + 16, 26, 8, '#b02a2e');
  }
  // cat on the rug (sits on the key)
  const cat = HOTSPOTS.find((h) => h.id === 'cat');
  if (!state.unpainted.has('cat')) {
    ctx.fillStyle = '#e8823a';
    blob(ctx, cat.x + 75, cat.y + 55, 62, 34, '#e8823a');
    blob(ctx, cat.x + 108, cat.y + 26, 26, 24, '#e8823a');
    ctx.beginPath(); ctx.moveTo(cat.x + 92, cat.y + 8); ctx.lineTo(cat.x + 98, cat.y - 14); ctx.lineTo(cat.x + 108, cat.y + 6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cat.x + 118, cat.y + 6); ctx.lineTo(cat.x + 126, cat.y - 14); ctx.lineTo(cat.x + 130, cat.y + 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8823a'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cat.x + 18, cat.y + 60); ctx.quadraticCurveTo(cat.x - 8, cat.y + 20, cat.x + 16, cat.y + 8); ctx.stroke();
    ctx.fillStyle = '#2b1d12';
    ctx.beginPath(); ctx.arc(cat.x + 100, cat.y + 24, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cat.x + 116, cat.y + 24, 3, 0, Math.PI * 2); ctx.fill();
  }
  // door
  const door = HOTSPOTS.find((h) => h.id === 'door');
  ctx.fillStyle = state.flags.doorOpen ? '#2b1d12' : '#8a5a3b';
  ctx.fillRect(door.x, door.y, door.w, door.h);
  ctx.strokeStyle = '#5e3a22'; ctx.lineWidth = 5; ctx.strokeRect(door.x, door.y, door.w, door.h);
  if (state.flags.doorOpen) {
    ctx.fillStyle = '#7ec8f7'; ctx.fillRect(door.x + 10, door.y + 10, door.w - 20, door.h - 20);
    blob(ctx, door.x + 48, door.y + 70, 16, 16, '#ffe95e');
  } else {
    blob(ctx, door.x + 20, door.y + 160, 8, 8, '#f5b301');
    ctx.fillStyle = '#f5b301'; ctx.fillRect(door.x + 14, door.y + 152, 12, 16);
  }
  // stool with a palette, right of the rug
  ctx.fillStyle = '#8a5a3b';
  ctx.beginPath(); ctx.ellipse(895, 462, 44, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(866, 472, 10, 40); ctx.fillRect(914, 472, 10, 40);
  blob(ctx, 895, 448, 30, 15, '#fff6e0');
  blob(ctx, 880, 444, 5, 5, '#e5484d');
  blob(ctx, 895, 440, 5, 5, '#4db2e8');
  blob(ctx, 910, 446, 5, 5, '#f5b301');
  // paint tubes and a brush jar on the floor, left of the door
  const tubeColors = ['#e5484d', '#4db2e8', '#f5b301', '#3f9e4d'];
  [[995, 505], [1035, 520], [1075, 500], [1115, 518]].forEach(([tx, ty], i) => {
    ctx.fillStyle = tubeColors[i]; rr(ctx, tx, ty, 34, 12, 5); ctx.fill();
    ctx.fillStyle = '#c9d8e8'; ctx.fillRect(tx + 30, ty + 2, 6, 8);
  });
  ctx.fillStyle = '#bcd6e8'; rr(ctx, 978, 470, 26, 34, 6); ctx.fill();
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4;
  for (const [bx, tip] of [[984, 448], [991, 442], [998, 450]]) {
    ctx.beginPath(); ctx.moveTo(bx, 474); ctx.lineTo(bx + 4, tip); ctx.stroke();
  }
  // paint splats on the floorboards
  blob(ctx, 372, 556, 10, 5, '#e5484d');
  blob(ctx, 850, 553, 8, 4, '#4db2e8');
  blob(ctx, 962, 550, 9, 4, '#f5b301');
  blob(ctx, 1150, 556, 7, 4, '#3f9e4d');
  // Pip stands in the middle of his studio
  drawPip(ctx, 700, 330, 1.15, false);
}

function drawGarden(ctx, state) {
  const night = state.flags.night;
  ctx.fillStyle = night ? PALETTE.gardenNight : ROOMS.garden.wall;
  ctx.fillRect(0, 54, 1280, 340);
  ctx.fillStyle = night ? '#16224d' : ROOMS.garden.wallLow;
  ctx.fillRect(0, 380, 1280, 14);
  ctx.fillStyle = night ? '#2e4d2e' : ROOMS.garden.floor;
  ctx.fillRect(0, 394, 1280, 166);
  if (night) {
    ctx.fillStyle = '#fff6e0';
    for (let i = 0; i < 70; i += 1) {
      const sx = (i * 173) % 1280, sy = 70 + ((i * 97) % 260);
      ctx.fillRect(sx, sy, 3, 3);
    }
    // a few brighter stars with a halo
    for (const [bx, by] of [[420, 110], [760, 90], [980, 150], [180, 200], [1140, 100]]) {
      blob(ctx, bx, by, 7, 7, 'rgba(255,246,224,0.35)');
      ctx.fillStyle = '#fff6e0';
      ctx.fillRect(bx - 2, by - 2, 4, 4);
    }
    blob(ctx, 200, 120, 40, 40, '#e8f4ff', 0.9);
    blob(ctx, 200, 120, 30, 30, '#c9d8e8', 0.9);
  }
  strokes(ctx, 0, 60, 1280, 330, '#ffffff', 20, 22);
  // distant hills on the horizon, and a low hedge along the grass line
  ctx.fillStyle = night ? '#1d3a2a' : '#4d8f57';
  ctx.beginPath(); ctx.moveTo(0, 394);
  ctx.quadraticCurveTo(320, 330, 640, 388);
  ctx.quadraticCurveTo(960, 336, 1280, 390);
  ctx.lineTo(1280, 394); ctx.closePath(); ctx.fill();
  ctx.fillStyle = night ? '#24402e' : '#3f9e4d';
  for (let hx = 0; hx < 1280; hx += 64) {
    blob(ctx, hx + 32, 392, 34, 12, night ? '#24402e' : '#3f9e4d');
  }
  // tree
  const tree = HOTSPOTS.find((h) => h.id === 'tree');
  if (!state.unpainted.has('tree')) {
    ctx.fillStyle = '#7a4a21'; ctx.fillRect(tree.x + 90, tree.y + 150, 30, 110);
    blob(ctx, tree.x + 105, tree.y + 80, 95, 80, night ? '#2e6b38' : '#3f9e4d');
    blob(ctx, tree.x + 60, tree.y + 130, 55, 45, night ? '#2e6b38' : '#57b368');
    blob(ctx, tree.x + 150, tree.y + 130, 55, 45, night ? '#2e6b38' : '#57b368');
    ctx.fillStyle = '#e5484d';
    blob(ctx, tree.x + 60, tree.y + 110, 9, 9, '#e5484d');
    blob(ctx, tree.x + 140, tree.y + 90, 9, 9, '#e5484d');
    blob(ctx, tree.x + 100, tree.y + 150, 9, 9, '#e5484d');
  }
  // sun
  const sun = HOTSPOTS.find((h) => h.id === 'sun');
  if (!state.unpainted.has('sun')) {
    blob(ctx, sun.x, sun.y, sun.r, sun.r, '#ffe95e');
    ctx.strokeStyle = '#f5b301'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(sun.x + Math.cos(a) * (sun.r + 8), sun.y + Math.sin(a) * (sun.r + 8));
      ctx.lineTo(sun.x + Math.cos(a) * (sun.r + 26), sun.y + Math.sin(a) * (sun.r + 26));
      ctx.stroke();
    }
  }
  // fountain
  const fountain = HOTSPOTS.find((h) => h.id === 'fountain');
  if (!state.unpainted.has('fountain')) {
    ctx.fillStyle = '#8a8f96'; rr(ctx, fountain.x, fountain.y + 60, fountain.w, 90, 30); ctx.fill();
    blob(ctx, fountain.x + fountain.w / 2, fountain.y + 100, 92, 26, '#4db2e8');
    ctx.fillStyle = '#8a8f96'; ctx.fillRect(fountain.x + 96, fountain.y + 10, 28, 60);
    blob(ctx, fountain.x + 110, fountain.y + 12, 22, 12, '#4db2e8');
    blob(ctx, fountain.x + 110, fountain.y + 40, 34, 10, '#7ec8f7', 0.8);
  }
  // bird on the fountain edge
  if (!state.unpainted.has('bird')) {
    ctx.fillStyle = '#4db2e8';
    blob(ctx, 700, 262, 26, 18, '#4db2e8');
    blob(ctx, 722, 252, 11, 10, '#4db2e8');
    ctx.fillStyle = '#f5b301';
    ctx.beginPath(); ctx.moveTo(732, 250); ctx.lineTo(744, 254); ctx.lineTo(732, 258); ctx.closePath(); ctx.fill();
  }
  // bench
  const bench = HOTSPOTS.find((h) => h.id === 'bench');
  ctx.fillStyle = '#8a5a3b';
  ctx.fillRect(bench.x, bench.y, bench.w, 14);
  ctx.fillRect(bench.x, bench.y - 44, bench.w, 14);
  ctx.fillRect(bench.x + 8, bench.y + 14, 12, 44);
  ctx.fillRect(bench.x + bench.w - 20, bench.y + 14, 12, 44);
  // wildflowers on the grass, in the empty stretches
  const flowerColors = ['#e5484d', '#ffe95e', '#fff6e0', '#f78fb3', '#e5484d', '#ffe95e'];
  [[60, 500], [100, 530], [150, 480], [380, 520], [430, 545], [760, 500], [800, 535], [1090, 520], [1140, 490]].forEach(([fx, fy], i) => {
    ctx.strokeStyle = night ? '#2e6b38' : '#2e7d32'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 16); ctx.stroke();
    blob(ctx, fx, fy - 20, 6, 6, flowerColors[i % flowerColors.length]);
    blob(ctx, fx - 2, fy - 22, 2, 2, '#fff6e0');
  });
  // fireflies at night
  if (night && state.fireflyOut && !state.flags.fireflyTaken) {
    ctx.fillStyle = '#ffe95e';
    blob(ctx, 820, 240, 8, 8, '#ffe95e');
    blob(ctx, 860, 300, 6, 6, '#ffe95e', 0.7);
    blob(ctx, 760, 310, 6, 6, '#ffe95e', 0.7);
  }
  // gate
  const gate = HOTSPOTS.find((h) => h.id === 'gate');
  ctx.fillStyle = '#3a3a3a';
  ctx.fillRect(gate.x, gate.y, gate.w, gate.h);
  ctx.strokeStyle = '#222'; ctx.lineWidth = 4;
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath(); ctx.moveTo(gate.x + 14 + i * 18, gate.y); ctx.lineTo(gate.x + 14 + i * 18, gate.y + gate.h); ctx.stroke();
  }
  if (state.flags.gateOpen) {
    ctx.fillStyle = '#b98a6e'; ctx.fillRect(gate.x + 8, gate.y + 8, gate.w - 16, gate.h - 16);
    ctx.fillStyle = '#2b1d12'; ctx.fillRect(gate.x + 30, gate.y + 120, 40, 90);
  }
  drawPip(ctx, 420, 340, 1.1, false);
}

function drawAttic(ctx, state) {
  const room = ROOMS.attic;
  ctx.fillStyle = room.wall; ctx.fillRect(0, 54, 1280, 340);
  ctx.fillStyle = room.wallLow; ctx.fillRect(0, 380, 1280, 14);
  ctx.fillStyle = room.floor; ctx.fillRect(0, 394, 1280, 166);
  // roof beams
  ctx.strokeStyle = '#5e3a22'; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(0, 54); ctx.lineTo(640, 190); ctx.lineTo(1280, 54); ctx.stroke();
  strokes(ctx, 0, 60, 1280, 330, '#ffffff', 16, 33);
  // round window
  const win = HOTSPOTS.find((h) => h.id === 'atticwindow');
  blob(ctx, win.x, win.y, win.r, win.r, '#7ec8f7');
  blob(ctx, win.x - 12, win.y - 14, 14, 14, '#fff6e0', 0.9);
  ctx.strokeStyle = '#5e3a22'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(win.x, win.y, win.r, 0, Math.PI * 2); ctx.stroke();
  // mirror
  const mirror = HOTSPOTS.find((h) => h.id === 'mirror');
  if (!state.unpainted.has('mirror')) {
    ctx.fillStyle = '#bcd6e8'; ctx.fillRect(mirror.x, mirror.y, mirror.w, mirror.h);
    ctx.strokeStyle = '#f5b301'; ctx.lineWidth = 6; ctx.strokeRect(mirror.x, mirror.y, mirror.w, mirror.h);
    ctx.fillStyle = 'rgba(255,246,224,0.7)';
    ctx.beginPath(); ctx.moveTo(mirror.x + 20, mirror.y + mirror.h); ctx.lineTo(mirror.x + 70, mirror.y); ctx.lineTo(mirror.x + 100, mirror.y); ctx.lineTo(mirror.x + 50, mirror.y + mirror.h); ctx.closePath(); ctx.fill();
    // tiny reflection of Pip
    ctx.fillStyle = '#2b4a8f'; ctx.beginPath(); ctx.ellipse(mirror.x + 75, mirror.y + 90, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2c89b'; ctx.beginPath(); ctx.arc(mirror.x + 75, mirror.y + 66, 14, 0, Math.PI * 2); ctx.fill();
  }
  // portrait of the painter
  const portrait = HOTSPOTS.find((h) => h.id === 'portrait');
  if (!state.unpainted.has('portrait')) {
    ctx.fillStyle = '#f7e3c0'; ctx.fillRect(portrait.x, portrait.y, portrait.w, portrait.h);
    ctx.strokeStyle = '#f5b301'; ctx.lineWidth = 8; ctx.strokeRect(portrait.x, portrait.y, portrait.w, portrait.h);
    ctx.fillStyle = '#2b4a8f'; ctx.beginPath(); ctx.ellipse(portrait.x + 100, portrait.y + 74, 44, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2c89b'; ctx.beginPath(); ctx.arc(portrait.x + 100, portrait.y + 108, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b1d12';
    ctx.beginPath(); ctx.arc(portrait.x + 88, portrait.y + 104, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(portrait.x + 112, portrait.y + 104, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(portrait.x + 130, portrait.y + 160); ctx.lineTo(portrait.x + 168, portrait.y + 110); ctx.stroke();
    ctx.fillStyle = '#e5484d'; ctx.beginPath(); ctx.moveTo(portrait.x + 168, portrait.y + 110); ctx.lineTo(portrait.x + 180, portrait.y + 96); ctx.lineTo(portrait.x + 158, portrait.y + 92); ctx.closePath(); ctx.fill();
  }
  // chest
  const chest = HOTSPOTS.find((h) => h.id === 'chest');
  ctx.fillStyle = '#6e4526'; rr(ctx, chest.x, chest.y, chest.w, chest.h, 10); ctx.fill();
  ctx.fillStyle = '#8a5a3b'; ctx.fillRect(chest.x, chest.y, chest.w, 22);
  ctx.fillStyle = '#f5b301'; ctx.fillRect(chest.x + chest.w / 2 - 10, chest.y + 8, 20, 20);
  // the Last Brush on its pedestal
  const brush = HOTSPOTS.find((h) => h.id === 'brush');
  ctx.fillStyle = '#8a5a3b'; ctx.fillRect(brush.x + 30, brush.y + 44, 50, 36);
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(brush.x + 20, brush.y + 44); ctx.lineTo(brush.x + 55, brush.y + 2); ctx.stroke();
  ctx.fillStyle = '#ffe95e';
  ctx.beginPath(); ctx.moveTo(brush.x + 55, brush.y + 2); ctx.lineTo(brush.x + 76, brush.y - 22); ctx.lineTo(brush.x + 42, brush.y - 18); ctx.closePath(); ctx.fill();
  // Pip, unless he has been un-painted
  drawPip(ctx, 700, 340, 1.1, state.unpainted.has('pip'));
}

// ---- HUD ----
function drawTitleBar(ctx, state) {
  const room = ROOMS[state.room];
  ctx.fillStyle = '#2b1d12';
  ctx.fillRect(0, 0, 1280, 54);
  ctx.fillStyle = '#ffe95e';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('THE UNPAINTING', 20, 28);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '15px sans-serif';
  ctx.fillText('— every click un-paints the world', 240, 29);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#7ec8f7';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(`${room.name}  ·  ${room.tag}`, 1260, 20);
  ctx.fillStyle = '#f5b301';
  ctx.font = '14px sans-serif';
  ctx.fillText(`UN-PAINTED ${state.unpaintedCount}  ·  ROOMS ${state.visited.length}/3  ·  ENDINGS ${state.ending ? 1 : 0}/3`, 1260, 42);
  ctx.textAlign = 'left';
}

function drawDialogue(ctx, state) {
  const d = LAYOUT.dialogue;
  ctx.fillStyle = PALETTE.paper;
  rr(ctx, d.x, d.y, d.w, d.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 3;
  rr(ctx, d.x, d.y, d.w, d.h, 12);
  ctx.stroke();
  // Pip's portrait chip
  ctx.fillStyle = '#2b4a8f';
  ctx.beginPath(); ctx.arc(d.x + 34, d.y + 33, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath(); ctx.arc(d.x + 34, d.y + 30, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b4a8f';
  ctx.beginPath(); ctx.ellipse(d.x + 34, d.y + 16, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b1d12';
  ctx.font = '15px sans-serif';
  ctx.textBaseline = 'middle';
  wrapText(ctx, state.dialogue, d.x + 66, d.y + 33, d.w - 90, 19);
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
    else line = test;
  }
  lines.push(line);
  const startY = y - ((lines.length - 1) * lh) / 2;
  ctx.textAlign = 'left';
  lines.forEach((l, i) => ctx.fillText(l, x, startY + i * lh));
}

function drawInventory(ctx, state) {
  const inv = LAYOUT.inventory;
  ctx.fillStyle = '#2b1d12';
  ctx.fillRect(inv.x, inv.y, inv.w, inv.h);
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('INVENTORY:', 18, inv.y + 22);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#f5b301';
  ctx.fillText('TAB / ← → to browse · ENTER to use · ESC to put away', 18, inv.y + 58);
  let x = 330;
  state.inventory.forEach((item, i) => {
    const selected = state.selected === i;
    ctx.fillStyle = selected ? '#e5484d' : '#fff6e0';
    rr(ctx, x, inv.y + 10, 96, 60, 10);
    ctx.fill();
    if (selected) { ctx.strokeStyle = '#ffe95e'; ctx.lineWidth = 3; rr(ctx, x, inv.y + 10, 96, 60, 10); ctx.stroke(); }
    blob(ctx, x + 48, inv.y + 30, 16, 12, item.color);
    ctx.fillStyle = '#2b1d12';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(item.name, x + 48, inv.y + 58);
    ctx.textAlign = 'left';
    x += 106;
  });
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    blob(ctx, p.x, p.y, p.size, p.size * 0.7, p.color);
  }
  ctx.globalAlpha = 1;
}

function drawRevealed(ctx, state) {
  for (const s of revealedSpots(state)) {
    // Fixed pulse: the reveal glow must be identical in every run, or the
    // staged screenshots change from frame to frame.
    const pulse = 1;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(pulse, pulse);
    if (s.kind === 'key') {
      ctx.strokeStyle = '#f5b301'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(-6, 0, 10, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(20, 0); ctx.moveTo(16, 0); ctx.lineTo(16, 8); ctx.moveTo(20, 0); ctx.lineTo(20, 8); ctx.stroke();
    } else if (s.kind === 'pearl') {
      blob(ctx, 0, 0, 14, 14, '#e8f4ff');
      blob(ctx, -4, -4, 5, 5, '#ffffff');
    } else {
      blob(ctx, 0, 0, 7, 7, '#ffe95e');
      ctx.strokeStyle = '#ffe95e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    tag(ctx, s.x, s.y - s.r - 18, s.label, true);
  }
}

function drawEnding(ctx, state) {
  ctx.fillStyle = 'rgba(20,12,6,0.82)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#fff6e0';
  rr(ctx, 190, 130, 900, 400, 18);
  ctx.fill();
  ctx.strokeStyle = '#e5484d';
  ctx.lineWidth = 4;
  rr(ctx, 190, 130, 900, 400, 18);
  ctx.stroke();
  ctx.fillStyle = '#e5484d';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.ending.title, 640, 190);
  ctx.fillStyle = '#2b1d12';
  ctx.font = '17px sans-serif';
  ctx.textAlign = 'center';
  wrapText(ctx, state.ending.text, 250, 300, 780, 26);
  ctx.fillStyle = '#7a4a21';
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Rooms visited ${state.visited.length}/3  ·  Objects un-painted ${state.unpaintedCount}  ·  Clicks ${state.clicks}`, 640, 430);
  ctx.fillStyle = '#2b4a8f';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('Click anywhere to play again — try another ending (3 in all).', 640, 480);
  ctx.textAlign = 'left';
}

export function draw(ctx, state) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (state.room === 'studio') drawStudio(ctx, state);
  else if (state.room === 'garden') drawGarden(ctx, state);
  else drawAttic(ctx, state);
  // ghost outlines + name tags for every hotspot in this room
  // At night the dark dashed outline is invisible against the dark sky, so the
  // garden's ghosts are drawn pale.
  const ghostColor = (state.room === 'garden' && state.flags.night)
    ? 'rgba(255,246,224,0.85)' : undefined;
  for (const h of HOTSPOTS.filter((x) => x.room === state.room)) {
    if (state.unpainted.has(h.id)) { ghostOutline(ctx, h, ghostColor); continue; }
    const hovered = state.hover === h.id;
    const cx = h.shape === 'circle' ? h.x : h.x + h.w / 2;
    let cy = h.shape === 'circle' ? h.y - h.r - 16 : h.y - 14;
    if (cy < 64) cy = (h.shape === 'circle' ? h.y + h.r : h.y + h.h) + 26;
    if (hovered) {
      ctx.save();
      ctx.strokeStyle = '#ffe95e';
      ctx.lineWidth = 4;
      if (h.shape === 'circle') { ctx.beginPath(); ctx.arc(h.x, h.y, h.r + 5, 0, Math.PI * 2); ctx.stroke(); }
      else { rr(ctx, h.x - 5, h.y - 5, h.w + 10, h.h + 10, 12); ctx.stroke(); }
      ctx.restore();
    }
    tag(ctx, cx, cy, h.label, hovered);
  }
  drawRevealed(ctx, state);
  drawParticles(ctx, state);
  drawTitleBar(ctx, state);
  drawDialogue(ctx, state);
  drawInventory(ctx, state);
  if (state.ending) drawEnding(ctx, state);
  // focus ring for keyboard play, only after the player has used the keyboard
  if (!state.ending && state.keyboardUsed) {
    const list = HOTSPOTS.filter((h) => h.room === state.room);
    const f = list[state.focusIndex % list.length];
    if (f && document.activeElement === document.body) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#fff6e0';
      ctx.lineWidth = 2;
      if (f.shape === 'circle') { ctx.beginPath(); ctx.arc(f.x, f.y, f.r + 9, 0, Math.PI * 2); ctx.stroke(); }
      else { rr(ctx, f.x - 9, f.y - 9, f.w + 18, f.h + 18, 14); ctx.stroke(); }
      ctx.restore();
    }
  }
}

export { hotspotAt };
