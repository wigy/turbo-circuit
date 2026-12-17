import { buildCircuit, createTrack, roundedPolygon } from './helpers.js';

// Oval Warm-up: a plain stadium oval. One chord across the infield cuts off
// the right-hand end. No bridges.
const track = createTrack(
  roundedPolygon([{ x: 110, y: 130 }, { x: 1170, y: 130 }, { x: 1170, y: 590 }, { x: 110, y: 590 }], 229),
);

export default buildCircuit({
  id: 'oval-warm-up',
  name: 'Oval Warm-up',
  track,
  startS: track.sOf({ x: 560, y: 130 }),
  checkpoints: [0.05, 0.25, 0.42, 0.62, 0.8],
  corridor: { from: { x: 800, y: 130 }, to: { x: 800, y: 590 }, width: 48, gateAt: 55 },
  zones: [
    { f: 0.18, length: 140, kinds: ['oil'] },
    { f: 0.55, length: 140, kinds: ['oil', 'tornado'] },
    { f: 0.72, length: 140, kinds: ['oil'] },
  ],
});
