import { useEffect, useRef } from 'react'
import { Card, MinionView } from './Card'
import { AimLine, FxLayer } from './Fx'
import { HeroPanel, ManaTrack } from './Hero'
import { OmenPage } from './Omen'
import { getDef } from '../engine/registry'
import { canAttack } from '../engine/rules'
import { AI, HUMAN, type useGame } from './useGame'
import type { GameState, TargetRef } from '../engine/types'

type Game = ReturnType<typeof useGame>

function isTargeted(targets: TargetRef[], ref: TargetRef): boolean {
  return targets.some((t) =>
    t.kind === 'hero' && ref.kind === 'hero'
      ? t.player === ref.player
      : t.kind === 'minion' && ref.kind === 'minion' && t.uid === ref.uid,
  )
}

function HandFan({ game, state }: { game: Game; state: GameState }) {
  const hand = state.players[HUMAN].hand
  const middle = (hand.length - 1) / 2
  // Rotation alone, pivoted at the bottom edge, keeps the fan's lower corners
  // near the same height — translating outward cards down clipped the stamps.
  const spread = hand.length > 1 ? Math.min(2.6, 18 / hand.length) : 0

  return (
    <div className="row row--hand">
      {hand.map((card, i) => {
        const def = getDef(card.defId)
        const cost = game.costOf(card.uid)
        const offset = i - middle
        const selected = game.selection.kind === 'card' && game.selection.uid === card.uid
        return (
          <Card
            key={card.uid}
            def={def}
            cost={cost}
            playable={game.isPlayerTurn && cost <= state.players[HUMAN].mana}
            affordable={cost <= state.players[HUMAN].mana}
            selected={selected}
            onClick={() => game.selectCard(card.uid)}
            style={{
              transform: `rotate(${offset * spread}deg)`,
              marginLeft: i === 0 ? 0 : -18,
              zIndex: i,
            }}
          />
        )
      })}
    </div>
  )
}

/** Design size of the spread. The stage scales to whatever the window gives it. */
const BOARD_W = 1440
const BOARD_H = 860

export function Board({ game }: { game: Game }) {
  const state = game.state!
  const targets = game.selection.kind === 'none' ? [] : game.selection.targets
  const aiming = game.selection.kind !== 'none'
  const stage = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const fit = () => {
      const scale = Math.min(window.innerWidth / BOARD_W, window.innerHeight / BOARD_H)
      // Never blow the board up past its design size — just shrink to fit.
      stage.current?.style.setProperty('--fit', String(Math.min(1, scale)))
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  const optionalGrito = game.selection.kind === 'card' && game.selection.optional

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Escape declines an optional Grito rather than taking the card back.
      if (optionalGrito) game.skipTarget()
      else game.cancelSelection()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [game, optionalGrito])

  const opponent = state.players[AI]
  const you = state.players[HUMAN]

  return (
    <div className="stage" ref={stage}>
      <div
        className="table"
        onClick={(e) => {
          if (e.target === e.currentTarget) game.cancelSelection()
        }}
      >
        <div className="side">
          <HeroPanel
            player={opponent}
            idx={AI}
            targetable={isTargeted(targets, { kind: 'hero', player: AI })}
            onTarget={() => game.chooseTarget({ kind: 'hero', player: AI })}
          />
          <ManaTrack player={opponent} />
          <div className="backs" aria-label={`${opponent.hand.length} cartas na mão`}>
            {opponent.hand.map((card) => (
              <span className="back" key={card.uid}>
                ✳
              </span>
            ))}
          </div>
          <div className="deck">
            <strong>{opponent.deck.length}</strong>
            baralho
          </div>
        </div>

        <div className="row row--board row--board-foe">
          {opponent.board.map((minion) => {
            const ref: TargetRef = { kind: 'minion', uid: minion.uid }
            const targetable = isTargeted(targets, ref)
            return (
              <MinionView
                key={minion.uid}
                state={state}
                minion={minion}
                def={getDef(minion.defId)}
                targetable={targetable}
                onClick={targetable ? () => game.chooseTarget(ref) : undefined}
              />
            )
          })}
        </div>

        <div className="row barbante">
          <span className="banner">
            Turno {state.turn} · {state.active === HUMAN ? 'sua vez' : 'vez do oponente'}
          </span>
          <OmenPage omenId={state.activeOmen} />
        </div>

        <div className="row row--board row--board-you">
          {you.board.map((minion) => {
            const ref: TargetRef = { kind: 'minion', uid: minion.uid }
            const targetable = isTargeted(targets, ref)
            const ready = game.isPlayerTurn && canAttack(state, minion.uid)
            const attacking =
              game.selection.kind === 'attacker' && game.selection.uid === minion.uid
            return (
              <MinionView
                key={minion.uid}
                state={state}
                minion={minion}
                def={getDef(minion.defId)}
                ready={ready && !attacking}
                attacking={attacking}
                targetable={targetable}
                onClick={
                  targetable
                    ? () => game.chooseTarget(ref)
                    : ready
                      ? () => game.selectAttacker(minion.uid)
                      : undefined
                }
              />
            )
          })}
        </div>

        <div className="side">
          <HeroPanel
            player={you}
            idx={HUMAN}
            showTitle
            targetable={isTargeted(targets, { kind: 'hero', player: HUMAN })}
            onTarget={() => game.chooseTarget({ kind: 'hero', player: HUMAN })}
            onPower={game.selectHeroPower}
            powerEnabled={game.isPlayerTurn && !you.hero.powerUsed && you.mana >= 2}
          />
          <ManaTrack player={you} />
          <div className="deck">
            <strong>{you.deck.length}</strong>
            baralho
          </div>
          <button
            type="button"
            className="pass"
            onClick={game.passTurn}
            disabled={!game.isPlayerTurn}
          >
            {game.isPlayerTurn ? 'Passar a vez' : 'Oponente jogando'}
          </button>
        </div>

        <HandFan game={game} state={state} />

        <div className="log">
          {state.log.slice(-4).map((line, i) => (
            <div className="log__line" key={`${state.log.length}-${i}`}>
              {line}
            </div>
          ))}
        </div>

        {aiming && (
          <div className="cancel-hint">
            {optionalGrito
              ? 'Escolha um alvo · Esc para jogar sem alvo'
              : 'Escolha um alvo · Esc para cancelar'}
          </div>
        )}
        <AimLine selection={game.selection} />
        <FxLayer items={game.fx} onDone={game.dismissFx} />
      </div>
    </div>
  )
}
