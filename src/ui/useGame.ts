import { useCallback, useEffect, useRef, useState } from 'react'
import { aiMulliganChoices, applyAction, chooseAction } from '../engine/ai'
import { getDef } from '../engine/registry'
import { createGame, finishMulligan } from '../engine/state'
import {
  attack,
  attackTargets,
  canAttack,
  canPlayCard,
  canUseHeroPower,
  cardCost,
  endTurn,
  heroPowerTargetKind,
  legalTargets,
  playCard,
  useHeroPower,
} from '../engine/rules'
import type { GameState, HeroId, TargetRef } from '../engine/types'

export const HUMAN = 0
export const AI = 1

/** What the player has picked up and is waiting to aim. */
export type Selection =
  | { kind: 'none' }
  /** `optional` marks a Grito the player may decline and still play the body. */
  | { kind: 'card'; uid: number; targets: TargetRef[]; optional: boolean }
  | { kind: 'attacker'; uid: number; targets: TargetRef[] }
  | { kind: 'power'; targets: TargetRef[] }

export interface FxItem {
  id: number
  kind: 'damage' | 'heal' | 'shield' | 'death'
  value?: number
  defId?: string
  x: number
  y: number
}

const AI_ACTION_DELAY = 750

function rectCentre(ref: TargetRef): { x: number; y: number } | null {
  const selector =
    ref.kind === 'hero' ? `[data-hero="${ref.player}"]` : `[data-uid="${ref.uid}"]`
  const el = document.querySelector(selector)
  if (!el) return null
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

export function useGame() {
  const stateRef = useRef<GameState | null>(null)
  const [, bump] = useState(0)
  const [selection, setSelection] = useState<Selection>({ kind: 'none' })
  const [mulliganPicks, setMulliganPicks] = useState<Set<number>>(new Set())
  const [fx, setFx] = useState<FxItem[]>([])
  const [aiThinking, setAiThinking] = useState(false)
  const seenSeq = useRef(0)
  const fxId = useRef(0)
  const timers = useRef<number[]>([])

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms)
    timers.current.push(id)
  }, [])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  /** Reads positions from the DOM *before* React re-renders, so a dying minion
   *  still has a rectangle to burn away from. */
  const collectFx = useCallback(() => {
    const state = stateRef.current
    if (!state) return
    const fresh = state.events.filter((e) => e.seq >= seenSeq.current)
    seenSeq.current = state.seq
    const items: FxItem[] = []
    for (const event of fresh) {
      if (event.t === 'damage' || event.t === 'heal') {
        const at = rectCentre(event.ref)
        if (at)
          items.push({ id: fxId.current++, kind: event.t, value: event.amount, ...at })
      } else if (event.t === 'shield') {
        const at = rectCentre({ kind: 'minion', uid: event.uid })
        if (at) items.push({ id: fxId.current++, kind: 'shield', ...at })
      } else if (event.t === 'death') {
        const at = rectCentre({ kind: 'minion', uid: event.uid })
        if (at) items.push({ id: fxId.current++, kind: 'death', defId: event.defId, ...at })
      }
    }
    if (items.length > 0) setFx((prev) => [...prev, ...items])
  }, [])

  const commit = useCallback(() => {
    collectFx()
    bump((n) => n + 1)
  }, [collectFx])

  const dismissFx = useCallback((id: number) => {
    setFx((prev) => prev.filter((item) => item.id !== id))
  }, [])

  // --- AI turn ---------------------------------------------------------------

  const runAiTurn = useCallback(() => {
    const step = () => {
      const state = stateRef.current
      if (!state || state.phase !== 'play' || state.active !== AI) {
        setAiThinking(false)
        return
      }
      const action = chooseAction(state, AI)
      if (action && applyAction(state, AI, action)) {
        commit()
        later(step, AI_ACTION_DELAY)
        return
      }
      endTurn(state)
      commit()
      setAiThinking(false)
    }
    setAiThinking(true)
    later(step, AI_ACTION_DELAY)
  }, [commit, later])

  // --- setup ---------------------------------------------------------------

  const newGame = useCallback(
    (human: HeroId, opponent: HeroId, seed = Math.floor(Math.random() * 1e9)) => {
      timers.current.forEach(clearTimeout)
      timers.current = []
      // The coin toss decides who leads; the loser gets O Vintém.
      const state = createGame({
        seed,
        players: [
          { name: 'Você', heroId: human },
          { name: 'Oponente', heroId: opponent },
        ],
        first: seed % 2 === 0 ? 0 : 1,
      })
      stateRef.current = state
      seenSeq.current = state.seq
      setSelection({ kind: 'none' })
      setMulliganPicks(new Set())
      setFx([])
      setAiThinking(false)
      bump((n) => n + 1)
    },
    [],
  )

  const toggleMulligan = useCallback((uid: number) => {
    setMulliganPicks((prev) => {
      const next = new Set(prev)
      if (next.has(uid)) next.delete(uid)
      else next.add(uid)
      return next
    })
  }, [])

  const confirmMulligan = useCallback(() => {
    const state = stateRef.current
    if (!state || state.phase !== 'mulligan') return
    finishMulligan(state, HUMAN, [...mulliganPicks])
    finishMulligan(state, AI, aiMulliganChoices(state, AI))
    commit()
    if (state.active === AI) runAiTurn()
  }, [commit, mulliganPicks, runAiTurn])

  // --- player actions ------------------------------------------------------

  const isPlayerTurn = () => {
    const state = stateRef.current
    return !!state && state.phase === 'play' && state.active === HUMAN && !aiThinking
  }

  const selectCard = useCallback(
    (uid: number) => {
      const state = stateRef.current
      if (!state || !isPlayerTurn()) return
      if (!canPlayCard(state, HUMAN, uid)) return
      const card = state.players[HUMAN].hand.find((c) => c.uid === uid)
      if (!card) return
      const def = getDef(card.defId)

      if (def.target && def.target !== 'none') {
        const targets = legalTargets(state, HUMAN, def.target)
        if (targets.length > 0) {
          setSelection({ kind: 'card', uid, targets, optional: !!def.targetOptional })
          return
        }
        if (!def.targetOptional) return
      }
      playCard(state, HUMAN, uid)
      setSelection({ kind: 'none' })
      commit()
    },
    [commit],
  )

  const selectAttacker = useCallback((uid: number) => {
    const state = stateRef.current
    if (!state || !isPlayerTurn()) return
    if (!canAttack(state, uid)) return
    const targets = attackTargets(state, uid)
    if (targets.length === 0) return
    setSelection({ kind: 'attacker', uid, targets })
  }, [])

  const selectHeroPower = useCallback(() => {
    const state = stateRef.current
    if (!state || !isPlayerTurn()) return
    if (!canUseHeroPower(state, HUMAN)) return
    const kind = heroPowerTargetKind(state.players[HUMAN].hero.heroId)
    if (kind === 'none') {
      useHeroPower(state, HUMAN)
      commit()
      return
    }
    const targets = legalTargets(state, HUMAN, kind)
    if (targets.length === 0) return
    setSelection({ kind: 'power', targets })
  }, [commit])

  const chooseTarget = useCallback(
    (ref: TargetRef) => {
      const state = stateRef.current
      if (!state || selection.kind === 'none') return
      const allowed = selection.targets.some((t) =>
        t.kind === 'hero' && ref.kind === 'hero'
          ? t.player === ref.player
          : t.kind === 'minion' && ref.kind === 'minion' && t.uid === ref.uid,
      )
      if (!allowed) return

      if (selection.kind === 'card') playCard(state, HUMAN, selection.uid, ref)
      else if (selection.kind === 'attacker') attack(state, selection.uid, ref)
      else useHeroPower(state, HUMAN, ref)

      setSelection({ kind: 'none' })
      commit()
    },
    [commit, selection],
  )

  const cancelSelection = useCallback(() => setSelection({ kind: 'none' }), [])

  /** Declines an optional Grito and plays the minion anyway. */
  const skipTarget = useCallback(() => {
    const state = stateRef.current
    if (!state || selection.kind !== 'card' || !selection.optional) return
    playCard(state, HUMAN, selection.uid)
    setSelection({ kind: 'none' })
    commit()
  }, [commit, selection])

  const passTurn = useCallback(() => {
    const state = stateRef.current
    if (!state || !isPlayerTurn()) return
    setSelection({ kind: 'none' })
    endTurn(state)
    commit()
    if (state.phase === 'play' && state.active === AI) runAiTurn()
  }, [commit, runAiTurn])

  const costOf = useCallback((uid: number) => {
    const state = stateRef.current
    if (!state) return 0
    const card = state.players[HUMAN].hand.find((c) => c.uid === uid)
    return card ? cardCost(state, HUMAN, card) : 0
  }, [])

  return {
    state: stateRef.current,
    selection,
    mulliganPicks,
    fx,
    aiThinking,
    isPlayerTurn: isPlayerTurn(),
    newGame,
    toggleMulligan,
    confirmMulligan,
    selectCard,
    selectAttacker,
    selectHeroPower,
    chooseTarget,
    cancelSelection,
    skipTarget,
    passTurn,
    costOf,
    dismissFx,
  }
}
