import { describe, expect, it } from 'vitest'
import { aiMulliganChoices, aiTakeTurn } from '../ai'
import { createGame, finishMulligan } from '../state'
import type { HeroId, PlayerIdx } from '../types'

/** One AI-vs-AI game. Returns the winner's hero and the turn it ended on. */
function simulate(seed: number, heroes: [HeroId, HeroId], first: PlayerIdx) {
  const state = createGame({
    seed,
    players: [
      { name: 'A', heroId: heroes[0] },
      { name: 'B', heroId: heroes[1] },
    ],
    first,
  })
  finishMulligan(state, 0, aiMulliganChoices(state, 0))
  finishMulligan(state, 1, aiMulliganChoices(state, 1))

  let guard = 0
  while (state.phase === 'play' && guard++ < 400) aiTakeTurn(state, state.active)
  return {
    winner: state.winner,
    turns: state.turn,
    finished: state.phase === 'over',
  }
}

describe('balance', () => {
  it('keeps both heroes competitive over 60 games', () => {
    const wins = { curupira: 0, boitata: 0, draw: 0 }
    const lengths: number[] = []

    for (let seed = 1; seed <= 30; seed++) {
      // Play each seed both ways so turn order can't skew the result.
      for (const first of [0, 1] as PlayerIdx[]) {
        const result = simulate(seed, ['curupira', 'boitata'], first)
        expect(result.finished, `seed ${seed}/${first} never finished`).toBe(true)
        lengths.push(result.turns)
        if (result.winner === 'draw') wins.draw++
        else if (result.winner === 0) wins.curupira++
        else wins.boitata++
      }
    }

    const decided = wins.curupira + wins.boitata
    const median = [...lengths].sort((a, b) => a - b)[Math.floor(lengths.length / 2)]
    // Surfaced on failure so a balance regression says which way it tipped.
    const summary = `curupira ${wins.curupira} / boitata ${wins.boitata} / draws ${wins.draw}, median ${median} turns`

    expect(decided, summary).toBeGreaterThan(50)
    // Neither hero should be running away with it. The bound is deliberately
    // wide of 50/50: the greedy 1-ply AI can't plan a two-turn burn finish, so
    // it plays Boitatá below its ceiling and this mirror always leans towards
    // the board-centric deck. It currently sits near 68/32 — the check exists
    // to catch a slide back to the 80/20 the first card pass produced.
    expect(wins.curupira / decided, summary).toBeGreaterThan(0.25)
    expect(wins.curupira / decided, summary).toBeLessThan(0.75)
    // Games should last long enough to be a game, and end before fatigue grind.
    expect(median, summary).toBeGreaterThan(8)
    expect(median, summary).toBeLessThan(70)
  })
})
