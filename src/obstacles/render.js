// Hazards are drawn by the shared entity renderer so there is a single implementation.
import { drawHazard } from '../render/entities.js';

export function drawObstacles(ctx, obstacles, time) {
  for (const o of obstacles) drawHazard(ctx, o, time);
}
