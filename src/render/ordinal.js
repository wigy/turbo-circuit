/** 1 -> '1st', 2 -> '2nd', 11 -> '11th'. */
export function ordinal(n) {
  const m100 = n % 100;
  if (m100 >= 11 && m100 <= 13) return n + 'th';
  const suffix = { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th';
  return n + suffix;
}
