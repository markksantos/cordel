import type { GameState, PlayerIdx } from './types'
import { dealDamage, simultaneously } from './rules'
import { nextInt } from './rng'

// rules.ts imports this module for modifier lookups, and the two onTurnEnd
// hooks below call back into it. The cycle is safe because neither side touches
// the other during module evaluation — only inside function bodies.

// Agouros — the one new mechanic. A shared Omen flips at the start of every
// turn and governs that turn only, for both players. Omens never mutate the
// rules engine; the engine asks the active Omen for a modifier and falls back
// to the classic default.

export interface OmenDef {
  id: string
  name: string
  text: string
  sigil: number
  art?: string
  /** All minions get +N Attack. */
  attackBonus?: number
  /** Gritos (Battlecries) trigger this many times. */
  gritoMultiplier?: number
  /** Assombros (Deathrattles) trigger this many times. */
  assombroMultiplier?: number
  /** Minions may not attack heroes. */
  noHeroAttacks?: boolean
  /** Added to every minion's cost. */
  minionCostDelta?: number
  /** Subtracted from the active player's first spell this turn. */
  firstSpellDiscount?: number
  /** Extra cards drawn at turn start. */
  drawBonus?: number
  /** Multiplies all healing (floored). */
  healMultiplier?: number
  /** Minions summoned this turn get +0/+N. */
  summonHealthBonus?: number
  /** Minions at or below this Attack cannot be targeted. */
  shroudAtOrBelowAttack?: number
  /** Runs at end of the turn, before the Omen discards. */
  onTurnEnd?: (state: GameState, active: PlayerIdx) => void
}

export const OMENS: OmenDef[] = [
  {
    id: 'omen_lua_de_sangue',
    name: 'Lua de Sangue',
    text: 'Todos os lacaios têm +1 de Ataque neste turno.',
    sigil: 11,
    attackBonus: 1,
  },
  {
    id: 'omen_cheia',
    name: 'Cheia',
    text: 'Gritos são acionados duas vezes neste turno.',
    sigil: 12,
    gritoMultiplier: 2,
  },
  {
    id: 'omen_mandinga_velha',
    name: 'Mandinga Velha',
    text: 'Assombros são acionados duas vezes neste turno.',
    sigil: 13,
    assombroMultiplier: 2,
  },
  {
    id: 'omen_mata_fechada',
    name: 'Mata Fechada',
    text: 'Lacaios não podem atacar heróis neste turno.',
    sigil: 14,
    noHeroAttacks: true,
  },
  {
    id: 'omen_festa_junina',
    name: 'Festa Junina',
    text: 'No fim do turno, cada herói sofre 1 de dano.',
    sigil: 15,
    onTurnEnd: (state) => {
      simultaneously(state, () => {
        dealDamage(state, { kind: 'hero', player: 0 }, 1)
        dealDamage(state, { kind: 'hero', player: 1 }, 1)
      })
    },
  },
  {
    id: 'omen_neblina',
    name: 'Neblina',
    text: 'Lacaios com 1 ou menos de Ataque não podem ser alvos.',
    sigil: 16,
    shroudAtOrBelowAttack: 1,
  },
  {
    id: 'omen_vento_sul',
    name: 'Vento Sul',
    text: 'Sua primeira magia neste turno custa (1) a menos.',
    sigil: 17,
    firstSpellDiscount: 1,
  },
  {
    id: 'omen_seca',
    name: 'Seca',
    text: 'Toda cura é reduzida à metade neste turno.',
    sigil: 18,
    healMultiplier: 0.5,
  },
  {
    id: 'omen_enchente',
    name: 'Enchente',
    text: 'Compre uma carta extra no início do turno.',
    sigil: 19,
    drawBonus: 1,
  },
  {
    id: 'omen_cio_da_terra',
    name: 'Cio da Terra',
    text: 'Lacaios invocados neste turno recebem +0/+1.',
    sigil: 20,
    summonHealthBonus: 1,
  },
  {
    id: 'omen_zumbido',
    name: 'Zumbido',
    text: 'No fim do turno, cause 1 de dano a um lacaio inimigo aleatório.',
    sigil: 21,
    onTurnEnd: (state, active) => {
      const foe = state.players[active === 0 ? 1 : 0]
      if (foe.board.length === 0) return
      const victim = foe.board[nextInt(state, foe.board.length)]
      dealDamage(state, { kind: 'minion', uid: victim.uid }, 1)
    },
  },
  {
    id: 'omen_quaresma',
    name: 'Quaresma',
    text: 'Lacaios custam (1) a mais neste turno.',
    sigil: 22,
    minionCostDelta: 1,
  },
]

const byId = new Map(OMENS.map((o) => [o.id, o]))

export function getOmenDef(id: string): OmenDef {
  const def = byId.get(id)
  if (!def) throw new Error(`unknown omen: ${id}`)
  return def
}

export function activeOmen(state: GameState): OmenDef | null {
  return state.activeOmen ? getOmenDef(state.activeOmen) : null
}
