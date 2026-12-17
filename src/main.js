import { FixedStepLoop } from './core/loop.js';

const loop = new FixedStepLoop({
  update(dt) {},
  render(alpha) {},
});
loop.start();
