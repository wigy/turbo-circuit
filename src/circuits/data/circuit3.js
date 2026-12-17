import { buildCircuit, createTrack, roundedPolygon } from './helpers.js';

// Hairpin Hills: a long start straight, a snake of three hairpins on the right
// and a sand patch on the outside of the first one. A short cut links the two
// legs of the middle hairpin.
const corners = [
  [110, 110, 70], [1170, 110, 70],
  [1170, 600, 50], [1060, 600, 50], // hairpin 1
  [1060, 260, 50], [950, 260, 50], // hairpin 2
  [950, 600, 50], [840, 600, 50], // hairpin 3
  [840, 300, 70], [500, 300, 70],
  [500, 640, 70], [110, 640, 70],
];
const track = createTrack(
  roundedPolygon(corners.map(([x, y]) => ({ x, y })), corners.map((c) => c[2])),
);

export default buildCircuit({
  id: 'hairpin-hills',
  name: 'Hairpin Hills',
  track,
  startS: track.sOf({ x: 420, y: 110 }),
  checkpoints: [0.1, 0.25, 0.38, 0.5, 0.7, 0.85],
  corridor: { from: { x: 1060, y: 400 }, to: { x: 950, y: 400 }, width: 40, gateAt: 40 },
  sand: [{ f: 0.18, length: 150, lat0: -30, lat1: -12 }],
  zones: [
    { f: 0.06, length: 140, kinds: ['oil'] },
    { f: 0.4, length: 140, kinds: ['oil', 'tornado'] },
    { f: 0.62, length: 140, kinds: ['oil'] },
    { f: 0.8, length: 140, kinds: ['oil', 'tornado'] },
  ],
});
