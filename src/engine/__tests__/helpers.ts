import { ensureCardsRegistered } from '../cards'
import { createGame, finishMulligan } from '../state'
import type { GameState, HeroId, PlayerIdx } from '../types'
import { summon } from '../rules'

/** A started game with empty hands and boards, ready for surgical setup. */
export function testGame(
  opts: {
    seed?: number
    heroes?: [HeroId, HeroId]
    /** Mana available to both players. */
    mana?: number
    omen?: string | null
  } = {},
): GameState {
  ensureCardsRegistered()
  const state = createGame({
    seed: opts.seed ?? 1,
    players: [
      { name: 'A', heroId: opts.heroes?.[0] ?? 'curupira' },
      { name: 'B', heroId: opts.heroes?.[1] ?? 'boitata' },
    ],
  })
  finishMulligan(state, 0)
  finishMulligan(state, 1)

  for (const player of state.players) {
    player.hand = []
    player.board = []
    player.mana = player.maxMana = opts.mana ?? 10
  }
  // Tests set the Omen explicitly; `undefined` clears it for a clean baseline.
  state.activeOmen = opts.omen ?? null
  state.events = []
  return state
}

export function giveCard(state: GameState, player: PlayerIdx, defId: string): number {
  const uid = state.nextUid++
  state.players[player].hand.push({ uid, defId })
  return uid
}

export function put(
  state: GameState,
  player: PlayerIdx,
  defId: string,
  tweak?: (uid: number) => void,
): number {
  const minion = summon(state, player, defId)
  if (!minion) throw new Error('board full')
  // Board-placed minions in tests are assumed to have been there a turn.
  minion.summonedTurn = state.turn - 2
  tweak?.(minion.uid)
  return minion.uid
}

export function heroHealth(state: GameState, player: PlayerIdx): number {
  return state.players[player].hero.health
}
