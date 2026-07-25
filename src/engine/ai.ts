import { getDef } from './registry'
import { cloneState } from './state'
import {
  attack,
  attackTargets,
  canAttack,
  canPlayCard,
  canUseHeroPower,
  effectiveAttack,
  endTurn,
  hasKeyword,
  heroPowerTargetKind,
  legalTargets,
  other,
  playCard,
  useHeroPower,
} from './rules'
import type { GameState, PlayerIdx, TargetRef } from './types'

export type AiAction =
  | { t: 'play'; cardUid: number; target?: TargetRef }
  | { t: 'power'; target?: TargetRef }
  | { t: 'attack'; attackerUid: number; target: TargetRef }

const LETHAL = 10_000

/** Positional score from `me`'s point of view. */
export function scoreState(state: GameState, me: PlayerIdx): number {
  const foe = other(me)
  if (state.phase === 'over') {
    if (state.winner === me) return LETHAL
    if (state.winner === foe) return -LETHAL
    return -LETHAL / 2 // a draw is barely better than losing
  }

  let score = 0
  score += (state.players[me].hero.health - state.players[foe].hero.health) * 2

  const boardValue = (player: PlayerIdx): number => {
    let value = 0
    for (const minion of state.players[player].board) {
      value += effectiveAttack(state, minion) * 1.1
      value += minion.health
      if (hasKeyword(minion, 'guarda')) value += 0.5
      if (hasKeyword(minion, 'benzido')) value += 1.5
      if (hasKeyword(minion, 'redemoinho')) value += 1
      if (hasKeyword(minion, 'camuflado')) value += 0.5
      if (minion.frozen) value -= 1
    }
    return value
  }
  score += boardValue(me) - boardValue(foe)
  score += state.players[me].hand.length * 0.7
  score -= state.players[foe].hand.length * 0.4
  // Nudge towards actually spending mana rather than hoarding it.
  score -= state.players[me].mana * 0.25
  return score
}

export function legalActions(state: GameState, me: PlayerIdx): AiAction[] {
  const actions: AiAction[] = []
  const player = state.players[me]

  for (const card of player.hand) {
    if (!canPlayCard(state, me, card.uid)) continue
    const def = getDef(card.defId)
    if (def.target && def.target !== 'none') {
      const targets = legalTargets(state, me, def.target)
      for (const target of targets) actions.push({ t: 'play', cardUid: card.uid, target })
      // A Grito with no target is still a body on the board.
      if (def.targetOptional) actions.push({ t: 'play', cardUid: card.uid })
    } else {
      actions.push({ t: 'play', cardUid: card.uid })
    }
  }

  if (canUseHeroPower(state, me)) {
    const kind = heroPowerTargetKind(player.hero.heroId)
    if (kind === 'none') {
      actions.push({ t: 'power' })
    } else {
      for (const target of legalTargets(state, me, kind))
        actions.push({ t: 'power', target })
    }
  }

  for (const minion of player.board) {
    if (!canAttack(state, minion.uid)) continue
    for (const target of attackTargets(state, minion.uid)) {
      actions.push({ t: 'attack', attackerUid: minion.uid, target })
    }
  }
  return actions
}

export function applyAction(state: GameState, me: PlayerIdx, action: AiAction): boolean {
  switch (action.t) {
    case 'play':
      return playCard(state, me, action.cardUid, action.target)
    case 'power':
      return useHeroPower(state, me, action.target)
    case 'attack':
      return attack(state, action.attackerUid, action.target)
  }
}

/** Greedy 1-ply: simulate every legal action, keep the best improvement. */
export function chooseAction(state: GameState, me: PlayerIdx): AiAction | null {
  const baseline = scoreState(state, me)
  let best: AiAction | null = null
  let bestScore = baseline

  for (const action of legalActions(state, me)) {
    const probe = cloneState(state)
    if (!applyAction(probe, me, action)) continue
    const score = scoreState(probe, me)
    if (score > bestScore + 0.01) {
      bestScore = score
      best = action
    }
  }
  return best
}

/** Plays out the AI's whole turn and ends it. */
export function aiTakeTurn(state: GameState, me: PlayerIdx, maxActions = 40): AiAction[] {
  const taken: AiAction[] = []
  for (let i = 0; i < maxActions; i++) {
    if (state.phase !== 'play' || state.active !== me) break
    const action = chooseAction(state, me)
    if (!action) break
    if (!applyAction(state, me, action)) break
    taken.push(action)
  }
  if (state.phase === 'play' && state.active === me) endTurn(state)
  return taken
}

/** Toss back anything too expensive to cast early. */
export function aiMulliganChoices(state: GameState, me: PlayerIdx): number[] {
  const hand = state.players[me].hand
  const expensive = hand.filter((c) => getDef(c.defId).cost >= 5)
  const mid = hand.filter((c) => getDef(c.defId).cost === 4)
  // Keep one mid-cost card; ditch the rest of the top end.
  return [...expensive, ...mid.slice(1)].map((c) => c.uid)
}
