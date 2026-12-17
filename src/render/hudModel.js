import { theme } from './theme.js';
import { ordinal } from './ordinal.js';

const clampLap = (n) => Math.min(3, Math.max(1, Math.floor(Number(n) || 1)));

function carColor(car) {
  if (car.color) return car.color;
  if (car.isHuman) return theme.playerColors[car.playerIndex] || theme.playerColors[0];
  return theme.computerColors[0];
}

/** Pure: frame -> {title, panels[], standings[]}. Never mutates the frame. */
export function buildHudModel(frame) {
  const cars = frame.cars || [];
  const total = (frame.race && frame.race.totalLaps) || 3;
  const info = (car) => {
    const finished = car.state === 'finished';
    const lap = clampLap(car.lap ?? frame.lap);
    const position = car.position ?? frame.position;
    const wrenches = car.wrenches ?? (typeof frame.wrenches === 'number' ? frame.wrenches : 0);
    const posText = position ? ordinal(position) : '-';
    const lapText = finished ? 'FINISHED' : `LAP ${Math.min(lap, total)}/${total}`;
    return { car, finished, position, wrenches, posText, lapText };
  };
  const humans = cars.filter((c) => c.isHuman)
    .sort((a, b) => (a.playerIndex || 0) - (b.playerIndex || 0));
  const panels = humans.map((car, i) => {
    const v = info(car);
    const label = `P${(car.playerIndex || 0) + 1}`;
    return {
      id: car.id,
      text: `${label} ${v.lapText}  POS ${v.posText}  \u{1F527} ${v.wrenches}`,
      color: carColor(car),
      highlight: v.wrenches >= 3,
      x: 12 + i * 300,
      y: 8,
    };
  });
  const standings = cars.map(info)
    .sort((a, b) => (a.position || 99) - (b.position || 99))
    .map((v, i) => ({
      id: v.car.id,
      text: `${v.posText} ${v.car.isHuman ? 'P' + ((v.car.playerIndex || 0) + 1) : 'CPU'}`,
      color: carColor(v.car),
      x: -12,
      y: 40 + i * 18,
    }));
  const number = frame.race ? frame.race.number : undefined;
  return { title: { text: `RACE ${number ?? ''}`.trim(), x: 0, y: 8 }, panels, standings };
}
