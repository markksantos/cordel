// Pure data types. GameState must stay structuredClone-able: no functions, no
// class instances, no DOM references. Card behaviour lives in the registry,
// keyed by defId — instances only ever hold ids, numbers and flags.

export type PlayerIdx = 0 | 1
export type HeroId = 'curupira' | 'boitata'
export type Faction = HeroId | 'neutral'
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary'
export type CardType = 'minion' | 'spell'

/** Renamed Hearthstone keywords. Mechanics are identical. */
export type Keyword =
  | 'guarda' // Taunt
  | 'benzido' // Divine Shield
  | 'impeto' // Charge
  | 'redemoinho' // Windfury
  | 'camuflado' // Stealth

export type TargetKind =
  | 'none'
  | 'any' // any minion or hero
  | 'anyMinion'
  | 'enemyMinion'
  | 'friendlyMinion'
  | 'enemy' // enemy minion or enemy hero
  | 'friendly' // friendly minion or friendly hero

export type TargetRef =
  | { kind: 'hero'; player: PlayerIdx }
  | { kind: 'minion'; uid: number }

export interface EffectCtx {
  owner: PlayerIdx
  /** uid of the minion or card producing the effect, when there is one. */
  selfUid?: number
  target?: TargetRef
}

export type EffectFn = (state: GameState, ctx: EffectCtx) => void

/** Continuous "your other minions have +X/+Y" style effects. Data, not code,
 *  so it can be recomputed from scratch on every state change. */
export interface AuraDef {
  scope: 'friendlyOthers' | 'friendlyAll'
  attack?: number
  health?: number
  keyword?: Keyword
}

export interface CardDef {
  id: string
  name: string
  cost: number
  type: CardType
  faction: Faction
  rarity: Rarity
  /** Rules text. `[Grito]` style brackets are styled by the UI. */
  text: string
  flavor?: string
  /** Deterministic seed for the procedural woodcut sigil shown until art lands. */
  sigil?: number
  /** Path under /art once generated. */
  art?: string

  // minions
  attack?: number
  health?: number
  keywords?: Keyword[]
  mandinga?: number // Spell Damage +N
  aura?: AuraDef

  /** Required target for a spell, or for a Grito that needs one. */
  target?: TargetKind
  /** True when a targeted Grito is allowed to be played with no legal target. */
  targetOptional?: boolean

  grito?: EffectFn // Battlecry
  assombro?: EffectFn // Deathrattle
  play?: EffectFn // spell resolution
}

export interface CardInstance {
  uid: number
  defId: string
  /** Set when a temporary cost reduction applies to this specific card. */
  costDelta?: number
}

export interface Minion {
  uid: number
  defId: string
  owner: PlayerIdx
  /** Base attack plus permanent buffs. Aura and this-turn buffs are separate. */
  attack: number
  maxHealth: number
  health: number
  auraAttack: number
  auraHealth: number
  keywords: Keyword[]
  auraKeywords: Keyword[]
  mandinga: number
  frozen: boolean
  attacksThisTurn: number
  /** state.turn value when it hit the board, for summoning sickness. */
  summonedTurn: number
  silenced: boolean
  /** Suppresses the Assombro (used by Quebranto and by transform effects). */
  assombroDisabled: boolean
}

export interface Hero {
  heroId: HeroId
  health: number
  maxHealth: number
  powerUsed: boolean
}

export interface PlayerState {
  idx: PlayerIdx
  name: string
  hero: Hero
  deck: CardInstance[]
  hand: CardInstance[]
  board: Minion[]
  mana: number
  maxMana: number
  fatigue: number
  spellsThisTurn: number
  minionsPlayedThisTurn: number
  /** Cards kept back during mulligan, resolved on game start. */
  mulliganDone: boolean
}

export type GameEvent =
  | { seq: number; t: 'damage'; ref: TargetRef; amount: number }
  | { seq: number; t: 'heal'; ref: TargetRef; amount: number }
  | { seq: number; t: 'shield'; uid: number }
  | { seq: number; t: 'death'; uid: number; owner: PlayerIdx; defId: string }
  | { seq: number; t: 'summon'; uid: number; owner: PlayerIdx; defId: string }
  | { seq: number; t: 'attack'; attackerUid: number; target: TargetRef }
  | { seq: number; t: 'omen'; omenId: string }
  | { seq: number; t: 'play'; player: PlayerIdx; defId: string }
  | { seq: number; t: 'draw'; player: PlayerIdx; defId: string }
  | { seq: number; t: 'burn'; player: PlayerIdx; defId: string }
  | { seq: number; t: 'fatigue'; player: PlayerIdx; amount: number }
  | { seq: number; t: 'buff'; uid: number }
  | { seq: number; t: 'quebranto'; uid: number }
  | { seq: number; t: 'freeze'; uid: number }

export type Phase = 'mulligan' | 'play' | 'over'

export interface GameState {
  rng: number
  turn: number
  active: PlayerIdx
  players: [PlayerState, PlayerState]
  omenDeck: string[]
  omenDiscard: string[]
  activeOmen: string | null
  events: GameEvent[]
  log: string[]
  winner: PlayerIdx | 'draw' | null
  phase: Phase
  nextUid: number
  seq: number
}
