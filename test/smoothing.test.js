import test from 'node:test';
import assert from 'node:assert/strict';
import {
  steerTarget, stepSteering, stepThrottle,
  STEER_RATE, STEER_RETURN_RATE,
} from '../src/input/smoothing.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('steerTarget covers all combinations', () => {
  assert.equal(steerTarget(false, false), 0);
  assert.equal(steerTarget(true, false), -1);
  assert.equal(steerTarget(false, true), 1);
  assert.equal(steerTarget(true, true), 0);
});

test('stepSteering ramps up and reaches 1 in 0.25 s, never above', () => {
  near(stepSteering(0, 1, 0.1), STEER_RATE * 0.1);
  let v = 0;
  for (let i = 0; i < 5; i++) v = stepSteering(v, 1, 0.05);
  near(v, 1);
  for (let i = 0; i < 20; i++) {
    v = stepSteering(v, 1, 0.05);
    assert.ok(v <= 1);
  }
  assert.equal(v, 1);
  assert.equal(stepSteering(-0.99, -1, 10), -1);
});

test('stepSteering returns to 0 faster than it ramps, without overshoot', () => {
  near(stepSteering(1, 0, 0.1), 1 - STEER_RETURN_RATE * 0.1);
  assert.ok(STEER_RETURN_RATE > STEER_RATE);
  assert.equal(stepSteering(0.05, 0, 1), 0);
  assert.equal(stepSteering(-0.05, 0, 1), 0);
  let v = 1;
  for (let i = 0; i < 30; i++) {
    v = stepSteering(v, 0, 0.01);
    assert.ok(v >= 0);
  }
  assert.equal(v, 0);
});

test('stepSteering flips sign through 0 using the return rate', () => {
  near(stepSteering(0.5, -1, 0.05), 0.5 - STEER_RETURN_RATE * 0.05);
  near(stepSteering(0.1, -1, 0.1), -0.5);
  assert.ok(stepSteering(0.1, -1, 0.1) >= -1);
});

test('stepThrottle rises in ~0.33 s and falls in ~0.2 s', () => {
  let v = 0;
  for (let i = 0; i < 34; i++) v = stepThrottle(v, true, 0.01);
  assert.equal(v, 1);
  for (let i = 0; i < 20; i++) v = stepThrottle(v, false, 0.01);
  near(v, 0);
  assert.ok(stepThrottle(0, true, 0.3) < 1);
});

test('stepThrottle clamps and handles dt = 0', () => {
  assert.equal(stepThrottle(1, true, 1), 1);
  assert.equal(stepThrottle(0, false, 1), 0);
  assert.equal(stepThrottle(0.4, true, 0), 0.4);
  assert.equal(stepThrottle(0.4, false, 0), 0.4);
  assert.equal(stepThrottle(1.5, true, 0.1), 1);
});
