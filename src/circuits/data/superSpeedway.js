import { buildCircuit, createTrack, roundedPolygon } from './helpers.js';

// Super Speedway (bonus): a huge, flat-out oval that uses most of the field,
// on the widest road. A long chord across the infield is the shortcut, and
// there are more obstacle zones than on any other circuit.
const corners = [[100, 100], [1180, 100], [1180, 620], [100, 620]];
const track = createTrack(roundedPolygon(corners.map(([x, y]) => ({ x, y })), 200));

export default buildCircuit({
  id: 'super-speedway',
  name: 'Super Speedway',
  track,
  width: 96,
  startS: track.sOf({ x: 480, y: 100 }),
  checkpoints: [0.06, 0.2, 0.36, 0.52, 0.68, 0.85],
  corridor: { from: { x: 760, y: 100 }, to: { x: 760, y: 620 }, width: 64, gateAt: 100 },
  zones: [
    { f: 0.1, length: 160, kinds: ['oil'] },
    { f: 0.2, length: 160, kinds: ['oil', 'tornado'] },
    { f: 0.3, length: 160, kinds: ['oil'] },
    { f: 0.42, length: 160, kinds: ['oil', 'tornado'] },
    { f: 0.55, length: 160, kinds: ['oil'] },
    { f: 0.65, length: 160, kinds: ['oil', 'tornado'] },
    { f: 0.76, length: 160, kinds: ['oil'] },
    { f: 0.9, length: 160, kinds: ['oil', 'tornado'] },
  ],
  wrenchCount: 10,
});
