import { clamp } from './math.js';

/** Difficulty table: value at the easiest race (1) and the hardest (from race 40 on). */
export const DIFFICULTY = Object.freeze({
  firstRace: 1,
  maxRace: 40, // skill stops rising here and stays at the maximum up to race 85
  lastRace: 85, // Super Speedway, uses the maximum skill
  easiest: Object.freeze({ maxSpeedFactor: 0.7, avoidChance: 0.5, gateChance: 0.3, steerNoise: 0.15 }),
  hardest: Object.freeze({ maxSpeedFactor: 1.0, avoidChance: 0.95, gateChance: 0.9, steerNoise: 0.02 }),
});

/** Skill for a race number; linear from race 1 to 40, clamped outside 1..85. */
export function skillForRace(raceNumber) {
  const { firstRace, maxRace, lastRace, easiest, hardest } = DIFFICULTY;
  const r = clamp(Number.isFinite(raceNumber) ? raceNumber : firstRace, firstRace, lastRace);
  const t = clamp((r - firstRace) / (maxRace - firstRace), 0, 1);
  const skill = {};
  for (const k of Object.keys(easiest)) skill[k] = easiest[k] + (hardest[k] - easiest[k]) * t;
  return skill;
}
