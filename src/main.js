import { FixedStepLoop } from './core/loop.js';
import './audio/index.js';

const loop = new FixedStepLoop({
  update(dt) {},
  render(alpha) {},
});
loop.start();
