import { buildCircuit, createTrack, roundedPolygon } from './helpers.js';

// Chicane Alley: a rectangular loop with a tight chicane on the top and the
// bottom straight. A chord across the left end cuts that side off.
const corners = [
  [110, 110, 70], [420, 110, 40], [500, 200, 40], [640, 200, 40], [720, 110, 40],
  [1170, 110, 70], [1170, 610, 70],
  [820, 610, 40], [740, 520, 40], [600, 520, 40], [520, 610, 40],
  [110, 610, 70],
];
const track = createTrack(
  roundedPolygon(corners.map(([x, y]) => ({ x, y })), corners.map((c) => c[2])),
);

export default buildCircuit({
  id: 'chicane-alley',
  name: 'Chicane Alley',
  track,
  startS: track.sOf({ x: 900, y: 110 }),
  checkpoints: [0.08, 0.25, 0.45, 0.62, 0.8],
  corridor: { from: { x: 280, y: 610 }, to: { x: 280, y: 110 }, width: 48, gateAt: 80 },
  zones: [
    { f: 0.12, length: 140, kinds: ['oil'] },
    { f: 0.3, length: 140, kinds: ['oil', 'tornado'] },
    { f: 0.52, length: 140, kinds: ['oil'] },
    { f: 0.7, length: 140, kinds: ['oil', 'tornado'] },
  ],
});
