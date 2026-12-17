import {
  CAR_RADIUS, CAR_RESTITUTION, DESTROY_SPEED, WALL_RESTITUTION, WALL_TANGENT_KEEP,
} from './constants.js';
import { stepCar } from './dynamics.js';
import { applyObstacles } from './hazards.js';

export function destroyCar(car, cause) {
  car.state = 'destroyed';
  car.vx = 0;
  car.vy = 0;
  car.speed = 0;
  return { type: 'destroyed', carId: car.id, cause, x: car.x, y: car.y, heading: car.heading };
}

// Returns a destroyed event, or null.
export function resolveWorld(car, world) {
  const hit = world.classify(car.x, car.y, CAR_RADIUS);
  if (hit.type === 'void') return destroyCar(car, 'fall');
  if (hit.type !== 'wall') return null;

  const { nx, ny, depth } = hit;
  car.x += nx * depth;
  car.y += ny * depth;

  const vn = -(car.vx * nx + car.vy * ny);
  if (vn <= 0) return null; // already moving away
  if (vn >= DESTROY_SPEED) return destroyCar(car, 'wall');

  const tx = car.vx + vn * nx; // tangential component
  const ty = car.vy + vn * ny;
  car.vx = tx * WALL_TANGENT_KEEP + nx * vn * WALL_RESTITUTION;
  car.vy = ty * WALL_TANGENT_KEEP + ny * vn * WALL_RESTITUTION;
  car.speed = Math.hypot(car.vx, car.vy);
  return null;
}

export function resolveCars(cars) {
  const running = cars.filter((c) => c.state === 'running');
  const minDist = CAR_RADIUS * 2;
  for (let i = 0; i < running.length; i++) {
    for (let j = i + 1; j < running.length; j++) {
      const a = running[i];
      const b = running[j];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let dist = Math.hypot(dx, dy);
      if (dist >= minDist) continue;
      if (dist === 0) { dx = 1; dy = 0; dist = 1e-6; }
      const nx = dx / dist;
      const ny = dy / dist; // from a to b
      const push = (minDist - dist) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;

      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; // closing speed
      if (rel <= 0) continue;
      const j2 = ((1 + CAR_RESTITUTION) * rel) / 2; // equal masses
      a.vx -= j2 * nx; a.vy -= j2 * ny;
      b.vx += j2 * nx; b.vy += j2 * ny;
      a.speed = Math.hypot(a.vx, a.vy);
      b.speed = Math.hypot(b.vx, b.vy);
    }
  }
}

// inputs: map of car id -> { steer, throttle }.
export function stepCars({ cars, inputs = {}, world, dt, obstacles = [] }) {
  const events = [];
  for (const car of cars) {
    if (car.state !== 'running') continue;
    stepCar(car, inputs[car.id] || {}, dt);
    const ev = resolveWorld(car, world);
    if (ev) events.push(ev);
    else {
      const lost = applyObstacles(car, obstacles);
      if (lost) events.push(lost);
    }
  }
  resolveCars(cars);
  return events;
}

export function respawnCar(car, { x, y, heading }) {
  car.x = x;
  car.y = y;
  car.heading = heading;
  car.vx = 0;
  car.vy = 0;
  car.speed = 0;
  car.controlLossTimer = 0;
  car.controlLossKind = null;
  car.state = 'running';
  return car;
}
