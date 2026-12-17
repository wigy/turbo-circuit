const P = (x, y) => ({ x, y });

/** Small hand-made circuit for geometry tests. Field 1280x720. */
export function makeFixture() {
  return {
    id: 'fixture',
    name: 'Fixture',
    width: 1280,
    height: 720,
    surfaces: [
      { type: 'asphalt', polygon: [P(100, 100), P(500, 100), P(500, 300), P(100, 300)] },
      { type: 'sand', polygon: [P(200, 150), P(300, 150), P(300, 250), P(200, 250)] },
    ],
    walls: [
      { points: [P(50, 50), P(550, 50)], closed: false },
      { points: [P(600, 100), P(700, 100), P(700, 200), P(600, 200)], closed: true },
    ],
    bridges: [{ points: [P(100, 400), P(300, 400)], width: 40 }],
    startLine: { a: P(150, 100), b: P(150, 300), direction: 0 },
    grid: [0, 1, 2, 3].map((i) => ({ x: 130 - i * 20, y: 200, heading: 0 })),
    checkpoints: [
      { a: P(250, 100), b: P(250, 300) },
      { a: P(350, 100), b: P(350, 300) },
      { a: P(450, 100), b: P(450, 300) },
    ],
    gate: { a: P(800, 100), b: P(800, 200), shortcut: { a: P(850, 100), b: P(850, 200) } },
    racingLine: Array.from({ length: 8 }, (_, i) => ({ x: 100 + i * 50, y: 200, speed: 0.5 })),
    obstacleZones: [{ polygon: [P(100, 500), P(200, 500), P(200, 600), P(100, 600)], kinds: ['oil'] }],
    wrenchSpawns: Array.from({ length: 6 }, (_, i) => P(100 + i * 10, 650)),
  };
}
