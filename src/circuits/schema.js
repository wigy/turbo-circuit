/**
 * Circuit definition schema.
 *
 * Every circuit lives in a fixed logical field of 1280x720 units, origin at the
 * top left, y pointing down. Angles are radians. The renderer scales the field
 * uniformly to fit the screen.
 *
 * @typedef {{x: number, y: number}} Point
 * @typedef {{type: 'asphalt'|'grass'|'sand'|'gravel', polygon: Point[]}} Surface
 * @typedef {{points: Point[], closed: boolean}} Wall
 * @typedef {{points: Point[], width: number}} Bridge  centreline; fall-off beyond width/2
 * @typedef {{a: Point, b: Point, direction: number}} StartLine  direction = heading when crossing
 * @typedef {{x: number, y: number, heading: number}} GridSlot
 * @typedef {{a: Point, b: Point}} Segment
 * @typedef {{a: Point, b: Point, shortcut: Segment}} Gate
 * @typedef {{x: number, y: number, speed: number}} RacingLinePoint  speed 0..1
 * @typedef {{polygon: Point[], kinds: Array<'oil'|'tornado'>}} ObstacleZone
 * @typedef {Object} Circuit
 * @property {string} id
 * @property {string} name
 * @property {number} width
 * @property {number} height
 * @property {Surface[]} surfaces
 * @property {Wall[]} walls
 * @property {Bridge[]} bridges
 * @property {StartLine} startLine
 * @property {GridSlot[]} grid  exactly 4 slots
 * @property {Segment[]} checkpoints  ordered, at least 3
 * @property {Gate} gate
 * @property {RacingLinePoint[]} racingLine  closed loop, at least 8 points
 * @property {ObstacleZone[]} obstacleZones  non-empty
 * @property {Point[]} wrenchSpawns  at least 6
 */

export const FIELD_WIDTH = 1280;
export const FIELD_HEIGHT = 720;
export const GRID_SLOTS = 4;
export const MIN_CHECKPOINTS = 3;
export const MIN_RACING_LINE_POINTS = 8;
export const MIN_WRENCH_SPAWNS = 6;

const REQUIRED = [
  'id', 'name', 'width', 'height', 'surfaces', 'walls', 'bridges', 'startLine',
  'grid', 'checkpoints', 'gate', 'racingLine', 'obstacleZones', 'wrenchSpawns',
];

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isPoint = (p) => p != null && isNum(p.x) && isNum(p.y);

function checkPoint(p, label, errors) {
  if (!isPoint(p)) {
    errors.push(`${label}: not a valid point`);
    return;
  }
  if (p.x < 0 || p.x > FIELD_WIDTH || p.y < 0 || p.y > FIELD_HEIGHT) {
    errors.push(`${label}: point (${p.x}, ${p.y}) is outside the field`);
  }
}

function checkPoints(list, label, errors) {
  list.forEach((p, i) => checkPoint(p, `${label}[${i}]`, errors));
}

function sameSpot(a, b) {
  return isPoint(a) && isPoint(b) && a.x === b.x && a.y === b.y;
}

/**
 * Validate a circuit definition.
 * @param {Circuit} circuit
 * @param {{existingIds?: Iterable<string>}} [options] ids already registered, to detect duplicates
 * @returns {string[]} error messages, empty when valid
 */
export function validateCircuit(circuit, { existingIds = [] } = {}) {
  const errors = [];
  if (circuit == null || typeof circuit !== 'object') {
    return ['circuit: must be an object'];
  }
  for (const key of REQUIRED) {
    if (circuit[key] === undefined || circuit[key] === null) {
      errors.push(`missing field: ${key}`);
    }
  }
  if (typeof circuit.id === 'string' && new Set(existingIds).has(circuit.id)) {
    errors.push(`duplicate id: ${circuit.id}`);
  }
  if (circuit.width != null && circuit.width !== FIELD_WIDTH) {
    errors.push(`width must be ${FIELD_WIDTH}, got ${circuit.width}`);
  }
  if (circuit.height != null && circuit.height !== FIELD_HEIGHT) {
    errors.push(`height must be ${FIELD_HEIGHT}, got ${circuit.height}`);
  }

  const arr = (key) => (Array.isArray(circuit[key]) ? circuit[key] : null);
  for (const key of ['surfaces', 'walls', 'bridges', 'grid', 'checkpoints', 'racingLine', 'obstacleZones', 'wrenchSpawns']) {
    if (circuit[key] != null && !Array.isArray(circuit[key])) errors.push(`${key} must be an array`);
  }

  arr('surfaces')?.forEach((s, i) => {
    const poly = s?.polygon;
    if (!Array.isArray(poly) || poly.length < 3) {
      errors.push(`surfaces[${i}]: polygon needs at least 3 points`);
    } else checkPoints(poly, `surfaces[${i}].polygon`, errors);
  });

  arr('walls')?.forEach((w, i) => {
    if (!Array.isArray(w?.points) || w.points.length < 2) {
      errors.push(`walls[${i}]: needs at least 2 points`);
    } else checkPoints(w.points, `walls[${i}].points`, errors);
  });

  arr('bridges')?.forEach((b, i) => {
    if (!Array.isArray(b?.points) || b.points.length < 2) {
      errors.push(`bridges[${i}]: needs at least 2 points`);
    } else checkPoints(b.points, `bridges[${i}].points`, errors);
    if (!isNum(b?.width) || b.width <= 0) {
      errors.push(`bridges[${i}]: width must be positive`);
    }
  });

  const sl = circuit.startLine;
  if (sl != null) {
    checkPoint(sl.a, 'startLine.a', errors);
    checkPoint(sl.b, 'startLine.b', errors);
    if (!isNum(sl.direction)) errors.push('startLine: direction must be a number');
  }

  const grid = arr('grid');
  if (grid) {
    if (grid.length !== GRID_SLOTS) {
      errors.push(`grid must have exactly ${GRID_SLOTS} slots, got ${grid.length}`);
    }
    grid.forEach((g, i) => {
      checkPoint(g, `grid[${i}]`, errors);
      if (!isNum(g?.heading)) errors.push(`grid[${i}]: heading must be a number`);
    });
  }

  const cps = arr('checkpoints');
  if (cps) {
    if (cps.length < MIN_CHECKPOINTS) {
      errors.push(`checkpoints: need at least ${MIN_CHECKPOINTS}, got ${cps.length}`);
    }
    cps.forEach((c, i) => {
      checkPoint(c?.a, `checkpoints[${i}].a`, errors);
      checkPoint(c?.b, `checkpoints[${i}].b`, errors);
      if (sameSpot(c?.a, c?.b)) errors.push(`checkpoints[${i}]: zero-length segment`);
    });
  }

  const gate = circuit.gate;
  if (gate != null) {
    checkPoint(gate.a, 'gate.a', errors);
    checkPoint(gate.b, 'gate.b', errors);
    if (sameSpot(gate.a, gate.b)) errors.push('gate: zero-length segment');
    if (gate.shortcut == null) {
      errors.push('gate: missing shortcut');
    } else {
      checkPoint(gate.shortcut.a, 'gate.shortcut.a', errors);
      checkPoint(gate.shortcut.b, 'gate.shortcut.b', errors);
      if (sameSpot(gate.shortcut.a, gate.shortcut.b)) errors.push('gate.shortcut: zero-length segment');
    }
  }

  const rl = arr('racingLine');
  if (rl) {
    if (rl.length < MIN_RACING_LINE_POINTS) {
      errors.push(`racingLine: need at least ${MIN_RACING_LINE_POINTS} points, got ${rl.length}`);
    }
    rl.forEach((p, i) => {
      checkPoint(p, `racingLine[${i}]`, errors);
      if (!isNum(p?.speed) || p.speed < 0 || p.speed > 1) {
        errors.push(`racingLine[${i}]: speed must be within 0..1`);
      }
    });
  }

  const oz = arr('obstacleZones');
  if (oz) {
    if (oz.length === 0) errors.push('obstacleZones must not be empty');
    oz.forEach((z, i) => {
      if (!Array.isArray(z?.polygon) || z.polygon.length < 3) {
        errors.push(`obstacleZones[${i}]: polygon needs at least 3 points`);
      } else checkPoints(z.polygon, `obstacleZones[${i}].polygon`, errors);
    });
  }

  const ws = arr('wrenchSpawns');
  if (ws) {
    if (ws.length < MIN_WRENCH_SPAWNS) {
      errors.push(`wrenchSpawns: need at least ${MIN_WRENCH_SPAWNS}, got ${ws.length}`);
    }
    checkPoints(ws, 'wrenchSpawns', errors);
  }

  return errors;
}
