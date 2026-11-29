// Shared constants for Truss & Thrust, a physics build sandbox.
// Logical field is 1280x720; the canvas scales to the window.
export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const GRID = 20;
export const SNAP = 16;

export const COLORS = {
  skyTop: '#7ec8f7',
  skyBottom: '#dff3ff',
  hillFar: '#a8d8a0',
  hillNear: '#7fb069',
  ground: '#8a6b4a',
  groundTop: '#69a84f',
  cliff: '#9c7b54',
  water: '#3d7ea6',
  wood: '#b07a3f',
  woodDark: '#8a5a28',
  woodLight: '#d29a5b',
  steel: '#7d8aa0',
  steelDark: '#5a6a80',
  steelLight: '#aab6c8',
  rope: '#c9a86a',
  wheel: '#2e3138',
  wheelHub: '#e8e8e8',
  ball: '#e4572e',
  anchor: '#f4d35e',
  thruster: '#5b5f66',
  flame: '#ff9f1c',
  ui: '#222831',
  uiPanel: 'rgba(24, 28, 36, 0.92)',
  uiText: '#f5f1e6',
  uiAccent: '#ffd166',
  uiGreen: '#58b368',
  uiRed: '#ef476f',
  flag: '#ff7b2f',
  goal: 'rgba(88, 179, 104, 0.38)',
};

export const COST = {
  woodBeam: 1, // per 40 px of length
  steelBeam: 2, // per 40 px of length
  rope: 1, // per 40 px of length
  spring: 1, // per 40 px of length
  wheel: 6,
  thruster: 8,
  ball: 4,
  anchor: 3,
};

export const TOOL = {
  WOOD: 'wood',
  STEEL: 'steel',
  ROPE: 'rope',
  SPRING: 'spring',
  WHEEL: 'wheel',
  THRUSTER: 'thruster',
  BALL: 'ball',
  ANCHOR: 'anchor',
  ERASE: 'erase',
};

export const TOOLS = [
  { id: TOOL.WOOD, name: 'Wood beam', key: '1', cost: '1 / 40px', desc: 'Drag to draw a beam. Light, cheap, joints snap.' },
  { id: TOOL.STEEL, name: 'Steel beam', key: '2', cost: '2 / 40px', desc: 'Heavy and strong. Joints hold longer.' },
  { id: TOOL.ROPE, name: 'Rope', key: '3', cost: '1 / 40px', desc: 'Drag between two points. Sags and swings.' },
  { id: TOOL.SPRING, name: 'Spring', key: '4', cost: '1 / 40px', desc: 'A bouncy connector. Both ends must join two parts.' },
  { id: TOOL.WHEEL, name: 'Wheel', key: '5', cost: '6', desc: 'Click near a beam end to pin it on. Motors spin in test.' },
  { id: TOOL.THRUSTER, name: 'Thruster', key: '6', cost: '8', desc: 'Click a beam to bolt one on. Pushes while testing.' },
  { id: TOOL.BALL, name: 'Ball', key: '7', cost: '4', desc: 'A heavy steel ball. Click to drop one in.' },
  { id: TOOL.ANCHOR, name: 'Anchor', key: '8', cost: '3', desc: 'A fixed pin on solid ground. Beams and ropes can hang from it.' },
  { id: TOOL.ERASE, name: 'Eraser', key: '9', cost: 'free', desc: 'Click a part to remove it. Right-click drag pans nothing — it erases too.' },
];

export const BEAM_MIN = 30;
export const BEAM_MAX = 420;
export const BEAM_THICK = 10;
export const ROPE_SEGMENTS = 6;
export const ROPE_SEG_R = 4;
export const WHEEL_R = 18;
export const BALL_R = 16;
export const ANCHOR_R = 7;
export const TEST_TIME_LIMIT = 20;

// Joint break separation thresholds, in pixels: how far a joint's two
// points may pull apart before the joint starts to fail.
export const BREAK_SEP = { wood: 14, steel: 30, rope: 24 };
// Stress shown (red tint) starts at this stretch fraction.
export const STRESS_SHOW = 0.08;
