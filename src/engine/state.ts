import { ensureCardsRegistered } from './cards'
import { deckList } from './heroes'
import { OMENS } from './omens'
import { shuffle } from './rng'
import { HERO_MAX_HEALTH, startTurn } from './rules'
import type { CardInstance, GameState, HeroId, PlayerIdx, PlayerState } from './types'

export interface NewGameOptions {
  seed: number
  players: [{ name: string; heroId: HeroId }, { name: string; heroId: HeroId }]
  /** Who takes the first turn. Defaults to player 0. */
  first?: PlayerIdx
}

function makePlayer(
  state: GameState,
  idx: PlayerIdx,
  name: string,
  heroId: HeroId,
): PlayerState {
  const deck: CardInstance[] = deckList(heroId).map((defId) => ({
    uid: state.nextUid++,
    defId,
  }))
  shuffle(state, deck)
  return {
    idx,
    name,
    hero: { heroId, health: HERO_MAX_HEALTH, maxHealth: HERO_MAX_HEALTH, powerUsed: false },
    deck,
    hand: [],
    board: [],
    mana: 0,
    maxMana: 0,
    fatigue: 0,
    spellsThisTurn: 0,
    minionsPlayedThisTurn: 0,
    mulliganDone: false,
  }
}

/** Creates a game in the mulligan phase. Call `finishMulligan` for both
 *  players to begin. */
export function createGame(opts: NewGameOptions): GameState {
  ensureCardsRegistered()
  const first = opts.first ?? 0

  const state: GameState = {
    rng: opts.seed | 0,
    turn: 1,
    active: first,
    players: [null as unknown as PlayerState, null as unknown as PlayerState],
    omenDeck: [],
    omenDiscard: [],
    activeOmen: null,
    events: [],
    log: [],
    winner: null,
    phase: 'mulligan',
    nextUid: 1,
    seq: 0,
  }

  state.players[0] = makePlayer(state, 0, opts.players[0].name, opts.players[0].heroId)
  state.players[1] = makePlayer(state, 1, opts.players[1].name, opts.players[1].heroId)
  state.omenDeck = shuffle(
    state,
    OMENS.map((o) => o.id),
  )

  // Opening hands: first player 3, second player 4 plus O Vintém.
  for (const player of state.players) {
    const count = player.idx === first ? 3 : 4
    for (let i = 0; i < count; i++) player.hand.push(player.deck.shift()!)
  }
  const second = state.players[first === 0 ? 1 : 0]
  second.hand.push({ uid: state.nextUid++, defId: 'tok_vintem' })

  return state
}

/** Replaces the chosen opening cards, then starts the game once both are done. */
export function finishMulligan(
  state: GameState,
  player: PlayerIdx,
  replaceUids: number[] = [],
): void {
  if (state.phase !== 'mulligan') return
  const p = state.players[player]
  if (p.mulliganDone) return

  const replacing = p.hand.filter(
    (c) => replaceUids.includes(c.uid) && c.defId !== 'tok_vintem',
  )
  if (replacing.length > 0) {
    p.hand = p.hand.filter((c) => !replacing.some((r) => r.uid === c.uid))
    for (const card of replacing) p.deck.push(card)
    shuffle(state, p.deck)
    for (let i = 0; i < replacing.length; i++) {
      const drawn = p.deck.shift()
      if (drawn) p.hand.push(drawn)
    }
  }
  p.mulliganDone = true

  if (state.players[0].mulliganDone && state.players[1].mulliganDone) {
    state.phase = 'play'
    startTurn(state)
  }
}

/** GameState is pure data, which is what makes this — and the AI search — work. */
export function cloneState(state: GameState): GameState {
  return structuredClone(state)
}
