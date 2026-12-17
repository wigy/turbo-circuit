import { buildCircuit, createTrack, roundedPolygon } from './helpers.js';

// Bridge Run: a long S-like zig-zag that crosses itself twice, with a bridge
// at each crossing. A vertical cut between the two middle apexes shortens it.
const corners = [
  [110, 140, 50], [640, 580, 100], [1170, 140, 50],
  [1170, 580, 50], [640, 140, 100], [110, 580, 50],
];
const track = createTrack(
  roundedPolygon(corners.map(([x, y]) => ({ x, y })), corners.map((c) => c[2])),
);

export default buildCircuit({
  id: 'bridge-run',
  name: 'Bridge Run',
  track,
  startS: track.sOf({ x: 1170, y: 440 }),
  checkpoints: [0.05, 0.17, 0.42, 0.53, 0.69, 0.9],
  bridges: [{ crossing: 0, pass: 1 }, { crossing: 1, pass: 2 }],
  corridor: { from: { x: 640, y: 170 }, to: { x: 640, y: 550 }, width: 48, gateAt: 62 },
  zones: [
    { f: 0.04, length: 140, kinds: ['oil'] },
    { f: 0.27, length: 140, kinds: ['oil', 'tornado'] },
    { f: 0.47, length: 140, kinds: ['oil'] },
    { f: 0.76, length: 140, kinds: ['oil', 'tornado'] },
  ],
});
