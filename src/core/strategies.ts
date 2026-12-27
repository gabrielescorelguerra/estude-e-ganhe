export interface Placement {
  place: string;
  nr: number;
  votes: number;
}

/** divide `amount` em partes inteiras proporcionais a `weights` (a soma é exata) */
export function splitInt(amount: number, weights: number[]): number[] {
  const tot = weights.reduce((a, b) => a + b, 0);
  if (amount <= 0 || tot <= 0) return weights.map(() => 0);
  const raw = weights.map((w) => (amount * w) / tot);
  const out = raw.map(Math.floor);
  let rest = amount - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; rest > 0; k = (k + 1) % order.length, rest--) out[order[k][1]]++;
  return out;
}
