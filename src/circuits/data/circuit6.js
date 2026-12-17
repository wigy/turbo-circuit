import { buildCircuit, createTrack, roundedPolygon } from './helpers.js';

// Sand Trap: a wide track with big sand patches on the outside of every
// corner. A gate across the middle of the loop cuts it in half.
const WIDTH = 84;
const corners = [
  [130, 130, 120], [1000, 130, 120], [1150, 290, 120],
  [1150, 590, 120], [300, 590, 120], [130, 430, 120],
];
const track = createTrack(
  roundedPolygon(corners.map(([x, y]) => ({ x, y })), corners.map((c) => c[2])),
);
const startS = track.sOf({ x: 560, y: 130 });
/** Fraction of the loop after the start line at which the centreline passes p. */
const fractionAt = (p) => (((track.sOf(p) - startS) / track.length) + 1) % 1;
const cornerSand = (x, y) => ({ f: fractionAt({ x, y }), length: 230, lat0: -41, lat1: -22 });

export default buildCircuit({
  id: 'sand-trap',
  name: 'Sand Trap',
  track,
  width: WIDTH,
  startS,
  checkpoints: [0.08, 0.25, 0.42, 0.6, 0.8],
  corridor: { from: { x: 700, y: 130 }, to: { x: 700, y: 590 }, width: 48, gateAt: 60 },
  sand: [
    cornerSand(1010, 160),
    cornerSand(1120, 590),
    cornerSand(310, 590),
    cornerSand(130, 400),
    cornerSand(130, 130),
  ],
  zones: [
    { f: 0.14, length: 140, kinds: ['oil'] },
    { f: 0.33, length: 140, kinds: ['oil', 'tornado'] },
    { f: 0.52, length: 140, kinds: ['oil'] },
    { f: 0.88, length: 140, kinds: ['oil', 'tornado'] },
  ],
});
