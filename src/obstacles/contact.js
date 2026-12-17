// Circle overlap between obstacles and cars ({ id, x, y, radius }).
// Touching edges count as contact.
export function findContacts(obstacles, cars) {
  const out = [];
  for (const obstacle of obstacles) {
    for (const car of cars) {
      const r = obstacle.radius + car.radius;
      const dx = obstacle.x - car.x;
      const dy = obstacle.y - car.y;
      if (dx * dx + dy * dy <= r * r) out.push({ car, obstacle });
    }
  }
  return out;
}
