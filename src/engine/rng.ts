// mulberry32 — the RNG cursor lives inside GameState so a game is fully
// reproducible from its seed, which is what makes the AI search and the tests
// deterministic.

export function nextRandom(state: { rng: number }): number {
  state.rng = (state.rng + 0x6d2b79f5) | 0
  let t = state.rng
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Integer in [0, n). Returns 0 for n <= 0. */
export function nextInt(state: { rng: number }, n: number): number {
  if (n <= 0) return 0
  return Math.floor(nextRandom(state) * n)
}

export function pick<T>(state: { rng: number }, items: T[]): T | undefined {
  if (items.length === 0) return undefined
  return items[nextInt(state, items.length)]
}

/** Fisher-Yates, in place, using the state cursor. */
export function shuffle<T>(state: { rng: number }, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = nextInt(state, i + 1)
    const tmp = items[i]
    items[i] = items[j]
    items[j] = tmp
  }
  return items
}
