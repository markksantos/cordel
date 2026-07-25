import {
  buff,
  dealDamage,
  destroy,
  draw,
  effectiveAttack,
  enemyBoard,
  findMinion,
  freeze,
  grantKeyword,
  hasKeyword,
  quebranto,
  summon,
} from '../rules'
import type { CardDef } from '../types'

// 🌿 Curupira — board control, nature ramp, Guarda walls, favourable trades.
export const CURUPIRA_CARDS: CardDef[] = [
  {
    id: 'cur_pegada_virada',
    name: 'Pegada Virada',
    cost: 1,
    type: 'spell',
    faction: 'curupira',
    rarity: 'common',
    text: 'Dê [Guarda] e +1/+1 a um lacaio amigo.',
    flavor: 'Os pés apontam pra trás. A trilha mente.',
    sigil: 1,
    target: 'friendlyMinion',
    play: (state, ctx) => {
      if (ctx.target?.kind !== 'minion') return
      buff(state, ctx.target.uid, 1, 1)
      grantKeyword(state, ctx.target.uid, 'guarda')
    },
  },
  {
    id: 'cur_muda_teimosa',
    name: 'Muda Teimosa',
    cost: 1,
    type: 'minion',
    faction: 'curupira',
    rarity: 'common',
    text: '[Guarda]',
    flavor: 'Arranca hoje, nasce amanhã.',
    sigil: 2,
    attack: 1,
    health: 2,
    keywords: ['guarda'],
  },
  {
    id: 'cur_broto_espinho',
    name: 'Broto de Espinho',
    cost: 2,
    type: 'minion',
    faction: 'curupira',
    rarity: 'common',
    text: '[Grito] Cause 1 de dano a um lacaio inimigo.',
    sigil: 3,
    attack: 2,
    health: 2,
    target: 'enemyMinion',
    targetOptional: true,
    grito: (state, ctx) => {
      if (ctx.target) dealDamage(state, ctx.target, 1)
    },
  },
  {
    id: 'cur_cipo_enrolado',
    name: 'Cipó Enrolado',
    cost: 2,
    type: 'spell',
    faction: 'curupira',
    rarity: 'common',
    text: 'Cause 1 de dano a um lacaio inimigo e o deixe [Enfeitiçado].',
    sigil: 4,
    target: 'enemyMinion',
    play: (state, ctx) => {
      if (!ctx.target) return
      freeze(state, ctx.target)
      dealDamage(state, ctx.target, 1, { spell: true, caster: ctx.owner })
    },
  },
  {
    id: 'cur_tatu_bola',
    name: 'Tatu-Bola',
    cost: 2,
    type: 'minion',
    faction: 'curupira',
    rarity: 'common',
    text: '[Guarda]',
    sigil: 5,
    attack: 1,
    health: 4,
    keywords: ['guarda'],
  },
  {
    id: 'cur_saracura',
    name: 'Saracura Vigia',
    cost: 3,
    type: 'minion',
    faction: 'curupira',
    rarity: 'rare',
    text: '[Grito] Se você tiver outro lacaio com [Guarda], compre uma carta.',
    sigil: 6,
    attack: 2,
    health: 3,
    grito: (state, ctx) => {
      const guards = state.players[ctx.owner].board.filter(
        (m) => m.uid !== ctx.selfUid && hasKeyword(m, 'guarda'),
      )
      if (guards.length > 0) draw(state, ctx.owner, 1)
    },
  },
  {
    id: 'cur_onca_pintada',
    name: 'Onça-Pintada',
    cost: 3,
    type: 'minion',
    faction: 'curupira',
    rarity: 'common',
    text: '',
    flavor: 'Ouviu o galho quebrar? Tarde demais.',
    sigil: 7,
    attack: 4,
    health: 2,
  },
  {
    id: 'cur_curupirinha',
    name: 'Curupirinha',
    cost: 3,
    type: 'minion',
    faction: 'curupira',
    rarity: 'rare',
    text: '[Camuflado]',
    sigil: 8,
    attack: 3,
    health: 2,
    keywords: ['camuflado'],
  },
  {
    id: 'cur_raiz_profunda',
    name: 'Raiz Profunda',
    cost: 3,
    type: 'spell',
    faction: 'curupira',
    rarity: 'common',
    text: 'Dê +2/+2 a um lacaio amigo. Se ele tiver [Guarda], compre uma carta.',
    sigil: 9,
    target: 'friendlyMinion',
    play: (state, ctx) => {
      if (ctx.target?.kind !== 'minion') return
      const minion = findMinion(state, ctx.target.uid)
      const guarded = minion ? hasKeyword(minion, 'guarda') : false
      buff(state, ctx.target.uid, 2, 2)
      if (guarded) draw(state, ctx.owner, 1)
    },
  },
  {
    id: 'cur_jabuti_anciao',
    name: 'Jabuti Ancião',
    cost: 4,
    type: 'minion',
    faction: 'curupira',
    rarity: 'rare',
    text: '[Guarda] [Assombro] Invoque uma Muda 1/1.',
    sigil: 10,
    attack: 2,
    health: 5,
    keywords: ['guarda'],
    assombro: (state, ctx) => {
      summon(state, ctx.owner, 'tok_muda')
    },
  },
  {
    id: 'cur_sucuri',
    name: 'Sucuri',
    cost: 4,
    type: 'minion',
    faction: 'curupira',
    rarity: 'rare',
    text: '[Grito] Destrua um lacaio inimigo com 2 ou menos de Ataque.',
    sigil: 11,
    attack: 4,
    health: 4,
    target: 'enemyMinion',
    targetOptional: true,
    grito: (state, ctx) => {
      if (ctx.target?.kind !== 'minion') return
      const victim = findMinion(state, ctx.target.uid)
      if (!victim) return
      if (effectiveAttack(state, victim) <= 2) destroy(state, victim.uid)
    },
  },
  {
    id: 'cur_mandioca_brava',
    name: 'Mandioca Brava',
    cost: 4,
    type: 'spell',
    faction: 'curupira',
    rarity: 'rare',
    text: 'Cause 2 de dano a todos os lacaios inimigos.',
    flavor: 'Crua, ela mata. Cozida, ela sustenta.',
    sigil: 12,
    play: (state, ctx) => {
      for (const minion of [...enemyBoard(state, ctx.owner)]) {
        dealDamage(state, { kind: 'minion', uid: minion.uid }, 2, {
          spell: true,
          caster: ctx.owner,
        })
      }
    },
  },
  {
    id: 'cur_roda_de_capoeira',
    name: 'Roda de Capoeira',
    cost: 3,
    type: 'spell',
    faction: 'curupira',
    rarity: 'common',
    text: 'Dê +1/+1 a todos os seus lacaios.',
    sigil: 13,
    play: (state, ctx) => {
      for (const minion of [...state.players[ctx.owner].board]) {
        buff(state, minion.uid, 1, 1)
      }
    },
  },
  {
    id: 'cur_mata_virgem',
    name: 'Mata Virgem',
    cost: 5,
    type: 'minion',
    faction: 'curupira',
    rarity: 'common',
    text: '[Guarda]',
    sigil: 14,
    attack: 4,
    health: 5,
    keywords: ['guarda'],
  },
  {
    id: 'cur_ipe_florido',
    name: 'Ipê Florido',
    cost: 5,
    type: 'minion',
    faction: 'curupira',
    rarity: 'epic',
    text: 'Seus outros lacaios têm +1 de Ataque.',
    flavor: 'Floresce amarelo antes da seca quebrar.',
    sigil: 15,
    attack: 4,
    health: 5,
    aura: { scope: 'friendlyOthers', attack: 1 },
  },
  {
    id: 'cur_ronco_da_mata',
    name: 'Ronco da Mata',
    cost: 6,
    type: 'spell',
    faction: 'curupira',
    rarity: 'rare',
    text: 'Invoque duas Coivaras 3/3.',
    sigil: 16,
    play: (state, ctx) => {
      summon(state, ctx.owner, 'tok_coivara')
      summon(state, ctx.owner, 'tok_coivara')
    },
  },
  {
    id: 'cur_boi_bumba',
    name: 'Boi-Bumbá',
    cost: 6,
    type: 'minion',
    faction: 'curupira',
    rarity: 'epic',
    text: '[Grito] Dê [Guarda] a todos os seus outros lacaios.',
    sigil: 17,
    attack: 6,
    health: 6,
    grito: (state, ctx) => {
      for (const minion of state.players[ctx.owner].board) {
        if (minion.uid !== ctx.selfUid) grantKeyword(state, minion.uid, 'guarda')
      }
    },
  },
  {
    id: 'cur_tamandua',
    name: 'Tamanduá-Bandeira',
    cost: 6,
    type: 'minion',
    faction: 'curupira',
    rarity: 'rare',
    text: '[Grito] Lance [Quebranto] em um lacaio inimigo.',
    sigil: 18,
    attack: 5,
    health: 6,
    target: 'enemyMinion',
    targetOptional: true,
    grito: (state, ctx) => {
      if (ctx.target?.kind === 'minion') quebranto(state, ctx.target.uid)
    },
  },
  {
    id: 'cur_anhanga',
    name: 'Anhangá',
    cost: 7,
    type: 'minion',
    faction: 'curupira',
    rarity: 'legendary',
    text: '[Grito] Destrua um lacaio inimigo.',
    flavor: 'Protetor da caça. Cobra o preço de cada tiro.',
    sigil: 19,
    attack: 5,
    health: 7,
    target: 'enemyMinion',
    targetOptional: true,
    grito: (state, ctx) => {
      if (ctx.target?.kind === 'minion') destroy(state, ctx.target.uid)
    },
  },
  {
    id: 'cur_mata_adentro',
    name: 'Mata Adentro',
    cost: 8,
    type: 'spell',
    faction: 'curupira',
    rarity: 'epic',
    text: 'Invoque três Coivaras 3/3.',
    sigil: 20,
    play: (state, ctx) => {
      summon(state, ctx.owner, 'tok_coivara')
      summon(state, ctx.owner, 'tok_coivara')
      summon(state, ctx.owner, 'tok_coivara')
    },
  },
]
