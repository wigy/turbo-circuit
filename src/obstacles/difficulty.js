// Difficulty curve: how many obstacles appear for a given race number.
export const DIFFICULTY = {
  MAX_OIL: 8,
  MAX_TORNADO: 4,
  OIL_FIRST_RACE: 2,
  OIL_RACES_PER_STEP: 2,
  TORNADO_FIRST_RACE: 4,
  TORNADO_RACES_PER_STEP: 3,
};

export function obstacleCounts(raceNumber) {
  if (!Number.isInteger(raceNumber) || raceNumber < 1) {
    throw new RangeError(`Invalid race number: ${raceNumber}`);
  }
  const d = DIFFICULTY;
  const oil = raceNumber < d.OIL_FIRST_RACE
    ? 0
    : Math.min(d.MAX_OIL, Math.floor((raceNumber - d.OIL_FIRST_RACE) / d.OIL_RACES_PER_STEP) + 1);
  const tornado = raceNumber < d.TORNADO_FIRST_RACE
    ? 0
    : Math.min(d.MAX_TORNADO, Math.floor((raceNumber - d.TORNADO_FIRST_RACE) / d.TORNADO_RACES_PER_STEP) + 1);
  return { oil, tornado };
}
