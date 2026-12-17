import { arc, buildCircuit, createTrack } from './helpers.js';

// Figure Eight: two circular lobes joined by straight diagonals that cross at
// the centre, where the track passes over itself on a bridge. A chord across
// the right lobe is the shortcut.
const O = { x: 640, y: 360 };
const R = 220;
const D = R / Math.SQRT2; // diagonal offset of the tangent points
const C = R * Math.SQRT2; // distance of the lobe centres from O
const left = { x: O.x - C, y: O.y };
const right = { x: O.x + C, y: O.y };
const deg = (d) => (d * Math.PI) / 180;
const Q = { x: O.x - 190 / Math.SQRT2, y: O.y - 190 / Math.SQRT2 }; // start line, on the diagonal after the crossing

const track = createTrack([
  Q,
  ...arc(left.x, left.y, R, deg(-45), deg(-315)),
  ...arc(right.x, right.y, R, deg(-135), deg(135)),
  { x: O.x + D, y: O.y + D },
]);

export default buildCircuit({
  id: 'figure-eight',
  name: 'Figure Eight',
  track,
  startS: track.sOf(Q),
  checkpoints: [0.16, 0.34, 0.62, 0.74, 0.88],
  bridges: [{ crossing: 0, pass: 1 }],
  corridor: { from: { x: right.x, y: O.y - R }, to: { x: right.x, y: O.y + R }, width: 48, gateAt: 60 },
  zones: [
    { f: 0.24, length: 140, kinds: ['oil'] },
    { f: 0.62, length: 140, kinds: ['oil', 'tornado'] },
    { f: 0.84, length: 120, kinds: ['oil'] },
  ],
});
