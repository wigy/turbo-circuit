// Pure view-models for the HTML overlays. No game rules live here.
export const UPGRADE_COST = 3;
export const UPGRADE_OPTIONS = [
  { key: 'traction', label: 'Traction' },
  { key: 'acceleration', label: 'Acceleration' },
  { key: 'topSpeed', label: 'Top speed' },
];

/** players: [{index, wrenches, selection?}] -> per-player options plus Skip. */
export function buildUpgradeModel({ players = [] } = {}) {
  return {
    title: 'Upgrades',
    cost: UPGRADE_COST,
    players: players.map((p) => {
      const wrenches = p.wrenches ?? 0;
      return {
        index: p.index,
        wrenches,
        selection: p.selection ?? 0,
        options: UPGRADE_OPTIONS.map((o) => ({
          key: o.key, label: o.label, cost: UPGRADE_COST, enabled: wrenches >= UPGRADE_COST,
        })),
        skip: { key: 'skip', label: 'Skip', enabled: true },
      };
    }),
  };
}

/**
 * standings: ordered [{id, name, isHuman, finished, time}];
 * humans: [{id, advances}] as decided by Race Management (an `advances` flag
 * on a standings row is also honoured).
 */
export function buildResultModel({ raceNumber, standings = [], humans = [] } = {}) {
  const flags = new Map(humans.map((h) => [h.id, !!h.advances]));
  const rows = standings.map((s, i) => {
    const row = {
      position: i + 1, id: s.id, name: s.name, isHuman: !!s.isHuman,
      finished: !!s.finished, time: s.time ?? null,
    };
    if (row.isHuman) {
      const adv = flags.has(s.id) ? flags.get(s.id) : !!s.advances;
      row.advances = adv;
      row.status = adv ? 'ADVANCES' : 'ELIMINATED';
    }
    return row;
  });
  const humanRows = rows.filter((r) => r.isHuman);
  return {
    header: `Race ${raceNumber} complete`,
    raceNumber,
    rows,
    gameOver: humanRows.length > 0 && humanRows.every((r) => !r.advances),
  };
}

export function buildGameOverModel({ raceNumber, players = [], completed = false } = {}) {
  return {
    title: 'GAME OVER',
    raceNumber,
    raceText: `Race reached: ${raceNumber}`,
    completed: !!completed && raceNumber === 85,
    completedText: completed && raceNumber === 85 ? 'Super Speedway complete' : '',
    players,
    restartLabel: 'Restart',
  };
}
