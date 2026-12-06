// THE UNPAINTING — room and hotspot data: every room, hotspot, line and rule.
// The twist: clicking a painted object UN-PAINTS it. It dissolves into paint strokes
// that fly into the inventory strip, and the room forgets it was ever there.
// Puzzles are solved by un-painting things in the right order, never by combining
// everything with everything.
import { PALETTE } from './config.js';

export const ROOMS = {
  studio: {
    name: 'THE STUDIO',
    tag: 'Room 1 of 3 — where the paint is still wet',
    wall: PALETTE.studioWall,
    wallLow: PALETTE.studioWallLow,
    floor: PALETTE.studioFloor,
    intro: 'PIP: "Careful. In this room, everything you touch gets UN-PAINTED — and the room forgets it was ever there."',
  },
  garden: {
    name: 'THE GARDEN',
    tag: 'Room 2 of 3 — behind the locked door',
    wall: PALETTE.gardenSky,
    wallLow: '#a5dcf7',
    floor: PALETTE.gardenGrass,
    intro: 'PIP: "The garden remembers being painted yesterday. Un-paint the SUN and watch what the dark brings out."',
  },
  attic: {
    name: 'THE ATTIC',
    tag: 'Room 3 of 3 — where the painter kept himself',
    wall: PALETTE.atticWall,
    wallLow: '#a06a4e',
    floor: PALETTE.atticFloor,
    intro: 'PIP: "This is the last room. Up here you can un-paint the portrait, un-paint ME — or re-paint it all. Choose."',
  },
};

// One hotspot: id, room, label shown on its tag, shape hit area, whether it can be
// un-painted, its paint colour, and the lines Pip says. `action` is handled in actions.js.
export const HOTSPOTS = [
  // ---- Room 1: the Studio (6 hotspots) ----
  { id: 'window', room: 'studio', label: 'WINDOW', x: 70, y: 92, w: 200, h: 168, shape: 'rect', paintable: false,
    lines: ['PIP: "Outside is just primer. Nobody ever painted the outside."', 'PIP: "The window is painted shut. Everything in this house is."'] },
  { id: 'clock', room: 'studio', label: 'CLOCK', x: 590, y: 112, r: 50, shape: 'circle', paintable: true, color: '#f5b301',
    lines: ['PIP: "The clock says half past never. Un-paint it and time stops noticing."'] },
  { id: 'easel', room: 'studio', label: 'EASEL — PAINTING OF A SUN', x: 898, y: 150, w: 238, h: 258, shape: 'rect', paintable: false,
    lines: ['PIP: "That sun I painted yesterday? It is the garden\'s sun now. Paint travels here."', 'PIP: "The easel holds the only sun this house owns. The garden borrowed it."'] },
  { id: 'cat', room: 'studio', label: 'MISO THE CAT', x: 470, y: 418, w: 150, h: 92, shape: 'ellipse', paintable: true, color: '#e8823a',
    lines: ['PIP: "Miso sits on something. She always sits on the important thing."'] },
  { id: 'pot', room: 'studio', label: 'RED PAINT POT', x: 150, y: 462, w: 96, h: 78, shape: 'rect', paintable: true, color: '#e5484d',
    lines: ['PIP: "Red paint. The room\'s favourite colour — it used to be a door."'] },
  { id: 'door', room: 'studio', label: 'LOCKED DOOR', x: 1172, y: 132, w: 96, h: 306, shape: 'rect', paintable: false,
    lines: ['PIP: "Locked. Something small and brass would open it."', 'PIP: "Miso is sitting on the answer. She knows it. I know it. The rug knows it."'] },
  // ---- Room 2: the Garden (6 hotspots) ----
  { id: 'sun', room: 'garden', label: 'THE SUN', x: 1042, y: 118, r: 60, shape: 'circle', paintable: true, color: '#f5b301',
    lines: ['PIP: "Un-paint the sun and the garden goes dark. That is when the fireflies come out to be counted."'] },
  { id: 'tree', room: 'garden', label: 'APPLE TREE', x: 120, y: 150, w: 210, h: 260, shape: 'rect', paintable: true, color: '#3f9e4d',
    lines: ['PIP: "The tree is painted with real apples. Un-paint it and the apples become paint again."'] },
  { id: 'fountain', room: 'garden', label: 'FOUNTAIN', x: 500, y: 300, w: 220, h: 150, shape: 'ellipse', paintable: true, color: '#4db2e8',
    lines: ['PIP: "The fountain is painted water. Un-paint it and see what the painter hid at the bottom."'] },
  { id: 'bird', room: 'garden', label: 'BLUE BIRD', x: 660, y: 236, w: 90, h: 64, shape: 'ellipse', paintable: false,
    lines: ['PIP: "The bird is the only thing here that refuses to be un-painted. It remembers flying."', 'PIP: "The bird says the gate only opens for moonlight."'] },
  { id: 'bench', room: 'garden', label: 'BENCH', x: 880, y: 440, w: 190, h: 70, shape: 'rect', paintable: false,
    lines: ['PIP: "The bench is where the painter sat to watch his sun dry. It is tired of being sat on."'] },
  { id: 'gate', room: 'garden', label: 'IRON GATE', x: 1168, y: 150, w: 100, h: 300, shape: 'rect', paintable: false,
    lines: ['PIP: "The gate wants moonlight. A moon pearl, to be exact. The fountain knows where one is."'] },
  // ---- Room 3: the Attic (6 hotspots) ----
  { id: 'portrait', room: 'attic', label: 'PORTRAIT OF THE PAINTER', x: 540, y: 110, w: 200, h: 230, shape: 'rect', paintable: true, color: '#8a5a3b',
    lines: ['PIP: "That is me, painted. Un-paint him and the room forgets I was ever painted at all."'] },
  { id: 'mirror', room: 'attic', label: 'MIRROR', x: 140, y: 140, w: 150, h: 210, shape: 'rect', paintable: true, color: '#bcd6e8',
    lines: ['PIP: "The mirror shows a painter holding a brush. Un-paint it and the reflection has nowhere to stand."'] },
  { id: 'chest', room: 'attic', label: 'OLD CHEST', x: 950, y: 450, w: 180, h: 80, shape: 'rect', paintable: false,
    lines: ['PIP: "Inside: one photograph of a painter, a cat, and a sun — all still painted. Keep it."'] },
  { id: 'atticwindow', room: 'attic', label: 'ROUND WINDOW', x: 1060, y: 96, r: 58, shape: 'circle', paintable: false,
    lines: ['PIP: "The round window looks out on the garden. From up here the sun looks very small and very stealable."'] },
  { id: 'pip', room: 'attic', label: 'PIP — THE PAINTER', x: 660, y: 300, w: 110, h: 190, shape: 'rect', paintable: true, color: '#e5484d',
    lines: ['PIP: "Go on. Un-paint me. I have always wanted to know what is underneath a painter."'] },
  { id: 'brush', room: 'attic', label: 'THE LAST BRUSH', x: 330, y: 452, w: 110, h: 80, shape: 'rect', paintable: false,
    lines: ['PIP: "The Last Brush re-paints everything you un-painted — but only if you brought enough paint home."'] },
];

// Items the player starts with, so the inventory strip is never empty.
export const START_INVENTORY = [
  { id: 'brush-item', name: 'Brush', color: '#7a4a21', kind: 'tool' },
  { id: 'sketchbook', name: 'Sketchbook', color: '#fff6e0', kind: 'tool' },
];

// The three endings. Each is reached by a different final choice in the attic.
export const ENDINGS = {
  portrait: {
    title: 'ENDING 1 OF 3 — THE ROOM FORGETS YOU',
    text: 'You un-painted the portrait. The attic blinks, and forgets the painter ever lived here. Somewhere below, a cat that was never painted stretches in the sun that was never painted either.',
  },
  pip: {
    title: 'ENDING 2 OF 3 — YOU UN-PAINTED YOURSELF',
    text: 'You un-painted Pip. The brush falls. The painter becomes a puddle of red paint, a sketchbook, and a smell of turpentine. The room keeps the puddle. It was always his favourite colour.',
  },
  repaint: {
    title: 'ENDING 3 OF 3 — EVERYTHING RE-PAINTED',
    text: 'The Last Brush drinks every paint blob you carried home and paints the whole house back — cat, clock, sun, fountain, tree, mirror — brighter than before. Pip laughs. "See? Un-painting was just painting backwards."',
  },
};

// Measured counts for the title and the dossier: counted from this file, never typed.
export const COUNTS = {
  rooms: Object.keys(ROOMS).length,
  hotspots: HOTSPOTS.length,
  paintable: HOTSPOTS.filter((h) => h.paintable).length,
  puzzles: 3,
  endings: Object.keys(ENDINGS).length,
  dialogueLines: HOTSPOTS.reduce((n, h) => n + h.lines.length, 0) + Object.keys(ROOMS).length,
};
