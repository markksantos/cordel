import { describe, expect, it } from 'vitest'
import { aiMulliganChoices, aiTakeTurn, legalActions } from '../ai'
import { COLLECTIBLE, ensureCardsRegistered } from '../cards'
import { HEROES, deckList } from '../heroes'
import { hasDef } from '../registry'
import { createGame, finishMulligan } from '../state'
import type { GameState } from '../types'

describe('card set', () => {
  it('has 66 collectible cards with unique ids', () => {
    ensureCardsRegistered()
    expect(COLLECTIBLE).toHaveLength(66)
    expect(new Set(COLLECTIBLE.map((c) => c.id)).size).toBe(66)
  })

  it('gives every minion stats and every spell an effect', () => {
    for (const card of COLLECTIBLE) {
      if (card.type === 'minion') {
        expect(card.attack, card.id).toBeGreaterThanOrEqual(0)
        expect(card.health, card.id).toBeGreaterThan(0)
      } else {
        expect(card.play, card.id).toBeTypeOf('function')
      }
    }
  })

  it('builds a legal 30-card deck for each hero', () => {
    ensureCardsRegistered()
    for (const heroId of ['curupira', 'boitata'] as const) {
      const deck = deckList(heroId)
      expect(deck, heroId).toHaveLength(30)
      for (const defId of deck) expect(hasDef(defId), defId).toBe(true)
      // No off-class cards, and legendaries are singletons.
      for (const defId of new Set(deck)) {
        const card = COLLECTIBLE.find((c) => c.id === defId)!
        expect([heroId, 'neutral'], defId).toContain(card.faction)
        const copies = deck.filter((d) => d === defId).length
        expect(copies, defId).toBeLessThanOrEqual(card.rarity === 'legendary' ? 1 : 2)
      }
    }
  })

  it('names both hero powers', () => {
    for (const hero of Object.values(HEROES)) {
      expect(hero.powerName.length).toBeGreaterThan(0)
      expect(hero.powerText.length).toBeGreaterThan(0)
    }
  })
})

describe('opening', () => {
  it('deals 3 to the first player and 4 plus O Vintém to the second', () => {
    const state = createGame({
      seed: 7,
      players: [
        { name: 'A', heroId: 'curupira' },
        { name: 'B', heroId: 'boitata' },
      ],
    })
    expect(state.phase).toBe('mulligan')
    expect(state.players[0].hand).toHaveLength(3)
    expect(state.players[1].hand).toHaveLength(5)
    expect(state.players[1].hand.some((c) => c.defId === 'tok_vintem')).toBe(true)
  })

  it('starts play once both mulligans resolve, drawing for the first turn', () => {
    const state = createGame({
      seed: 7,
      players: [
        { name: 'A', heroId: 'curupira' },
        { name: 'B', heroId: 'boitata' },
      ],
    })
    finishMulligan(state, 0)
    finishMulligan(state, 1)
    expect(state.phase).toBe('play')
    expect(state.players[0].maxMana).toBe(1)
    expect(state.players[0].hand.length).toBeGreaterThanOrEqual(4)
    expect(state.activeOmen).not.toBeNull()
  })

  it('keeps the hand size stable through a mulligan', () => {
    const state = createGame({
      seed: 11,
      players: [
        { name: 'A', heroId: 'curupira' },
        { name: 'B', heroId: 'boitata' },
      ],
    })
    const replace = state.players[0].hand.map((c) => c.uid)
    finishMulligan(state, 0, replace)
    expect(state.players[0].hand).toHaveLength(3)
    expect(state.players[0].deck).toHaveLength(27)
  })

  it('never mulligans away O Vintém', () => {
    const state = createGame({
      seed: 3,
      players: [
        { name: 'A', heroId: 'curupira' },
        { name: 'B', heroId: 'boitata' },
      ],
    })
    finishMulligan(
      state,
      1,
      state.players[1].hand.map((c) => c.uid),
    )
    expect(state.players[1].hand.some((c) => c.defId === 'tok_vintem')).toBe(true)
  })
})

function playFullGame(seed: number): GameState {
  const state = createGame({
    seed,
    players: [
      { name: 'A', heroId: 'curupira' },
      { name: 'B', heroId: 'boitata' },
    ],
  })
  finishMulligan(state, 0, aiMulliganChoices(state, 0))
  finishMulligan(state, 1, aiMulliganChoices(state, 1))

  let guard = 0
  while (state.phase === 'play' && guard++ < 300) {
    aiTakeTurn(state, state.active)
  }
  return state
}

describe('AI', () => {
  it('only ever proposes actions the rules accept', () => {
    const state = createGame({
      seed: 42,
      players: [
        { name: 'A', heroId: 'curupira' },
        { name: 'B', heroId: 'boitata' },
      ],
    })
    finishMulligan(state, 0)
    finishMulligan(state, 1)
    for (const action of legalActions(state, 0)) {
      if (action.t === 'play') {
        expect(state.players[0].hand.some((c) => c.uid === action.cardUid)).toBe(true)
      }
    }
  })

  it('plays 20 seeded games to a finish without breaking', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const state = playFullGame(seed)
      expect(state.phase, `seed ${seed}`).toBe('over')
      expect(state.winner, `seed ${seed}`).not.toBeNull()
      // Both heroes cannot be above zero once the game is over.
      const alive = state.players.filter((p) => p.hero.health > 0).length
      expect(alive, `seed ${seed}`).toBeLessThanOrEqual(1)
    }
  })

  it('produces games that are decided by damage, not stalling out', () => {
    const state = playFullGame(5)
    const loser = state.winner === 0 ? 1 : 0
    if (state.winner !== 'draw')
      expect(state.players[loser].hero.health).toBeLessThanOrEqual(0)
  })

  it('is deterministic for a given seed', () => {
    const a = playFullGame(9)
    const b = playFullGame(9)
    expect(a.winner).toBe(b.winner)
    expect(a.turn).toBe(b.turn)
    expect(a.log.length).toBe(b.log.length)
  })
})
