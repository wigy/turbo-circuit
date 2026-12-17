import { buildCircuit, createTrack, roundedPolygon } from './helpers.js';

// Overpass: a zig-zag of three diagonals closed by a long return straight
// that crosses all of them. The straight rides on three bridges. A short cut
// links the two straights at the right-hand end.
const corners = [
  [110, 120, 40], [430, 600, 60], [680, 120, 60], [940, 600, 60],
  [1180, 600, 70], [1180, 400, 70], [110, 400, 70],
];
const track = createTrack(
  roundedPolygon(corners.map(([x, y]) => ({ x, y })), corners.map((c) => c[2])),
);

export default buildCircuit({
  id: 'overpass',
  name: 'Overpass',
  track,
  startS: track.sOf({ x: 1050, y: 600 }),
  checkpoints: [0.08, 0.15, 0.45, 0.65, 0.8],
  bridges: [{ crossing: 0, pass: 2 }, { crossing: 1, pass: 2 }, { crossing: 2, pass: 2 }],
  corridor: { from: { x: 1085, y: 600 }, to: { x: 1085, y: 400 }, width: 48, gateAt: 70 },
  zones: [
    { f: 0.05, length: 120, kinds: ['oil'] },
    { f: 0.46, length: 120, kinds: ['oil', 'tornado'] },
    { f: 0.65, length: 120, kinds: ['oil'] },
    { f: 0.8, length: 120, kinds: ['oil', 'tornado'] },
  ],
});
