import { getDef } from './registry'
import { nextInt, shuffle } from './rng'
import { activeOmen } from './omens'
import type {
  CardDef,
  CardInstance,
  EffectCtx,
  GameEvent,
  GameState,
  Keyword,
  Minion,
  PlayerIdx,
  TargetKind,
  TargetRef,
} from './types'

export const BOARD_LIMIT = 7
export const HAND_LIMIT = 10
export const MAX_MANA = 10
export const HERO_MAX_HEALTH = 30
export const HERO_POWER_COST = 2

// --- small helpers ----------------------------------------------------------

export function other(idx: PlayerIdx): PlayerIdx {
  return idx === 0 ? 1 : 0
}

// Omit over a union collapses to the shared keys, so distribute it.
type EventBody<T> = T extends unknown ? Omit<T, 'seq'> : never

function emit(state: GameState, event: EventBody<GameEvent>): void {
  state.events.push({ seq: state.seq++, ...event } as GameEvent)
}

function note(state: GameState, line: string): void {
  state.log.push(line)
}

export function findMinion(state: GameState, uid: number): Minion | undefined {
  for (const player of state.players) {
    const found = player.board.find((m) => m.uid === uid)
    if (found) return found
  }
  return undefined
}

export function refOwner(state: GameState, ref: TargetRef): PlayerIdx | undefined {
  if (ref.kind === 'hero') return ref.player
  return findMinion(state, ref.uid)?.owner
}

export function hasKeyword(minion: Minion, keyword: Keyword): boolean {
  return minion.keywords.includes(keyword) || minion.auraKeywords.includes(keyword)
}

/** Attack after permanent buffs, auras and the active Omen. */
export function effectiveAttack(state: GameState, minion: Minion): number {
  const omenBonus = activeOmen(state)?.attackBonus ?? 0
  return Math.max(0, minion.attack + minion.auraAttack + omenBonus)
}

export function effectiveMaxHealth(minion: Minion): number {
  return minion.maxHealth + minion.auraHealth
}

export function maxAttacksPerTurn(minion: Minion): number {
  return hasKeyword(minion, 'redemoinho') ? 2 : 1
}

/** Sum of Mandinga (Spell Damage) on a player's board. */
export function mandingaBonus(state: GameState, player: PlayerIdx): number {
  return state.players[player].board.reduce((sum, m) => sum + m.mandinga, 0)
}

// --- auras ------------------------------------------------------------------

/** Recomputed from scratch after every board change, so auras never drift. */
export function recomputeAuras(state: GameState): void {
  for (const player of state.players) {
    for (const minion of player.board) {
      minion.auraAttack = 0
      minion.auraKeywords = []
      const previous = minion.auraHealth
      minion.auraHealth = 0
      // Health auras raise current health with max health; losing one clamps.
      if (previous > 0) minion.health = Math.min(minion.health, minion.maxHealth)
    }
  }

  for (const player of state.players) {
    for (const source of player.board) {
      if (source.silenced) continue
      const aura = getDef(source.defId).aura
      if (!aura) continue
      for (const target of player.board) {
        if (aura.scope === 'friendlyOthers' && target.uid === source.uid) continue
        if (aura.attack) target.auraAttack += aura.attack
        if (aura.health) {
          target.auraHealth += aura.health
          target.health += aura.health
        }
        if (aura.keyword && !target.auraKeywords.includes(aura.keyword)) {
          target.auraKeywords.push(aura.keyword)
        }
      }
    }
  }

  for (const player of state.players) {
    for (const minion of player.board) {
      const cap = effectiveMaxHealth(minion)
      if (minion.health > cap) minion.health = cap
    }
  }
}

// --- damage, healing, death -------------------------------------------------

export interface DamageOpts {
  /** Spell damage picks up the caster's Mandinga bonus. */
  spell?: boolean
  caster?: PlayerIdx
}

export function dealDamage(
  state: GameState,
  ref: TargetRef,
  amount: number,
  opts: DamageOpts = {},
): void {
  if (state.phase === 'over') return
  let total = amount
  if (opts.spell && opts.caster !== undefined) total += mandingaBonus(state, opts.caster)
  if (total <= 0) return

  if (ref.kind === 'hero') {
    const hero = state.players[ref.player].hero
    hero.health -= total
    emit(state, { t: 'damage', ref, amount: total })
  } else {
    const minion = findMinion(state, ref.uid)
    if (!minion) return
    if (hasKeyword(minion, 'benzido')) {
      minion.keywords = minion.keywords.filter((k) => k !== 'benzido')
      minion.auraKeywords = minion.auraKeywords.filter((k) => k !== 'benzido')
      emit(state, { t: 'shield', uid: minion.uid })
      return
    }
    minion.health -= total
    emit(state, { t: 'damage', ref, amount: total })
  }
  resolveDeaths(state)
}

export function heal(state: GameState, ref: TargetRef, amount: number): void {
  const multiplier = activeOmen(state)?.healMultiplier ?? 1
  const total = Math.floor(amount * multiplier)
  if (total <= 0) return

  if (ref.kind === 'hero') {
    const hero = state.players[ref.player].hero
    const before = hero.health
    hero.health = Math.min(hero.maxHealth, hero.health + total)
    if (hero.health > before) emit(state, { t: 'heal', ref, amount: hero.health - before })
  } else {
    const minion = findMinion(state, ref.uid)
    if (!minion) return
    const before = minion.health
    minion.health = Math.min(effectiveMaxHealth(minion), minion.health + total)
    if (minion.health > before)
      emit(state, { t: 'heal', ref, amount: minion.health - before })
  }
}

export function destroy(state: GameState, uid: number): void {
  const minion = findMinion(state, uid)
  if (!minion) return
  minion.health = 0
  resolveDeaths(state)
}

/** Removes everything at 0 health, fires Assombros, repeats until stable. */
export function resolveDeaths(state: GameState): void {
  for (let pass = 0; pass < 32; pass++) {
    const dead: Minion[] = []
    for (const player of state.players) {
      for (const minion of player.board) {
        if (minion.health <= 0) dead.push(minion)
      }
    }
    if (dead.length === 0) break

    for (const minion of dead) {
      const player = state.players[minion.owner]
      player.board = player.board.filter((m) => m.uid !== minion.uid)
      emit(state, { t: 'death', uid: minion.uid, owner: minion.owner, defId: minion.defId })
      note(state, `${getDef(minion.defId).name} morreu.`)
    }
    recomputeAuras(state)

    for (const minion of dead) {
      if (minion.silenced || minion.assombroDisabled) continue
      const assombro = getDef(minion.defId).assombro
      if (!assombro) continue
      const times = activeOmen(state)?.assombroMultiplier ?? 1
      for (let i = 0; i < times; i++) {
        assombro(state, { owner: minion.owner, selfUid: minion.uid })
      }
    }
    recomputeAuras(state)
  }
  checkGameOver(state)
}

// One effect that hits both heroes has to settle before the game-over check,
// or a mutual kill reports a winner instead of a draw. Depth lives at module
// scope on purpose: effects are synchronous, and this must never be cloned
// into GameState.
let settleDepth = 0

/** Runs `fn` as a single simultaneous event, then checks for a result once. */
export function simultaneously(state: GameState, fn: () => void): void {
  settleDepth++
  try {
    fn()
  } finally {
    settleDepth--
  }
  checkGameOver(state)
}

export function checkGameOver(state: GameState): void {
  if (settleDepth > 0) return
  if (state.phase === 'over') return
  const dead0 = state.players[0].hero.health <= 0
  const dead1 = state.players[1].hero.health <= 0
  if (!dead0 && !dead1) return
  state.phase = 'over'
  state.winner = dead0 && dead1 ? 'draw' : dead0 ? 1 : 0
  note(
    state,
    state.winner === 'draw' ? 'Empate.' : `${state.players[state.winner].name} venceu.`,
  )
}

// --- board manipulation -----------------------------------------------------

export function makeMinion(state: GameState, def: CardDef, owner: PlayerIdx): Minion {
  const summonHealthBonus = activeOmen(state)?.summonHealthBonus ?? 0
  return {
    uid: state.nextUid++,
    defId: def.id,
    owner,
    attack: def.attack ?? 0,
    maxHealth: (def.health ?? 1) + summonHealthBonus,
    health: (def.health ?? 1) + summonHealthBonus,
    auraAttack: 0,
    auraHealth: 0,
    keywords: [...(def.keywords ?? [])],
    auraKeywords: [],
    mandinga: def.mandinga ?? 0,
    frozen: false,
    attacksThisTurn: 0,
    summonedTurn: state.turn,
    silenced: false,
    assombroDisabled: false,
  }
}

/** Returns the summoned minion, or undefined when the board is full. */
export function summon(
  state: GameState,
  owner: PlayerIdx,
  defId: string,
  index?: number,
): Minion | undefined {
  const player = state.players[owner]
  if (player.board.length >= BOARD_LIMIT) return undefined
  const minion = makeMinion(state, getDef(defId), owner)
  const at =
    index === undefined
      ? player.board.length
      : Math.max(0, Math.min(index, player.board.length))
  player.board.splice(at, 0, minion)
  emit(state, { t: 'summon', uid: minion.uid, owner, defId })
  recomputeAuras(state)
  return minion
}

export function buff(state: GameState, uid: number, attack: number, health: number): void {
  const minion = findMinion(state, uid)
  if (!minion) return
  minion.attack += attack
  minion.maxHealth += health
  minion.health += health
  emit(state, { t: 'buff', uid })
  recomputeAuras(state)
}

export function grantKeyword(state: GameState, uid: number, keyword: Keyword): void {
  const minion = findMinion(state, uid)
  if (!minion || minion.keywords.includes(keyword)) return
  minion.keywords.push(keyword)
  emit(state, { t: 'buff', uid })
  recomputeAuras(state)
}

export function freeze(state: GameState, ref: TargetRef): void {
  if (ref.kind !== 'minion') return
  const minion = findMinion(state, ref.uid)
  if (!minion) return
  minion.frozen = true
  emit(state, { t: 'freeze', uid: minion.uid })
}

/** Quebranto (Silence): strips text, keywords, auras and buffs. */
export function quebranto(state: GameState, uid: number): void {
  const minion = findMinion(state, uid)
  if (!minion) return
  const def = getDef(minion.defId)
  minion.silenced = true
  minion.assombroDisabled = true
  minion.keywords = []
  minion.auraKeywords = []
  minion.mandinga = 0
  minion.attack = def.attack ?? 0
  const baseHealth = def.health ?? 1
  minion.maxHealth = baseHealth
  minion.health = Math.min(minion.health, baseHealth)
  emit(state, { t: 'quebranto', uid })
  recomputeAuras(state)
  resolveDeaths(state)
}

// --- drawing ----------------------------------------------------------------

export function draw(state: GameState, player: PlayerIdx, count = 1): void {
  const p = state.players[player]
  for (let i = 0; i < count; i++) {
    if (p.deck.length === 0) {
      p.fatigue += 1
      emit(state, { t: 'fatigue', player, amount: p.fatigue })
      note(state, `${p.name} está exausto: ${p.fatigue} de dano.`)
      dealDamage(state, { kind: 'hero', player }, p.fatigue)
      continue
    }
    const card = p.deck.shift()!
    if (p.hand.length >= HAND_LIMIT) {
      emit(state, { t: 'burn', player, defId: card.defId })
      note(state, `${p.name} queimou ${getDef(card.defId).name}.`)
      continue
    }
    p.hand.push(card)
    emit(state, { t: 'draw', player, defId: card.defId })
  }
}

// --- costs and legality -----------------------------------------------------

export function cardCost(state: GameState, player: PlayerIdx, card: CardInstance): number {
  const def = getDef(card.defId)
  const omen = activeOmen(state)
  let cost = def.cost + (card.costDelta ?? 0)
  if (def.type === 'minion') cost += omen?.minionCostDelta ?? 0
  if (
    def.type === 'spell' &&
    omen?.firstSpellDiscount &&
    state.active === player &&
    state.players[player].spellsThisTurn === 0
  ) {
    cost -= omen.firstSpellDiscount
  }
  return Math.max(0, cost)
}

export function canPlayCard(state: GameState, player: PlayerIdx, cardUid: number): boolean {
  if (state.phase !== 'play' || state.active !== player) return false
  const p = state.players[player]
  const card = p.hand.find((c) => c.uid === cardUid)
  if (!card) return false
  const def = getDef(card.defId)
  if (cardCost(state, player, card) > p.mana) return false
  if (def.type === 'minion' && p.board.length >= BOARD_LIMIT) return false
  if (def.type === 'spell' && def.target && def.target !== 'none' && !def.targetOptional) {
    return legalTargets(state, player, def.target).length > 0
  }
  return true
}

/** Minions at or below the Omen's shroud threshold can't be targeted at all. */
function isShrouded(state: GameState, minion: Minion): boolean {
  const threshold = activeOmen(state)?.shroudAtOrBelowAttack
  if (threshold === undefined) return false
  return effectiveAttack(state, minion) <= threshold
}

/** Targets a player may choose for a spell, Grito or hero power. */
export function legalTargets(
  state: GameState,
  caster: PlayerIdx,
  kind: TargetKind,
  selfUid?: number,
): TargetRef[] {
  if (kind === 'none') return []
  const foe = other(caster)
  const out: TargetRef[] = []

  const wantsFriendlyMinions =
    kind === 'any' ||
    kind === 'anyMinion' ||
    kind === 'friendly' ||
    kind === 'friendlyMinion'
  const wantsEnemyMinions =
    kind === 'any' || kind === 'anyMinion' || kind === 'enemy' || kind === 'enemyMinion'
  const wantsFriendlyHero = kind === 'any' || kind === 'friendly'
  const wantsEnemyHero = kind === 'any' || kind === 'enemy'

  if (wantsFriendlyMinions) {
    for (const m of state.players[caster].board) {
      if (m.uid === selfUid) continue
      if (isShrouded(state, m)) continue
      out.push({ kind: 'minion', uid: m.uid })
    }
  }
  if (wantsEnemyMinions) {
    for (const m of state.players[foe].board) {
      // Camuflado hides a minion from everything the enemy could aim at it.
      if (hasKeyword(m, 'camuflado')) continue
      if (isShrouded(state, m)) continue
      out.push({ kind: 'minion', uid: m.uid })
    }
  }
  if (wantsFriendlyHero) out.push({ kind: 'hero', player: caster })
  if (wantsEnemyHero) out.push({ kind: 'hero', player: foe })
  return out
}

function isLegalTarget(
  state: GameState,
  caster: PlayerIdx,
  kind: TargetKind,
  ref: TargetRef,
  selfUid?: number,
): boolean {
  return legalTargets(state, caster, kind, selfUid).some((t) =>
    t.kind === 'hero' && ref.kind === 'hero'
      ? t.player === ref.player
      : t.kind === 'minion' && ref.kind === 'minion' && t.uid === ref.uid,
  )
}

// --- playing cards ----------------------------------------------------------

export function playCard(
  state: GameState,
  player: PlayerIdx,
  cardUid: number,
  target?: TargetRef,
  boardIndex?: number,
): boolean {
  if (!canPlayCard(state, player, cardUid)) return false
  const p = state.players[player]
  const card = p.hand.find((c) => c.uid === cardUid)!
  const def = getDef(card.defId)

  if (def.target && def.target !== 'none' && target) {
    if (!isLegalTarget(state, player, def.target, target)) return false
  }
  if (def.target && def.target !== 'none' && !target && !def.targetOptional) {
    // Spells always need their target; a Grito may be optional.
    if (def.type === 'spell') return false
  }

  p.mana -= cardCost(state, player, card)
  p.hand = p.hand.filter((c) => c.uid !== cardUid)
  emit(state, { t: 'play', player, defId: def.id })
  note(state, `${p.name} jogou ${def.name}.`)

  if (def.type === 'minion') {
    p.minionsPlayedThisTurn += 1
    const minion = summon(state, player, def.id, boardIndex)
    if (minion && def.grito) {
      const times = activeOmen(state)?.gritoMultiplier ?? 1
      const ctx: EffectCtx = { owner: player, selfUid: minion.uid, target }
      for (let i = 0; i < times; i++) def.grito(state, ctx)
    }
  } else {
    p.spellsThisTurn += 1
    if (def.play) def.play(state, { owner: player, target })
  }

  recomputeAuras(state)
  resolveDeaths(state)
  return true
}

// --- hero power -------------------------------------------------------------

export function canUseHeroPower(state: GameState, player: PlayerIdx): boolean {
  if (state.phase !== 'play' || state.active !== player) return false
  const p = state.players[player]
  return !p.hero.powerUsed && p.mana >= HERO_POWER_COST
}

export function heroPowerTargetKind(heroId: string): TargetKind {
  return heroId === 'boitata' ? 'any' : 'none'
}

export function useHeroPower(
  state: GameState,
  player: PlayerIdx,
  target?: TargetRef,
): boolean {
  if (!canUseHeroPower(state, player)) return false
  const p = state.players[player]
  const kind = heroPowerTargetKind(p.hero.heroId)
  if (kind !== 'none') {
    if (!target || !isLegalTarget(state, player, kind, target)) return false
  }

  p.mana -= HERO_POWER_COST
  p.hero.powerUsed = true

  if (p.hero.heroId === 'curupira') {
    note(state, `${p.name} usou Broto.`)
    summon(state, player, 'tok_muda')
  } else {
    note(state, `${p.name} usou Brasa.`)
    // Hero powers never scale with Mandinga, matching classic behaviour.
    dealDamage(state, target!, 1)
  }
  recomputeAuras(state)
  resolveDeaths(state)
  return true
}

// --- attacking --------------------------------------------------------------

export function canAttack(state: GameState, uid: number): boolean {
  const minion = findMinion(state, uid)
  if (!minion || state.phase !== 'play') return false
  if (minion.owner !== state.active) return false
  if (minion.frozen) return false
  if (effectiveAttack(state, minion) <= 0) return false
  if (minion.attacksThisTurn >= maxAttacksPerTurn(minion)) return false
  if (minion.summonedTurn === state.turn && !hasKeyword(minion, 'impeto')) return false
  return true
}

/** Guarda forces enemy attacks onto a taunting minion. */
export function attackTargets(state: GameState, uid: number): TargetRef[] {
  const attacker = findMinion(state, uid)
  if (!attacker || !canAttack(state, uid)) return []
  const foe = state.players[other(attacker.owner)]

  const visible = foe.board.filter((m) => !hasKeyword(m, 'camuflado'))
  const guards = visible.filter((m) => hasKeyword(m, 'guarda'))
  const pool = guards.length > 0 ? guards : visible
  const refs: TargetRef[] = pool.map((m) => ({ kind: 'minion', uid: m.uid }))

  const heroBlocked = guards.length > 0 || (activeOmen(state)?.noHeroAttacks ?? false)
  if (!heroBlocked) refs.push({ kind: 'hero', player: foe.idx })
  return refs
}

export function attack(state: GameState, attackerUid: number, target: TargetRef): boolean {
  const attacker = findMinion(state, attackerUid)
  if (!attacker) return false
  const legal = attackTargets(state, attackerUid).some((t) =>
    t.kind === 'hero' && target.kind === 'hero'
      ? t.player === target.player
      : t.kind === 'minion' && target.kind === 'minion' && t.uid === target.uid,
  )
  if (!legal) return false

  attacker.attacksThisTurn += 1
  // Attacking breaks Camuflado.
  attacker.keywords = attacker.keywords.filter((k) => k !== 'camuflado')
  emit(state, { t: 'attack', attackerUid, target })

  const attackerPower = effectiveAttack(state, attacker)
  if (target.kind === 'hero') {
    note(state, `${getDef(attacker.defId).name} atacou o herói.`)
    dealDamage(state, target, attackerPower)
  } else {
    const defender = findMinion(state, target.uid)
    if (!defender) return false
    const defenderPower = effectiveAttack(state, defender)
    note(state, `${getDef(attacker.defId).name} atacou ${getDef(defender.defId).name}.`)
    // Simultaneous: read both Attack values before either takes damage.
    dealDamage(state, target, attackerPower)
    dealDamage(state, { kind: 'minion', uid: attacker.uid }, defenderPower)
  }
  recomputeAuras(state)
  resolveDeaths(state)
  return true
}

// --- turn structure ---------------------------------------------------------

export function flipOmen(state: GameState): void {
  if (state.activeOmen) {
    state.omenDiscard.push(state.activeOmen)
    state.activeOmen = null
  }
  if (state.omenDeck.length === 0) {
    state.omenDeck = shuffle(state, state.omenDiscard)
    state.omenDiscard = []
  }
  const next = state.omenDeck.shift()
  if (!next) return
  state.activeOmen = next
  emit(state, { t: 'omen', omenId: next })
}

export function startTurn(state: GameState): void {
  if (state.phase === 'over') return
  const p = state.players[state.active]
  p.mana = p.maxMana = Math.min(MAX_MANA, p.maxMana + 1)
  p.hero.powerUsed = false
  p.spellsThisTurn = 0
  p.minionsPlayedThisTurn = 0
  for (const minion of p.board) {
    minion.attacksThisTurn = 0
    minion.frozen = false
  }

  // The Omen flips before the draw, so Enchente affects this same turn.
  flipOmen(state)
  const omen = activeOmen(state)
  note(state, `— Turno ${state.turn}: ${p.name}. Agouro: ${omen?.name ?? '—'}`)
  draw(state, state.active, 1 + (omen?.drawBonus ?? 0))
  recomputeAuras(state)
  resolveDeaths(state)
}

/** Read through a call so TypeScript can't stale-narrow `phase` across effects
 *  that may end the game. */
export function isOver(state: GameState): boolean {
  return state.phase === 'over'
}

export function endTurn(state: GameState): void {
  if (state.phase !== 'play') return
  const active = state.active
  const omen = activeOmen(state)
  if (omen?.onTurnEnd) omen.onTurnEnd(state, active)
  resolveDeaths(state)
  if (isOver(state)) return

  state.active = other(active)
  state.turn += 1
  startTurn(state)
}

// --- effect-helper conveniences used by card definitions --------------------

export function enemyBoard(state: GameState, owner: PlayerIdx): Minion[] {
  return state.players[other(owner)].board
}

export function randomEnemyMinion(state: GameState, owner: PlayerIdx): Minion | undefined {
  const board = enemyBoard(state, owner)
  if (board.length === 0) return undefined
  return board[nextInt(state, board.length)]
}

export function randomEnemyTarget(state: GameState, owner: PlayerIdx): TargetRef {
  const board = enemyBoard(state, owner)
  const roll = nextInt(state, board.length + 1)
  if (roll === board.length) return { kind: 'hero', player: other(owner) }
  return { kind: 'minion', uid: board[roll].uid }
}

/** Moves a minion to the other side. It arrives with summoning sickness. */
export function takeControl(state: GameState, uid: number, newOwner: PlayerIdx): boolean {
  const minion = findMinion(state, uid)
  if (!minion) return false
  const destination = state.players[newOwner]
  if (destination.board.length >= BOARD_LIMIT) return false
  const source = state.players[minion.owner]
  source.board = source.board.filter((m) => m.uid !== uid)
  minion.owner = newOwner
  minion.summonedTurn = state.turn
  minion.attacksThisTurn = 0
  destination.board.push(minion)
  recomputeAuras(state)
  return true
}

/** Fires `amount` separate 1-damage hits at random targets — the fun kind. */
export function splitDamage(
  state: GameState,
  owner: PlayerIdx,
  amount: number,
  scope: 'minions' | 'all',
): void {
  for (let i = 0; i < amount; i++) {
    if (state.phase === 'over') return
    if (scope === 'minions') {
      const victim = randomEnemyMinion(state, owner)
      if (!victim) return
      dealDamage(state, { kind: 'minion', uid: victim.uid }, 1)
    } else {
      dealDamage(state, randomEnemyTarget(state, owner), 1)
    }
  }
}
