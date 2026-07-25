import { describe, expect, it } from 'vitest'
import { giveCard, heroHealth, put, testGame } from './helpers'
import { OMENS } from '../omens'
import {
  attackTargets,
  cardCost,
  destroy,
  effectiveAttack,
  endTurn,
  findMinion,
  heal,
  legalTargets,
  playCard,
  summon,
} from '../rules'

describe('Agouros', () => {
  it('has twelve distinct Omens', () => {
    expect(OMENS).toHaveLength(12)
    expect(new Set(OMENS.map((o) => o.id)).size).toBe(12)
  })

  it('Lua de Sangue gives every minion +1 Attack', () => {
    const state = testGame({ omen: 'omen_lua_de_sangue' })
    const mine = put(state, 0, 'neu_curumim') // 2/1
    const theirs = put(state, 1, 'neu_curumim')
    expect(effectiveAttack(state, findMinion(state, mine)!)).toBe(3)
    expect(effectiveAttack(state, findMinion(state, theirs)!)).toBe(3)
  })

  it('Cheia triggers a Grito twice', () => {
    const state = testGame({ omen: 'omen_cheia' })
    const before = state.players[0].hand.length
    const uid = giveCard(state, 0, 'neu_mateiro') // Grito: draw a card
    playCard(state, 0, uid)
    // Played one card, drew two.
    expect(state.players[0].hand.length).toBe(before + 2)
  })

  it('Mandinga Velha triggers an Assombro twice', () => {
    const state = testGame({ omen: 'omen_mandinga_velha' })
    const soul = put(state, 0, 'neu_alma_penada')
    destroy(state, soul)
    expect(state.players[0].board.filter((m) => m.defId === 'tok_alma')).toHaveLength(2)
  })

  it('Mata Fechada blocks attacks on heroes', () => {
    const state = testGame({ omen: 'omen_mata_fechada' })
    const mine = put(state, 0, 'neu_cangaceiro')
    expect(attackTargets(state, mine)).toEqual([])
    const chump = put(state, 1, 'neu_curumim')
    expect(attackTargets(state, mine)).toEqual([{ kind: 'minion', uid: chump }])
  })

  it('Festa Junina burns both heroes at end of turn', () => {
    const state = testGame({ omen: 'omen_festa_junina' })
    state.omenDeck = ['omen_seca']
    endTurn(state)
    expect(heroHealth(state, 0)).toBe(29)
    expect(heroHealth(state, 1)).toBe(29)
  })

  it('Neblina shrouds minions with 1 or less Attack', () => {
    const state = testGame({ omen: 'omen_neblina' })
    const wisp = put(state, 1, 'neu_beija_flor') // 1/2
    const solid = put(state, 1, 'neu_cangaceiro') // 4/4
    const targets = legalTargets(state, 0, 'enemyMinion').map((t) =>
      t.kind === 'minion' ? t.uid : -1,
    )
    expect(targets).toContain(solid)
    expect(targets).not.toContain(wisp)
  })

  it('Vento Sul discounts only the first spell of the turn', () => {
    const state = testGame({ omen: 'omen_vento_sul' })
    put(state, 1, 'neu_cangaceiro')
    const first = giveCard(state, 0, 'boi_labareda') // costs 2
    const second = giveCard(state, 0, 'boi_labareda')
    const firstCard = state.players[0].hand.find((c) => c.uid === first)!
    expect(cardCost(state, 0, firstCard)).toBe(1)

    playCard(state, 0, first, { kind: 'minion', uid: state.players[1].board[0].uid })
    const secondCard = state.players[0].hand.find((c) => c.uid === second)!
    expect(cardCost(state, 0, secondCard)).toBe(2)
  })

  it('Seca halves healing', () => {
    const state = testGame({ omen: 'omen_seca' })
    state.players[0].hero.health = 20
    heal(state, { kind: 'hero', player: 0 }, 3)
    expect(heroHealth(state, 0)).toBe(21) // floor(1.5)
  })

  it('Enchente draws an extra card at turn start', () => {
    const state = testGame()
    state.omenDeck = ['omen_enchente']
    const before = state.players[1].hand.length
    endTurn(state)
    expect(state.activeOmen).toBe('omen_enchente')
    expect(state.players[1].hand.length).toBe(before + 2)
  })

  it('Cio da Terra gives summons +0/+1', () => {
    const state = testGame({ omen: 'omen_cio_da_terra' })
    const muda = summon(state, 0, 'tok_muda')!
    expect(muda.maxHealth).toBe(2)
    expect(muda.health).toBe(2)
  })

  it('Zumbido pings a random enemy minion at end of turn', () => {
    const state = testGame({ omen: 'omen_zumbido' })
    state.omenDeck = ['omen_seca']
    const victim = put(state, 1, 'neu_velha_jurema') // 3/6
    endTurn(state)
    expect(findMinion(state, victim)!.health).toBe(5)
  })

  it('Quaresma taxes minions but not spells', () => {
    const state = testGame({ omen: 'omen_quaresma' })
    const minion = giveCard(state, 0, 'neu_capelobo') // 3
    const spell = giveCard(state, 0, 'cur_roda_de_capoeira') // 3
    const hand = state.players[0].hand
    expect(
      cardCost(
        state,
        0,
        hand.find((c) => c.uid === minion)!,
      ),
    ).toBe(4)
    expect(
      cardCost(
        state,
        0,
        hand.find((c) => c.uid === spell)!,
      ),
    ).toBe(3)
  })

  it('reshuffles the discard once the Omen deck runs out', () => {
    const state = testGame({ omen: 'omen_seca' })
    state.omenDeck = []
    state.omenDiscard = ['omen_neblina', 'omen_quaresma']
    endTurn(state)
    // The spent Omen joins the discard before the reshuffle, so all three are
    // back in circulation and none are lost.
    expect(state.activeOmen).not.toBeNull()
    const inPlay = [state.activeOmen!, ...state.omenDeck, ...state.omenDiscard]
    expect(inPlay.sort()).toEqual(['omen_neblina', 'omen_quaresma', 'omen_seca'])
  })
})
