export const STEER_RATE = 4;
export const STEER_RETURN_RATE = 6;
export const THROTTLE_RISE = 3;
export const THROTTLE_FALL = 5;

export function steerTarget(leftDown, rightDown) {
  return (rightDown ? 1 : 0) - (leftDown ? 1 : 0);
}

export function stepSteering(current, target, dt) {
  const returning = target === 0 || (current !== 0 && Math.sign(current) !== Math.sign(target));
  const maxStep = (returning ? STEER_RETURN_RATE : STEER_RATE) * dt;
  const diff = target - current;
  const next = Math.abs(diff) <= maxStep ? target : current + Math.sign(diff) * maxStep;
  return Math.min(1, Math.max(-1, next));
}

export function stepThrottle(current, accelerateDown, dt) {
  const target = accelerateDown ? 1 : 0;
  const maxStep = (accelerateDown ? THROTTLE_RISE : THROTTLE_FALL) * dt;
  const diff = target - current;
  const next = Math.abs(diff) <= maxStep ? target : current + Math.sign(diff) * maxStep;
  return Math.min(1, Math.max(0, next));
}
