import { buildCircuit, createTrack, roundedPolygon } from './helpers.js';

// Spiral Finale: an outer lap that steps into a smaller inner lap and then
// cuts back out to the start, crossing the step on a bridge. The gate guards
// a straight cut from the outer loop to the inner one.
const corners = [
  [110, 110, 40], [1170, 110, 60], [1170, 610, 60], [220, 610, 60],
  [220, 200, 60], [1050, 200, 60], [1050, 480, 60], [330, 480, 40],
];
const track = createTrack(
  roundedPolygon(corners.map(([x, y]) => ({ x, y })), corners.map((c) => c[2])),
);

export default buildCircuit({
  id: 'spiral-finale',
  name: 'Spiral Finale',
  track,
  startS: track.sOf({ x: 600, y: 110 }),
  checkpoints: [0.1, 0.27, 0.4, 0.55, 0.7, 0.88],
  bridges: [{ crossing: 0, pass: 2 }],
  corridor: { from: { x: 700, y: 610 }, to: { x: 700, y: 480 }, width: 48, gateAt: 65 },
  zones: [
    { f: 0.06, length: 140, kinds: ['oil'] },
    { f: 0.32, length: 140, kinds: ['oil', 'tornado'] },
    { f: 0.5, length: 140, kinds: ['oil'] },
    { f: 0.78, length: 140, kinds: ['oil', 'tornado'] },
  ],
});
