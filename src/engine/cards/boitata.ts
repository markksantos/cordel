import {
  dealDamage,
  draw,
  enemyBoard,
  findMinion,
  other,
  randomEnemyTarget,
  splitDamage,
} from '../rules'
import type { CardDef } from '../types'

// 🔥 Boitatá — burn, reach, direct damage, tempo.
export const BOITATA_CARDS: CardDef[] = [
  {
    id: 'boi_faisca',
    name: 'Faísca',
    cost: 1,
    type: 'spell',
    faction: 'boitata',
    rarity: 'common',
    text: 'Cause 1 de dano. Compre uma carta.',
    sigil: 31,
    target: 'any',
    play: (state, ctx) => {
      if (ctx.target) dealDamage(state, ctx.target, 1, { spell: true, caster: ctx.owner })
      draw(state, ctx.owner, 1)
    },
  },
  {
    id: 'boi_lamparina',
    name: 'Lamparina',
    cost: 1,
    type: 'minion',
    faction: 'boitata',
    rarity: 'common',
    text: '',
    sigil: 32,
    attack: 2,
    health: 1,
  },
  {
    id: 'boi_labareda',
    name: 'Labareda',
    cost: 2,
    type: 'spell',
    faction: 'boitata',
    rarity: 'common',
    text: 'Cause 3 de dano a um lacaio.',
    sigil: 33,
    target: 'anyMinion',
    play: (state, ctx) => {
      if (ctx.target) dealDamage(state, ctx.target, 3, { spell: true, caster: ctx.owner })
    },
  },
  {
    id: 'boi_ascua',
    name: 'Áscua',
    cost: 2,
    type: 'spell',
    faction: 'boitata',
    rarity: 'rare',
    text: 'Cause 2 de dano a um lacaio. Se ele morrer, compre uma carta.',
    sigil: 34,
    target: 'anyMinion',
    play: (state, ctx) => {
      if (ctx.target?.kind !== 'minion') return
      const uid = ctx.target.uid
      dealDamage(state, ctx.target, 2, { spell: true, caster: ctx.owner })
      if (!findMinion(state, uid)) draw(state, ctx.owner, 1)
    },
  },
  {
    id: 'boi_fogo_fatuo',
    name: 'Fogo-Fátuo',
    cost: 2,
    type: 'minion',
    faction: 'boitata',
    rarity: 'common',
    text: '[Assombro] Cause 2 de dano a um inimigo aleatório.',
    flavor: 'A luz que dança no campo não quer ser seguida.',
    sigil: 35,
    attack: 1,
    health: 1,
    assombro: (state, ctx) => {
      dealDamage(state, randomEnemyTarget(state, ctx.owner), 2)
    },
  },
  {
    id: 'boi_paje_das_chamas',
    name: 'Pajé das Chamas',
    cost: 2,
    type: 'minion',
    faction: 'boitata',
    rarity: 'common',
    text: '[Mandinga +1]',
    sigil: 36,
    attack: 2,
    health: 2,
    mandinga: 1,
  },
  {
    id: 'boi_cobra_coral',
    name: 'Cobra-Coral',
    cost: 2,
    type: 'minion',
    faction: 'boitata',
    rarity: 'common',
    text: '[Ímpeto]',
    sigil: 37,
    attack: 2,
    health: 1,
    keywords: ['impeto'],
  },
  {
    id: 'boi_chuva_de_brasa',
    name: 'Chuva de Brasa',
    cost: 3,
    type: 'spell',
    faction: 'boitata',
    rarity: 'common',
    text: 'Cause 1 de dano a todos os lacaios inimigos. Compre uma carta.',
    sigil: 38,
    play: (state, ctx) => {
      for (const minion of [...enemyBoard(state, ctx.owner)]) {
        dealDamage(state, { kind: 'minion', uid: minion.uid }, 1, {
          spell: true,
          caster: ctx.owner,
        })
      }
      draw(state, ctx.owner, 1)
    },
  },
  {
    id: 'boi_serpente_de_brasa',
    name: 'Serpente de Brasa',
    cost: 3,
    type: 'minion',
    faction: 'boitata',
    rarity: 'common',
    text: '[Grito] Cause 1 de dano a um inimigo.',
    sigil: 39,
    attack: 3,
    health: 2,
    target: 'enemy',
    targetOptional: true,
    grito: (state, ctx) => {
      if (ctx.target) dealDamage(state, ctx.target, 1)
    },
  },
  {
    id: 'boi_fumaca_densa',
    name: 'Fumaça Densa',
    cost: 3,
    type: 'minion',
    faction: 'boitata',
    rarity: 'rare',
    text: '[Mandinga +1]',
    sigil: 40,
    attack: 2,
    health: 4,
    mandinga: 1,
  },
  {
    id: 'boi_bola_de_fogo',
    name: 'Bola de Fogo',
    cost: 4,
    type: 'spell',
    faction: 'boitata',
    rarity: 'common',
    text: 'Cause 6 de dano.',
    sigil: 41,
    target: 'any',
    play: (state, ctx) => {
      if (ctx.target) dealDamage(state, ctx.target, 6, { spell: true, caster: ctx.owner })
    },
  },
  {
    id: 'boi_carranca',
    name: 'Carranca',
    cost: 4,
    type: 'minion',
    faction: 'boitata',
    rarity: 'common',
    text: '',
    flavor: 'Talhada na proa pra espantar o que vem do fundo.',
    sigil: 42,
    attack: 5,
    health: 4,
  },
  {
    id: 'boi_labarada_viva',
    name: 'Labarada Viva',
    cost: 4,
    type: 'minion',
    faction: 'boitata',
    rarity: 'common',
    text: '[Grito] Cause 2 de dano a um lacaio inimigo.',
    sigil: 43,
    attack: 4,
    health: 3,
    target: 'enemyMinion',
    targetOptional: true,
    grito: (state, ctx) => {
      if (ctx.target) dealDamage(state, ctx.target, 2)
    },
  },
  {
    id: 'boi_cinza_quente',
    name: 'Cinza Quente',
    cost: 5,
    type: 'minion',
    faction: 'boitata',
    rarity: 'rare',
    text: '[Redemoinho]',
    sigil: 44,
    attack: 3,
    health: 3,
    keywords: ['redemoinho'],
  },
  {
    id: 'boi_boca_do_vulcao',
    name: 'Boca do Vulcão',
    cost: 5,
    type: 'minion',
    faction: 'boitata',
    rarity: 'rare',
    text: '[Grito] Cause 3 de dano distribuídos aleatoriamente entre os inimigos.',
    sigil: 45,
    attack: 4,
    health: 4,
    grito: (state, ctx) => {
      splitDamage(state, ctx.owner, 3, 'all')
    },
  },
  {
    id: 'boi_fogo_selvagem',
    name: 'Fogo Selvagem',
    cost: 5,
    type: 'spell',
    faction: 'boitata',
    rarity: 'epic',
    text: 'Cause 4 de dano distribuídos aleatoriamente entre os inimigos.',
    flavor: 'O vento escolhe a direção. Você só acende.',
    sigil: 46,
    play: (state, ctx) => {
      splitDamage(state, ctx.owner, 4, 'all')
    },
  },
  {
    id: 'boi_cabeca_de_cuia',
    name: 'Cabeça de Cuia',
    cost: 6,
    type: 'minion',
    faction: 'boitata',
    rarity: 'legendary',
    text: '[Grito] Cause 5 de dano distribuídos aleatoriamente entre os lacaios inimigos.',
    flavor: 'Sete virgens de nome Maria. Ele ainda conta.',
    sigil: 47,
    attack: 5,
    health: 5,
    grito: (state, ctx) => {
      splitDamage(state, ctx.owner, 5, 'minions')
    },
  },
  {
    id: 'boi_queimada',
    name: 'Queimada',
    cost: 6,
    type: 'minion',
    faction: 'boitata',
    rarity: 'common',
    text: '[Grito] Cause 2 de dano ao herói inimigo.',
    sigil: 48,
    attack: 6,
    health: 5,
    grito: (state, ctx) => {
      dealDamage(state, { kind: 'hero', player: other(ctx.owner) }, 2)
    },
  },
  {
    id: 'boi_estouro_da_boiada',
    name: 'Estouro da Boiada',
    cost: 7,
    type: 'spell',
    faction: 'boitata',
    rarity: 'epic',
    text: 'Cause 4 de dano a todos os lacaios inimigos.',
    sigil: 49,
    play: (state, ctx) => {
      for (const minion of [...enemyBoard(state, ctx.owner)]) {
        dealDamage(state, { kind: 'minion', uid: minion.uid }, 4, {
          spell: true,
          caster: ctx.owner,
        })
      }
    },
  },
  {
    id: 'boi_pirofagia',
    name: 'Pirofagia',
    cost: 8,
    type: 'spell',
    faction: 'boitata',
    rarity: 'epic',
    text: 'Cause 9 de dano.',
    flavor: 'Engole o fogo. Devolve pior.',
    sigil: 50,
    target: 'any',
    play: (state, ctx) => {
      if (ctx.target) dealDamage(state, ctx.target, 9, { spell: true, caster: ctx.owner })
    },
  },
]
