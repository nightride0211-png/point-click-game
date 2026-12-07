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

/** Soft radial glow: deterministic (no shadowBlur, which rasterises per run). */
function glow(ctx, x, y, r, inner, outer) {
  const g = ctx.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

/** Layered-ellipse soft shadow: three passes, wide and faint to tight and dark. */
function softShadow(ctx, x, y, rx, ry, alpha = 0.22) {
  ctx.save();
  const passes = [[1.5, 0.35], [1.25, 0.55], [1.0, 1.0]];
  for (const [f, a] of passes) {
    ctx.globalAlpha = alpha * a;
    ctx.fillStyle = '#2b1d12';
    ctx.beginPath(); ctx.ellipse(x, y, rx * f, ry * f, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** Seeded film grain over the scene area: tiny light/dark specks, deterministic. */
function grain(ctx, seed, n = 420, alpha = 0.045) {
  const r = rng(seed);
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < n; i += 1) {
    const x = r() * 1280, y = 54 + r() * 514;
    ctx.fillStyle = r() > 0.5 ? '#ffffff' : '#2b1d12';
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  ctx.restore();
}

/** Darkened corners so the centre of the scene glows: the reference's cinematic frame. */
function vignette(ctx, warm = false) {
  const g = ctx.createRadialGradient(640, 300, 170, 640, 300, 790);
  g.addColorStop(0, 'rgba(43,29,18,0)');
  g.addColorStop(1, warm ? 'rgba(58,24,40,0.42)' : 'rgba(20,14,30,0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 54, 1280, 514);
}

/** A wavy horizontal seam, like a hand-painted board line: seeded, deterministic. */
function wavySeam(ctx, y, seed, color, width = 2) {
  const r = rng(seed);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(0, y);
  for (let x = 0; x <= 1280; x += 160) {
    ctx.quadraticCurveTo(x + 80, y + (r() - 0.5) * 7, x + 160, y + (r() - 0.5) * 3);
  }
  ctx.stroke();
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

// ---- Pip, the painter: a living presence, not a stick figure. Shaded smock,
// warm rim light from the window side, beret with a fold and a highlight,
// brush raised toward the easel with a drip of red paint. Reads by silhouette. ----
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
  // soft cast shadow on the floor
  softShadow(ctx, 6, 86, 46, 9, 0.28);
  // shoes
  ctx.fillStyle = '#3a2a1a';
  ctx.beginPath(); ctx.ellipse(-11, 80, 12, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(13, 80, 12, 6, 0, 0, Math.PI * 2); ctx.fill();
  // legs: shaded, slightly apart as if mid-step toward the easel
  const legGrad = ctx.createLinearGradient(-16, 50, 16, 50);
  legGrad.addColorStop(0, '#4a3624');
  legGrad.addColorStop(1, '#2e2013');
  ctx.fillStyle = legGrad;
  rr(ctx, -17, 48, 14, 32, 6); ctx.fill();
  rr(ctx, 4, 48, 14, 32, 6); ctx.fill();
  // smock: cream gradient, warm on the window side, shaded on the far side
  const smockGrad = ctx.createLinearGradient(-30, 0, 30, 0);
  smockGrad.addColorStop(0, '#fff3cf');
  smockGrad.addColorStop(0.55, '#fff6e0');
  smockGrad.addColorStop(1, '#e8cf9e');
  ctx.fillStyle = smockGrad;
  ctx.beginPath();
  ctx.moveTo(-30, -4);
  ctx.quadraticCurveTo(-34, 30, -28, 56);
  ctx.quadraticCurveTo(0, 62, 28, 56);
  ctx.quadraticCurveTo(34, 30, 30, -4);
  ctx.quadraticCurveTo(0, -12, -30, -4);
  ctx.closePath(); ctx.fill();
  // paint smears on the smock
  blob(ctx, -12, 22, 7, 6, '#e5484d');
  blob(ctx, 10, 30, 6, 5, '#4db2e8');
  blob(ctx, 2, 12, 5, 4, '#f5b301');
  blob(ctx, -4, 44, 6, 4, '#3f9e4d');
  // collar
  ctx.strokeStyle = '#d9c08a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-10, -6); ctx.quadraticCurveTo(0, 2, 10, -6); ctx.stroke();
  // left arm bent, holding a small wooden palette
  ctx.strokeStyle = '#f2c89b'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-26, 6); ctx.quadraticCurveTo(-44, 18, -40, 36); ctx.stroke();
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath(); ctx.ellipse(-42, 42, 13, 9, -0.3, 0, Math.PI * 2); ctx.fill();
  blob(ctx, -46, 40, 3, 3, '#e5484d');
  blob(ctx, -40, 44, 3, 3, '#4db2e8');
  blob(ctx, -36, 39, 2.5, 2.5, '#f5b301');
  // right arm raised toward the easel, brush in hand
  ctx.strokeStyle = '#f2c89b'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(24, 8); ctx.quadraticCurveTo(44, -2, 52, -14); ctx.stroke();
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(50, -16); ctx.lineTo(66, -38); ctx.stroke();
  ctx.fillStyle = '#e5484d';
  ctx.beginPath(); ctx.moveTo(66, -38); ctx.lineTo(80, -56); ctx.lineTo(58, -54); ctx.closePath(); ctx.fill();
  // a drip of red paint falling from the brush tip
  blob(ctx, 74, -44, 3, 5, '#e5484d');
  blob(ctx, 76, -34, 2, 3, '#e5484d');
  // head: warm skin gradient, lit from the window (left) side
  const skinGrad = ctx.createLinearGradient(-24, -28, 24, -28);
  skinGrad.addColorStop(0, '#ffd9a8');
  skinGrad.addColorStop(0.6, '#f2c89b');
  skinGrad.addColorStop(1, '#dda878');
  ctx.fillStyle = skinGrad;
  ctx.beginPath(); ctx.arc(0, -28, 24, 0, Math.PI * 2); ctx.fill();
  // ear on the lit side
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath(); ctx.arc(-23, -26, 5, 0, Math.PI * 2); ctx.fill();
  // beret: deep blue with a fold, a highlight, and the little stem
  ctx.fillStyle = '#2b4a8f';
  ctx.beginPath(); ctx.ellipse(-2, -46, 28, 11, -0.12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3f63b8';
  ctx.beginPath(); ctx.ellipse(-10, -50, 14, 5, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7d9bd8';
  ctx.beginPath(); ctx.ellipse(-14, -51, 6, 2.5, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b4a8f';
  ctx.fillRect(-26, -48, 6, 6);
  ctx.fillRect(0, -58, 3, 6);
  // face: eyes with highlights, a smile, a blush on the lit cheek
  ctx.fillStyle = '#2b1d12';
  ctx.beginPath(); ctx.arc(-8, -30, 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(8, -30, 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-9, -31, 1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(7, -31, 1, 0, Math.PI * 2); ctx.fill();
  blob(ctx, -15, -21, 4, 3, 'rgba(229,72,77,0.45)');
  ctx.strokeStyle = '#2b1d12'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, -22, 8, 0.15, Math.PI - 0.15); ctx.stroke();
  // warm rim light along the window-facing edge
  ctx.strokeStyle = 'rgba(255,214,110,0.85)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-14, -28, 22, Math.PI * 0.6, Math.PI * 1.25); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-29, 0); ctx.quadraticCurveTo(-31, 28, -26, 52); ctx.stroke();
  ctx.restore();
}


// ---- Room scenes ----
function drawStudio(ctx, state) {
  const room = ROOMS.studio;
  // ---- Wall: dusk-warm gradient, cool wash on the far side, warm glow near
  // the window — the room is lit, not filled. ----
  const wallGrad = ctx.createLinearGradient(0, 54, 0, 394);
  wallGrad.addColorStop(0, '#cf9264');
  wallGrad.addColorStop(0.45, '#f2b264');
  wallGrad.addColorStop(1, '#e89a4e');
  ctx.fillStyle = wallGrad; ctx.fillRect(0, 54, 1280, 340);
  // warm light pooling around the window, cool mauve wash on the far side
  glow(ctx, 190, 170, 430, 'rgba(255,220,140,0.28)', 'rgba(255,220,140,0)');
  const coolWash = ctx.createLinearGradient(700, 0, 1280, 0);
  coolWash.addColorStop(0, 'rgba(88,52,96,0)');
  coolWash.addColorStop(1, 'rgba(88,52,96,0.26)');
  ctx.fillStyle = coolWash; ctx.fillRect(700, 54, 580, 340);
  // dusk cooling the upper wall, away from the lamp light
  const topCool = ctx.createLinearGradient(0, 54, 0, 200);
  topCool.addColorStop(0, 'rgba(88,52,96,0.16)');
  topCool.addColorStop(1, 'rgba(88,52,96,0)');
  ctx.fillStyle = topCool; ctx.fillRect(0, 54, 1280, 146);
  // hand-painted texture: loose strokes in light and in warm shade
  strokes(ctx, 0, 60, 1280, 330, '#ffffff', 26, 11);
  strokes(ctx, 0, 60, 1280, 330, '#d98a4a', 18, 12);
  // skirting board, shaded
  const skirtGrad = ctx.createLinearGradient(0, 378, 0, 394);
  skirtGrad.addColorStop(0, '#a06a35');
  skirtGrad.addColorStop(1, '#8a5a2e');
  ctx.fillStyle = skirtGrad; ctx.fillRect(0, 378, 1280, 16);
  ctx.fillStyle = 'rgba(255,246,224,0.5)'; ctx.fillRect(0, 378, 1280, 3);
  // ---- Floor: warm boards with wavy, hand-painted seams and a pool of
  // window light. ----
  const floorGrad = ctx.createLinearGradient(0, 394, 0, 568);
  floorGrad.addColorStop(0, '#d99a58');
  floorGrad.addColorStop(1, '#a96f36');
  ctx.fillStyle = floorGrad; ctx.fillRect(0, 394, 1280, 174);
  for (let i = 0; i < 5; i += 1) {
    wavySeam(ctx, [424, 456, 488, 520, 550][i], 21 + i, 'rgba(43,29,18,0.22)');
  }
  ctx.strokeStyle = 'rgba(43,29,18,0.18)'; ctx.lineWidth = 2;
  for (const [x, y] of [[180, 394], [520, 424], [900, 456], [320, 488], [760, 520]]) {
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 4, y + 16, x - 2, y + 32); ctx.stroke();
  }
  glow(ctx, 240, 500, 210, 'rgba(255,220,140,0.20)', 'rgba(255,220,140,0)');
  // warm light shaft from the window, soft at both ends
  ctx.save();
  ctx.globalAlpha = 0.13;
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.moveTo(90, 262); ctx.lineTo(260, 262); ctx.lineTo(430, 560); ctx.lineTo(170, 560);
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 0.10;
  ctx.beginPath();
  ctx.moveTo(130, 262); ctx.lineTo(230, 262); ctx.lineTo(360, 560); ctx.lineTo(230, 560);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // soft shadows under the furniture and the painter
  softShadow(ctx, 545, 518, 78, 11, 0.20);
  softShadow(ctx, 700, 432, 66, 11, 0.20);
  softShadow(ctx, 1017, 414, 120, 11, 0.18);
  softShadow(ctx, 198, 544, 56, 10, 0.20);
  softShadow(ctx, 1220, 442, 52, 10, 0.18);
  softShadow(ctx, 895, 514, 48, 10, 0.20);
  softShadow(ctx, 315, 472, 34, 9, 0.20);
  // rug, with a gold border, diamonds and a woven fringe
  const rugGrad = ctx.createLinearGradient(380, 470, 380, 548);
  rugGrad.addColorStop(0, '#d9576f');
  rugGrad.addColorStop(1, '#b23a50');
  ctx.fillStyle = rugGrad; rr(ctx, 380, 470, 460, 78, 20); ctx.fill();
  ctx.fillStyle = '#e8a0b0'; rr(ctx, 400, 482, 420, 54, 14); ctx.fill();
  ctx.strokeStyle = '#f5b301'; ctx.lineWidth = 2.5;
  rr(ctx, 408, 490, 404, 38, 10); ctx.stroke();
  ctx.fillStyle = '#c94f6d';
  for (const dx of [470, 610, 750]) {
    ctx.beginPath(); ctx.moveTo(dx, 501); ctx.lineTo(dx + 8, 509); ctx.lineTo(dx, 517); ctx.lineTo(dx - 8, 509); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = '#e8d9b0'; ctx.lineWidth = 2;
  for (let fy = 486; fy <= 532; fy += 8) {
    ctx.beginPath(); ctx.moveTo(380, fy); ctx.lineTo(372, fy + 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(840, fy); ctx.lineTo(848, fy + 2); ctx.stroke();
  }
  // ---- Window: a dusk view — lavender sky, low sun, mauve hills, a strip of
  // water with warm reflections. Arched top, wavy curtains with folds. ----
  const win = HOTSPOTS.find((h) => h.id === 'window');
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(win.x, win.y + win.h);
  ctx.lineTo(win.x, win.y + 26);
  ctx.quadraticCurveTo(win.x, win.y, win.x + 28, win.y);
  ctx.lineTo(win.x + win.w - 28, win.y);
  ctx.quadraticCurveTo(win.x + win.w, win.y, win.x + win.w, win.y + 26);
  ctx.lineTo(win.x + win.w, win.y + win.h);
  ctx.closePath();
  ctx.clip();
  const skyGrad = ctx.createLinearGradient(0, win.y, 0, win.y + win.h);
  skyGrad.addColorStop(0, '#6d5a9e');
  skyGrad.addColorStop(0.45, '#c97e8e');
  skyGrad.addColorStop(0.75, '#ffb37a');
  skyGrad.addColorStop(1, '#ffd98a');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(win.x, win.y, win.w, win.h);
  // low sun with a halo, sinking behind the hills
  glow(ctx, win.x + 145, win.y + 100, 70, 'rgba(255,233,168,0.55)', 'rgba(255,233,168,0)');
  blob(ctx, win.x + 145, win.y + 100, 22, 22, '#ffe9a8');
  // mauve hill silhouettes
  ctx.fillStyle = '#7a5a7a';
  ctx.beginPath(); ctx.moveTo(win.x, win.y + 138);
  ctx.quadraticCurveTo(win.x + 70, win.y + 108, win.x + 140, win.y + 136);
  ctx.quadraticCurveTo(win.x + 180, win.y + 122, win.x + win.w, win.y + 140);
  ctx.lineTo(win.x + win.w, win.y + win.h); ctx.lineTo(win.x, win.y + win.h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5e4460';
  ctx.beginPath(); ctx.moveTo(win.x, win.y + 152);
  ctx.quadraticCurveTo(win.x + 90, win.y + 128, win.x + win.w, win.y + 150);
  ctx.lineTo(win.x + win.w, win.y + win.h); ctx.lineTo(win.x, win.y + win.h); ctx.closePath(); ctx.fill();
  // water at the foot of the hills, with warm reflection streaks under the sun
  const waterGrad = ctx.createLinearGradient(0, win.y + 146, 0, win.y + win.h);
  waterGrad.addColorStop(0, '#5a4a86');
  waterGrad.addColorStop(1, '#3a2e5e');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(win.x, win.y + 146, win.w, win.h - 146);
  ctx.fillStyle = 'rgba(255,233,168,0.5)';
  ctx.fillRect(win.x + 128, win.y + 152, 34, 3);
  ctx.fillRect(win.x + 134, win.y + 158, 22, 2);
  ctx.fillRect(win.x + 130, win.y + 164, 30, 2);
  // mullions
  ctx.strokeStyle = '#5e3a22'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(win.x + win.w / 2, win.y); ctx.lineTo(win.x + win.w / 2, win.y + win.h); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(win.x, win.y + 84); ctx.lineTo(win.x + win.w, win.y + 84); ctx.stroke();
  ctx.restore();
  // frame, following the arch
  ctx.strokeStyle = '#5e3a22'; ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(win.x, win.y + win.h);
  ctx.lineTo(win.x, win.y + 26);
  ctx.quadraticCurveTo(win.x, win.y, win.x + 28, win.y);
  ctx.lineTo(win.x + win.w - 28, win.y);
  ctx.quadraticCurveTo(win.x + win.w, win.y, win.x + win.w, win.y + 26);
  ctx.lineTo(win.x + win.w, win.y + win.h);
  ctx.stroke();
  // curtains: wavy panels with fold shading, tied back at mid-height
  for (const side of [0, 1]) {
    const inner = side === 0 ? 104 : 234;
    const outer = side === 0 ? 56 : 282;
    const curtGrad = ctx.createLinearGradient(outer, 0, inner, 0);
    curtGrad.addColorStop(0, side === 0 ? '#8e2a3c' : '#b23a50');
    curtGrad.addColorStop(1, side === 0 ? '#b23a50' : '#8e2a3c');
    ctx.fillStyle = curtGrad;
    ctx.beginPath();
    ctx.moveTo(outer, 84); ctx.lineTo(inner, 84);
    ctx.quadraticCurveTo(inner - 6, 176, inner - 2, 268);
    ctx.lineTo(outer + 6, 268);
    ctx.quadraticCurveTo(outer + 2, 176, outer, 84);
    ctx.closePath(); ctx.fill();
    // fold shading: two darker wavy seams down each panel
    ctx.strokeStyle = 'rgba(43,29,18,0.35)'; ctx.lineWidth = 4;
    for (const fx of [outer + 14, outer + 30]) {
      ctx.beginPath(); ctx.moveTo(fx, 88);
      ctx.quadraticCurveTo(fx + (side === 0 ? 5 : -5), 176, fx, 264); ctx.stroke();
    }
    // gold tie-back band
    ctx.fillStyle = '#f5b301';
    ctx.fillRect(Math.min(outer, inner), 176, Math.abs(inner - outer), 8);
  }
  ctx.fillStyle = '#c94f6d';
  ctx.fillRect(52, 84, 236, 10);
  // shelf of paint jars on the wall, between window and clock
  softShadow(ctx, 410, 150, 110, 6, 0.18);
  ctx.fillStyle = '#7a4a21'; ctx.fillRect(300, 122, 220, 10);
  ctx.fillRect(312, 132, 10, 14); ctx.fillRect(498, 132, 10, 14);
  const jarColors = ['#e5484d', '#4db2e8', '#f5b301', '#3f9e4d', '#8a5a9e'];
  jarColors.forEach((c, i) => {
    const jx = 316 + i * 40;
    ctx.fillStyle = c; rr(ctx, jx, 96, 28, 26, 6); ctx.fill();
    ctx.fillStyle = '#fff6e0'; ctx.fillRect(jx + 4, 92, 20, 6);
    blob(ctx, jx + 9, 104, 4, 5, 'rgba(255,255,255,0.5)');
  });
  // two small framed paintings on the wall, between clock and easel
  for (const [fx, mini] of [[672, 'sun'], [744, 'hill']]) {
    ctx.fillStyle = '#fff6e0'; ctx.fillRect(fx, 72, 56, 46);
    ctx.strokeStyle = '#f5b301'; ctx.lineWidth = 4; ctx.strokeRect(fx, 72, 56, 46);
    const miniGrad = ctx.createLinearGradient(0, 77, 0, 101);
    miniGrad.addColorStop(0, '#ffd98a');
    miniGrad.addColorStop(1, '#7ec8f7');
    ctx.fillStyle = miniGrad; ctx.fillRect(fx + 5, 77, 46, 24);
    if (mini === 'sun') blob(ctx, fx + 34, 88, 8, 8, '#ffe95e');
    ctx.fillStyle = '#5fbf6a';
    ctx.beginPath(); ctx.moveTo(fx + 5, 112); ctx.quadraticCurveTo(fx + 28, 96, fx + 51, 112);
    ctx.lineTo(fx + 51, 113); ctx.lineTo(fx + 5, 113); ctx.closePath(); ctx.fill();
  }
  // standing lamp with a wide warm glow, left of the rug
  glow(ctx, 315, 318, 170, 'rgba(255,214,110,0.40)', 'rgba(255,214,110,0)');
  glow(ctx, 315, 485, 90, 'rgba(255,214,110,0.14)', 'rgba(255,214,110,0)');
  const lampPoleGrad = ctx.createLinearGradient(311, 340, 319, 340);
  lampPoleGrad.addColorStop(0, '#8a5a35');
  lampPoleGrad.addColorStop(1, '#5e3a22');
  ctx.fillStyle = lampPoleGrad; ctx.fillRect(311, 340, 8, 128);
  ctx.fillStyle = '#2b1d12'; ctx.beginPath(); ctx.ellipse(315, 470, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
  const shadeGrad = ctx.createLinearGradient(292, 300, 292, 342);
  shadeGrad.addColorStop(0, '#e5484d');
  shadeGrad.addColorStop(1, '#a83246');
  ctx.fillStyle = shadeGrad;
  ctx.beginPath(); ctx.moveTo(292, 300); ctx.lineTo(338, 300); ctx.lineTo(330, 342); ctx.lineTo(300, 342); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f5b301'; ctx.fillRect(290, 298, 50, 5);
  blob(ctx, 315, 322, 14, 10, '#ffe9a8');
  // clock (painted): shaded face, gold inner ring, tick marks
  const clock = HOTSPOTS.find((h) => h.id === 'clock');
  if (!state.unpainted.has('clock')) {
    softShadow(ctx, clock.x + 5, clock.y + 6, clock.r, clock.r, 0.15);
    const faceGrad = ctx.createRadialGradient(clock.x - 12, clock.y - 14, 6, clock.x, clock.y, clock.r);
    faceGrad.addColorStop(0, '#fffdf4');
    faceGrad.addColorStop(1, '#f0dfba');
    blob(ctx, clock.x, clock.y, clock.r, clock.r, '#fff6e0');
    ctx.fillStyle = faceGrad;
    ctx.beginPath(); ctx.arc(clock.x, clock.y, clock.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(clock.x, clock.y, clock.r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(245,179,1,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(clock.x, clock.y, clock.r - 8, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#2b1d12'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(clock.x + Math.cos(a) * (clock.r - 12), clock.y + Math.sin(a) * (clock.r - 12));
      ctx.lineTo(clock.x + Math.cos(a) * (clock.r - 5), clock.y + Math.sin(a) * (clock.r - 5));
      ctx.stroke();
    }
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(clock.x, clock.y); ctx.lineTo(clock.x, clock.y - 30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(clock.x, clock.y); ctx.lineTo(clock.x + 22, clock.y + 8); ctx.stroke();
    blob(ctx, clock.x, clock.y, 5, 5, '#e5484d');
  }
  // easel + painting of a sun, glowing as if the paint is still wet
  const easel = HOTSPOTS.find((h) => h.id === 'easel');
  glow(ctx, easel.x + easel.w / 2, easel.y + 130, 190, 'rgba(255,220,140,0.22)', 'rgba(255,220,140,0)');
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(easel.x + 20, easel.y + easel.h); ctx.lineTo(easel.x + 60, easel.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(easel.x + easel.w - 20, easel.y + easel.h); ctx.lineTo(easel.x + easel.w - 60, easel.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,160,0.35)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(easel.x + 24, easel.y + easel.h - 6); ctx.lineTo(easel.x + 62, easel.y + 6); ctx.stroke();
  ctx.fillStyle = '#fff6e0'; ctx.fillRect(easel.x + 18, easel.y + 12, easel.w - 36, easel.h - 70);
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 5; ctx.strokeRect(easel.x + 18, easel.y + 12, easel.w - 36, easel.h - 70);
  const canvasSky = ctx.createLinearGradient(0, easel.y + 12, 0, easel.y + 158);
  canvasSky.addColorStop(0, '#ffe3a1');
  canvasSky.addColorStop(0.6, '#cfe8f7');
  canvasSky.addColorStop(1, '#a8d8f0');
  ctx.fillStyle = canvasSky;
  ctx.fillRect(easel.x + 20, easel.y + 14, easel.w - 40, easel.h - 74);
  glow(ctx, easel.x + easel.w / 2, easel.y + 78, 70, 'rgba(255,233,94,0.5)', 'rgba(255,233,94,0)');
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
  const hillGrad = ctx.createLinearGradient(0, easel.y + 120, 0, easel.y + 158);
  hillGrad.addColorStop(0, '#7cc47a');
  hillGrad.addColorStop(1, '#3f9e4d');
  ctx.fillStyle = hillGrad;
  ctx.beginPath(); ctx.moveTo(easel.x + 18, easel.y + 150); ctx.quadraticCurveTo(easel.x + easel.w / 2, easel.y + 120, easel.x + easel.w - 18, easel.y + 150);
  ctx.lineTo(easel.x + easel.w - 18, easel.y + easel.h - 58); ctx.lineTo(easel.x + 18, easel.y + easel.h - 58); ctx.closePath(); ctx.fill();
  // paint pot (painted): shaded red pot with a wet highlight
  const pot = HOTSPOTS.find((h) => h.id === 'pot');
  if (!state.unpainted.has('pot')) {
    softShadow(ctx, pot.x + pot.w / 2 + 4, pot.y + pot.h + 2, 50, 8, 0.22);
    const potGrad = ctx.createLinearGradient(pot.x, pot.y, pot.x + pot.w, pot.y);
    potGrad.addColorStop(0, '#f2606a');
    potGrad.addColorStop(0.5, '#e5484d');
    potGrad.addColorStop(1, '#a82a30');
    ctx.fillStyle = potGrad; rr(ctx, pot.x, pot.y, pot.w, pot.h, 10); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    rr(ctx, pot.x + 10, pot.y + 8, 10, pot.h - 16, 5); ctx.fill();
    ctx.fillStyle = '#f7b95c'; ctx.fillRect(pot.x + 8, pot.y - 6, pot.w - 16, 12);
    blob(ctx, pot.x + pot.w / 2, pot.y + 16, 26, 8, '#b02a2e');
    blob(ctx, pot.x + pot.w / 2 - 8, pot.y + 13, 8, 3, 'rgba(255,255,255,0.4)');
  }
  // Miso the cat, painterly: shaded body, stripes, curled tail, whiskers
  const cat = HOTSPOTS.find((h) => h.id === 'cat');
  if (!state.unpainted.has('cat')) {
    softShadow(ctx, cat.x + 75, cat.y + 88, 72, 10, 0.25);
    // curled tail, tapering upward
    ctx.strokeStyle = '#e8823a'; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cat.x + 22, cat.y + 62);
    ctx.quadraticCurveTo(cat.x - 6, cat.y + 46, cat.x + 6, cat.y + 16); ctx.stroke();
    ctx.strokeStyle = '#c96a28'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cat.x + 20, cat.y + 58);
    ctx.quadraticCurveTo(cat.x - 2, cat.y + 44, cat.x + 7, cat.y + 20); ctx.stroke();
    // body: warm gradient, belly, stripes
    const bodyGrad = ctx.createLinearGradient(cat.x + 20, cat.y + 20, cat.x + 130, cat.y + 90);
    bodyGrad.addColorStop(0, '#f2a35e');
    bodyGrad.addColorStop(1, '#d96f2a');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath(); ctx.ellipse(cat.x + 75, cat.y + 55, 62, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(247,196,137,0.85)';
    ctx.beginPath(); ctx.ellipse(cat.x + 78, cat.y + 68, 38, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(184,90,30,0.55)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const sx of [52, 76, 100]) {
      ctx.beginPath(); ctx.arc(cat.x + sx, cat.y + 30, 14, 0.4, Math.PI - 0.6); ctx.stroke();
    }
    // head with ears, eyes, nose, whiskers
    const headGrad = ctx.createRadialGradient(cat.x + 100, cat.y + 18, 4, cat.x + 108, cat.y + 26, 28);
    headGrad.addColorStop(0, '#f2a35e');
    headGrad.addColorStop(1, '#dd7a30');
    ctx.fillStyle = headGrad;
    ctx.beginPath(); ctx.arc(cat.x + 108, cat.y + 26, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8823a';
    ctx.beginPath(); ctx.moveTo(cat.x + 92, cat.y + 8); ctx.lineTo(cat.x + 98, cat.y - 14); ctx.lineTo(cat.x + 108, cat.y + 6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cat.x + 118, cat.y + 6); ctx.lineTo(cat.x + 126, cat.y - 14); ctx.lineTo(cat.x + 130, cat.y + 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f7b8c4';
    ctx.beginPath(); ctx.moveTo(cat.x + 97, cat.y + 6); ctx.lineTo(cat.x + 100, cat.y - 6); ctx.lineTo(cat.x + 104, cat.y + 5); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cat.x + 122, cat.y + 5); ctx.lineTo(cat.x + 125, cat.y - 6); ctx.lineTo(cat.x + 127, cat.y + 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2b1d12';
    ctx.beginPath(); ctx.arc(cat.x + 100, cat.y + 24, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cat.x + 116, cat.y + 24, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cat.x + 99, cat.y + 23, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cat.x + 115, cat.y + 23, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e56a7a';
    ctx.beginPath(); ctx.moveTo(cat.x + 105, cat.y + 33); ctx.lineTo(cat.x + 111, cat.y + 33); ctx.lineTo(cat.x + 108, cat.y + 38); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(43,29,18,0.55)'; ctx.lineWidth = 1.5;
    for (const [wx, wy, dx] of [[92, 34, -16], [92, 38, -15], [124, 34, 16], [124, 38, 15]]) {
      ctx.beginPath(); ctx.moveTo(cat.x + wx, cat.y + wy); ctx.lineTo(cat.x + wx + dx, cat.y + wy + 2); ctx.stroke();
    }
  }
  // door: shaded wood, inset panels, brass knob, warm light seeping underneath
  const door = HOTSPOTS.find((h) => h.id === 'door');
  const doorGrad = ctx.createLinearGradient(door.x, door.y, door.x + door.w, door.y);
  doorGrad.addColorStop(0, state.flags.doorOpen ? '#2b1d12' : '#9a6a45');
  doorGrad.addColorStop(1, state.flags.doorOpen ? '#2b1d12' : '#6e4526');
  ctx.fillStyle = doorGrad;
  ctx.fillRect(door.x, door.y, door.w, door.h);
  ctx.strokeStyle = '#5e3a22'; ctx.lineWidth = 5; ctx.strokeRect(door.x, door.y, door.w, door.h);
  if (state.flags.doorOpen) {
    ctx.fillStyle = '#7ec8f7'; ctx.fillRect(door.x + 10, door.y + 10, door.w - 20, door.h - 20);
    blob(ctx, door.x + 48, door.y + 70, 16, 16, '#ffe95e');
  } else {
    ctx.strokeStyle = 'rgba(43,29,18,0.45)'; ctx.lineWidth = 3;
    rr(ctx, door.x + 12, door.y + 16, door.w - 24, 120, 6); ctx.stroke();
    rr(ctx, door.x + 12, door.y + 160, door.w - 24, 120, 6); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,160,0.25)'; ctx.lineWidth = 2;
    rr(ctx, door.x + 15, door.y + 19, door.w - 30, 114, 5); ctx.stroke();
    const knobGrad = ctx.createRadialGradient(door.x + 18, door.y + 158, 1, door.x + 20, door.y + 160, 9);
    knobGrad.addColorStop(0, '#ffe9a8');
    knobGrad.addColorStop(1, '#c9922e');
    ctx.fillStyle = knobGrad;
    ctx.beginPath(); ctx.arc(door.x + 20, door.y + 160, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5b301'; ctx.fillRect(door.x + 14, door.y + 152, 12, 16);
    // warm light seeping under the door
    glow(ctx, door.x + door.w / 2, door.y + door.h + 2, 60, 'rgba(255,233,168,0.35)', 'rgba(255,233,168,0)');
    ctx.fillStyle = 'rgba(255,233,168,0.85)';
    ctx.fillRect(door.x + 6, door.y + door.h - 3, door.w - 12, 3);
  }
  // stool with a palette, right of the rug
  const stoolGrad = ctx.createLinearGradient(866, 440, 924, 440);
  stoolGrad.addColorStop(0, '#a06a35');
  stoolGrad.addColorStop(1, '#7a4a21');
  ctx.fillStyle = stoolGrad;
  ctx.beginPath(); ctx.ellipse(895, 462, 44, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5a3b';
  ctx.fillRect(866, 472, 10, 40); ctx.fillRect(914, 472, 10, 40);
  blob(ctx, 895, 448, 30, 15, '#fff6e0');
  blob(ctx, 880, 444, 5, 5, '#e5484d');
  blob(ctx, 895, 440, 5, 5, '#4db2e8');
  blob(ctx, 910, 446, 5, 5, '#f5b301');
  blob(ctx, 887, 442, 3, 2, 'rgba(255,255,255,0.6)');
  // paint tubes and a brush jar on the floor, left of the door
  const tubeColors = ['#e5484d', '#4db2e8', '#f5b301', '#3f9e4d'];
  [[995, 505], [1035, 520], [1075, 500], [1115, 518]].forEach(([tx, ty], i) => {
    softShadow(ctx, tx + 17, ty + 13, 18, 4, 0.18);
    ctx.fillStyle = tubeColors[i]; rr(ctx, tx, ty, 34, 12, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(tx + 4, ty + 2, 20, 3);
    ctx.fillStyle = '#c9d8e8'; ctx.fillRect(tx + 30, ty + 2, 6, 8);
  });
  ctx.fillStyle = '#bcd6e8'; rr(ctx, 978, 470, 26, 34, 6); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(982, 474, 4, 26);
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4;
  for (const [bx, tip] of [[984, 448], [991, 442], [998, 450]]) {
    ctx.beginPath(); ctx.moveTo(bx, 474); ctx.lineTo(bx + 4, tip); ctx.stroke();
  }
  // paint splats on the floorboards
  blob(ctx, 372, 556, 10, 5, '#e5484d');
  blob(ctx, 850, 553, 8, 4, '#4db2e8');
  blob(ctx, 962, 550, 9, 4, '#f5b301');
  blob(ctx, 1150, 556, 7, 4, '#3f9e4d');
  blob(ctx, 360, 552, 4, 2, '#e5484d', 0.7);
  // ---- Foreground depth: a soft dark band along the bottom edge, a big brush
  // lying cropped at bottom-left, a palette cropped at bottom-right. ----
  const fgGrad = ctx.createLinearGradient(0, 520, 0, 568);
  fgGrad.addColorStop(0, 'rgba(43,29,18,0)');
  fgGrad.addColorStop(1, 'rgba(43,29,18,0.30)');
  ctx.fillStyle = fgGrad; ctx.fillRect(0, 520, 1280, 48);
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 10; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(26, 564); ctx.lineTo(112, 532); ctx.stroke();
  ctx.fillStyle = '#c9922e'; ctx.fillRect(108, 526, 10, 12);
  ctx.fillStyle = '#e5484d';
  ctx.beginPath(); ctx.moveTo(118, 522); ctx.lineTo(134, 528); ctx.lineTo(120, 538); ctx.closePath(); ctx.fill();
  blob(ctx, 60, 556, 7, 3, '#e5484d');
  const fgPalGrad = ctx.createLinearGradient(1170, 520, 1280, 568);
  fgPalGrad.addColorStop(0, '#fff6e0');
  fgPalGrad.addColorStop(1, '#e8cf9e');
  ctx.fillStyle = fgPalGrad;
  ctx.beginPath(); ctx.ellipse(1235, 548, 64, 24, 0, 0, Math.PI * 2); ctx.fill();
  blob(ctx, 1212, 542, 7, 6, '#e5484d');
  blob(ctx, 1232, 538, 7, 6, '#4db2e8');
  blob(ctx, 1252, 544, 7, 6, '#f5b301');
  // Pip stands in the middle of his studio, brush raised toward the easel
  drawPip(ctx, 700, 330, 1.25, false);
  // cinematic finish: vignette + grain so no surface stays a flat fill
  vignette(ctx, true);
  grain(ctx, 99, 420, 0.045);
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
  vignette(ctx);
  grain(ctx, 77, 300, 0.04);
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
  vignette(ctx, true);
  grain(ctx, 88, 300, 0.04);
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
