import { FixedStepLoop } from './core/loop.js';
import './render/main.js';

const loop = new FixedStepLoop({
  update(dt) {},
  render(alpha) {},
});
loop.start();
