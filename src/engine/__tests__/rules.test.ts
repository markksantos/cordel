import { describe, expect, it } from 'vitest'
import { giveCard, heroHealth, put, testGame } from './helpers'
import {
  BOARD_LIMIT,
  HAND_LIMIT,
  attack,
  attackTargets,
  canAttack,
  canPlayCard,
  cardCost,
  dealDamage,
  destroy,
  draw,
  effectiveAttack,
  endTurn,
  findMinion,
  hasKeyword,
  heal,
  legalTargets,
  playCard,
  quebranto,
  summon,
  useHeroPower,
} from '../rules'

describe('mana and playability', () => {
  it('refuses a card the player cannot afford', () => {
    const state = testGame({ mana: 3 })
    const uid = giveCard(state, 0, 'cur_anhanga') // costs 7
    expect(canPlayCard(state, 0, uid)).toBe(false)
    expect(playCard(state, 0, uid)).toBe(false)
    expect(state.players[0].hand).toHaveLength(1)
  })

  it('spends mana on a successful play', () => {
    const state = testGame({ mana: 5 })
    const uid = giveCard(state, 0, 'neu_capelobo') // costs 3
    expect(playCard(state, 0, uid)).toBe(true)
    expect(state.players[0].mana).toBe(2)
    expect(state.players[0].board).toHaveLength(1)
  })

  it('refuses to play out of turn', () => {
    const state = testGame()
    const uid = giveCard(state, 1, 'neu_capelobo')
    expect(canPlayCard(state, 1, uid)).toBe(false)
  })

  it('blocks a minion when the board is full', () => {
    const state = testGame()
    for (let i = 0; i < BOARD_LIMIT; i++) put(state, 0, 'neu_curumim')
    const uid = giveCard(state, 0, 'neu_capelobo')
    expect(state.players[0].board).toHaveLength(BOARD_LIMIT)
    expect(canPlayCard(state, 0, uid)).toBe(false)
  })

  it('fizzles summons past the board limit without consuming the summon', () => {
    const state = testGame()
    for (let i = 0; i < BOARD_LIMIT; i++) put(state, 0, 'neu_curumim')
    expect(summon(state, 0, 'tok_muda')).toBeUndefined()
    expect(state.players[0].board).toHaveLength(BOARD_LIMIT)
  })

  it('requires a legal target for a targeted spell', () => {
    const state = testGame()
    const uid = giveCard(state, 0, 'boi_labareda') // 3 damage to a minion
    expect(legalTargets(state, 0, 'anyMinion')).toHaveLength(0)
    expect(canPlayCard(state, 0, uid)).toBe(false)
  })
})

describe('drawing', () => {
  it('burns draws over the hand limit', () => {
    const state = testGame()
    for (let i = 0; i < HAND_LIMIT; i++) giveCard(state, 0, 'neu_curumim')
    const deckBefore = state.players[0].deck.length
    draw(state, 0, 1)
    expect(state.players[0].hand).toHaveLength(HAND_LIMIT)
    expect(state.players[0].deck.length).toBe(deckBefore - 1)
    expect(state.events.some((e) => e.t === 'burn')).toBe(true)
  })

  it('ramps fatigue damage on an empty deck', () => {
    const state = testGame()
    state.players[0].deck = []
    draw(state, 0, 1)
    expect(heroHealth(state, 0)).toBe(29)
    draw(state, 0, 1)
    expect(heroHealth(state, 0)).toBe(27) // 1 then 2
    expect(state.players[0].fatigue).toBe(2)
  })
})

describe('attacking', () => {
  it('applies summoning sickness and honours Ímpeto', () => {
    const state = testGame({ mana: 10 })
    const slowUid = giveCard(state, 0, 'neu_capelobo')
    playCard(state, 0, slowUid)
    const slow = state.players[0].board[0]
    expect(canAttack(state, slow.uid)).toBe(false)

    const chargerUid = giveCard(state, 0, 'neu_carcara') // Ímpeto
    playCard(state, 0, chargerUid)
    const charger = state.players[0].board[1]
    expect(canAttack(state, charger.uid)).toBe(true)
  })

  it('trades damage simultaneously', () => {
    const state = testGame()
    const mine = put(state, 0, 'neu_capelobo') // 3/3
    const theirs = put(state, 1, 'neu_cangaceiro') // 4/4
    expect(attack(state, mine, { kind: 'minion', uid: theirs })).toBe(true)
    expect(findMinion(state, mine)).toBeUndefined() // took 4
    expect(findMinion(state, theirs)!.health).toBe(1) // took 3
  })

  it('forces attacks onto Guarda', () => {
    const state = testGame()
    const mine = put(state, 0, 'neu_cangaceiro')
    const guard = put(state, 1, 'neu_velha_jurema') // Guarda
    const soft = put(state, 1, 'neu_curumim')

    const targets = attackTargets(state, mine)
    expect(targets).toEqual([{ kind: 'minion', uid: guard }])
    expect(attack(state, mine, { kind: 'minion', uid: soft })).toBe(false)
    expect(attack(state, mine, { kind: 'hero', player: 1 })).toBe(false)
  })

  it('lets attacks through once the Guarda dies', () => {
    const state = testGame()
    const mine = put(state, 0, 'neu_cangaceiro')
    const guard = put(state, 1, 'neu_velha_jurema')
    destroy(state, guard)
    expect(attackTargets(state, mine)).toEqual([{ kind: 'hero', player: 1 }])
  })

  it('hides Camuflado minions from attacks but not the hero', () => {
    const state = testGame()
    const mine = put(state, 0, 'neu_cangaceiro')
    put(state, 1, 'neu_tocandira') // Camuflado
    expect(attackTargets(state, mine)).toEqual([{ kind: 'hero', player: 1 }])
  })

  it('breaks Camuflado when the minion attacks', () => {
    const state = testGame()
    const sneaky = put(state, 0, 'neu_tocandira')
    expect(hasKeyword(findMinion(state, sneaky)!, 'camuflado')).toBe(true)
    attack(state, sneaky, { kind: 'hero', player: 1 })
    expect(hasKeyword(findMinion(state, sneaky)!, 'camuflado')).toBe(false)
  })

  it('allows two attacks with Redemoinho and no more', () => {
    const state = testGame()
    const windy = put(state, 0, 'boi_cinza_quente') // 4/3 Redemoinho
    attack(state, windy, { kind: 'hero', player: 1 })
    expect(canAttack(state, windy)).toBe(true)
    attack(state, windy, { kind: 'hero', player: 1 })
    expect(canAttack(state, windy)).toBe(false)
    expect(heroHealth(state, 1)).toBe(22) // 4 twice
  })

  it('stops a frozen minion attacking', () => {
    const state = testGame()
    const mine = put(state, 0, 'neu_cangaceiro')
    findMinion(state, mine)!.frozen = true
    expect(canAttack(state, mine)).toBe(false)
  })

  it('stops a 0-Attack minion attacking', () => {
    const state = testGame()
    const mine = put(state, 0, 'neu_cangaceiro')
    findMinion(state, mine)!.attack = 0
    expect(canAttack(state, mine)).toBe(false)
  })
})

describe('damage, shields and healing', () => {
  it('absorbs one hit with Benzido and then takes damage normally', () => {
    const state = testGame()
    const blessed = put(state, 1, 'neu_ex_voto') // 2/1 Benzido
    dealDamage(state, { kind: 'minion', uid: blessed }, 5)
    const survivor = findMinion(state, blessed)!
    expect(survivor.health).toBe(1)
    expect(hasKeyword(survivor, 'benzido')).toBe(false)
    dealDamage(state, { kind: 'minion', uid: blessed }, 1)
    expect(findMinion(state, blessed)).toBeUndefined()
  })

  it('adds Mandinga to spell damage but never to the hero power', () => {
    const state = testGame({ heroes: ['boitata', 'curupira'] })
    put(state, 0, 'boi_paje_das_chamas') // Mandinga +1
    const target = put(state, 1, 'neu_vaqueiro') // 2/3

    const spell = giveCard(state, 0, 'boi_labareda') // 3 damage
    playCard(state, 0, spell, { kind: 'minion', uid: target })
    expect(findMinion(state, target)).toBeUndefined() // 3 + 1 = 4 kills a 3-health body

    const other = put(state, 1, 'neu_vaqueiro')
    useHeroPower(state, 0, { kind: 'minion', uid: other })
    expect(findMinion(state, other)!.health).toBe(2) // exactly 1, unscaled
  })

  it('never heals past max health', () => {
    const state = testGame()
    const mine = put(state, 0, 'neu_velha_jurema') // 3/6
    dealDamage(state, { kind: 'minion', uid: mine }, 2)
    heal(state, { kind: 'minion', uid: mine }, 10)
    expect(findMinion(state, mine)!.health).toBe(6)
  })
})

describe('deathrattles and auras', () => {
  it('fires an Assombro when the minion dies', () => {
    const state = testGame()
    const soul = put(state, 0, 'neu_alma_penada')
    destroy(state, soul)
    expect(state.players[0].board).toHaveLength(1)
    expect(state.players[0].board[0].defId).toBe('tok_alma')
  })

  it('applies and removes an attack aura', () => {
    const state = testGame()
    const grunt = put(state, 0, 'neu_curumim') // 2/1
    expect(effectiveAttack(state, findMinion(state, grunt)!)).toBe(2)

    const bard = put(state, 0, 'neu_sanfoneiro') // others +1 Attack
    expect(effectiveAttack(state, findMinion(state, grunt)!)).toBe(3)
    expect(effectiveAttack(state, findMinion(state, bard)!)).toBe(2) // not itself

    destroy(state, bard)
    expect(effectiveAttack(state, findMinion(state, grunt)!)).toBe(2)
  })

  it('Quebranto strips keywords, buffs and the Assombro', () => {
    const state = testGame()
    const wolf = put(state, 0, 'neu_lobisomem') // 3/3, Assombro summons Uivo
    const pump = giveCard(state, 0, 'cur_raiz_profunda') // +2/+2
    playCard(state, 0, pump, { kind: 'minion', uid: wolf })
    expect(findMinion(state, wolf)!.attack).toBe(5)

    quebranto(state, wolf)
    const silenced = findMinion(state, wolf)!
    expect(silenced.attack).toBe(3)
    expect(silenced.maxHealth).toBe(3)

    destroy(state, wolf)
    expect(state.players[0].board).toHaveLength(0) // no Uivo
  })
})

describe('cards', () => {
  it('O Vintém grants a mana crystal for the turn', () => {
    const state = testGame({ mana: 2 })
    const coin = giveCard(state, 0, 'tok_vintem')
    playCard(state, 0, coin)
    expect(state.players[0].mana).toBe(3)
  })

  it('Saci Pererê flips a fresh Omen', () => {
    const state = testGame({ omen: 'omen_seca' })
    state.omenDeck = ['omen_lua_de_sangue']
    const saci = giveCard(state, 0, 'neu_saci')
    playCard(state, 0, saci)
    expect(state.activeOmen).toBe('omen_lua_de_sangue')
    expect(state.omenDiscard).toContain('omen_seca')
  })

  it('Iara only steals a small minion, and it arrives sick', () => {
    const state = testGame()
    const small = put(state, 1, 'neu_vaqueiro') // 2 Attack
    const iara = giveCard(state, 0, 'neu_iara')
    playCard(state, 0, iara, { kind: 'minion', uid: small })
    expect(findMinion(state, small)!.owner).toBe(0)
    expect(canAttack(state, small)).toBe(false)

    const big = put(state, 1, 'neu_cangaceiro') // 4 Attack
    const iara2 = giveCard(state, 0, 'neu_iara')
    playCard(state, 0, iara2, { kind: 'minion', uid: big })
    expect(findMinion(state, big)!.owner).toBe(1)
  })

  it('Sucuri only destroys a minion with 2 or less Attack', () => {
    const state = testGame()
    const big = put(state, 1, 'neu_cangaceiro') // 4/4
    const snake = giveCard(state, 0, 'cur_sucuri')
    playCard(state, 0, snake, { kind: 'minion', uid: big })
    expect(findMinion(state, big)).toBeDefined()
  })

  it('Boi-Bumbá hands Guarda to the rest of the board', () => {
    const state = testGame()
    const grunt = put(state, 0, 'neu_curumim')
    const boi = giveCard(state, 0, 'cur_boi_bumba')
    playCard(state, 0, boi)
    expect(hasKeyword(findMinion(state, grunt)!, 'guarda')).toBe(true)
  })

  it('Mula-sem-Cabeça burns its own hero on death', () => {
    const state = testGame()
    const mula = put(state, 0, 'neu_mula_sem_cabeca')
    destroy(state, mula)
    expect(heroHealth(state, 0)).toBe(27)
  })
})

describe('hero powers', () => {
  it('Broto summons a Muda once per turn', () => {
    const state = testGame({ heroes: ['curupira', 'boitata'], mana: 4 })
    expect(useHeroPower(state, 0)).toBe(true)
    expect(state.players[0].board[0].defId).toBe('tok_muda')
    expect(state.players[0].mana).toBe(2)
    expect(useHeroPower(state, 0)).toBe(false)
  })

  it('Brasa needs a target and deals 1', () => {
    const state = testGame({ heroes: ['boitata', 'curupira'], mana: 4 })
    expect(useHeroPower(state, 0)).toBe(false) // no target
    expect(useHeroPower(state, 0, { kind: 'hero', player: 1 })).toBe(true)
    expect(heroHealth(state, 1)).toBe(29)
  })
})

describe('win conditions', () => {
  it('ends the game when a hero hits zero', () => {
    const state = testGame()
    state.players[1].hero.health = 3
    const killer = put(state, 0, 'neu_cangaceiro') // 4 Attack
    attack(state, killer, { kind: 'hero', player: 1 })
    expect(state.phase).toBe('over')
    expect(state.winner).toBe(0)
  })

  it('calls a draw when one effect kills both heroes', () => {
    const state = testGame({ omen: 'omen_festa_junina' })
    state.omenDeck = ['omen_seca']
    state.players[0].hero.health = 1
    state.players[1].hero.health = 1
    endTurn(state) // Festa Junina burns both heroes as one event
    expect(state.phase).toBe('over')
    expect(state.winner).toBe('draw')
  })

  it('awards the win when damage lands in sequence, not simultaneously', () => {
    const state = testGame()
    state.players[0].hero.health = 1
    state.players[1].hero.health = 1
    dealDamage(state, { kind: 'hero', player: 0 }, 1)
    dealDamage(state, { kind: 'hero', player: 1 }, 1)
    expect(state.winner).toBe(1)
  })
})

describe('cost modifiers', () => {
  it('reports the plain cost with no Omen active', () => {
    const state = testGame()
    const uid = giveCard(state, 0, 'neu_capelobo')
    const card = state.players[0].hand.find((c) => c.uid === uid)!
    expect(cardCost(state, 0, card)).toBe(3)
  })
})
