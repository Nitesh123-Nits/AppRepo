// Pure rules for wrong-PIN slowdown (no browser APIs, unit-tested).
export const FREE_TRIES = 5;

/** Delay after `fails` wrong PINs in a row: 30 s after every 5th, doubling, capped at 15 min. */
export function penaltyMs(fails) {
  if (fails < FREE_TRIES || fails % FREE_TRIES !== 0) return 0;
  return Math.min(15 * 60 * 1000, 30 * 1000 * 2 ** (fails / FREE_TRIES - 1));
}
