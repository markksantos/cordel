import type { HeroId } from './types'

export interface HeroDef {
  id: HeroId
  name: string
  title: string
  powerName: string
  powerText: string
  /** Deck this hero plays in v1 — one curated 30-card list each. */
  deck: [string, number][]
}

export const HEROES: Record<HeroId, HeroDef> = {
  curupira: {
    id: 'curupira',
    name: 'Curupira',
    title: 'o Guardião de Pés Virados',
    powerName: 'Broto',
    powerText: 'Invoque uma Muda 1/1.',
    deck: [
      ['cur_pegada_virada', 2],
      ['cur_muda_teimosa', 2],
      ['cur_broto_espinho', 2],
      ['cur_cipo_enrolado', 2],
      ['cur_tatu_bola', 2],
      ['cur_saracura', 2],
      ['cur_raiz_profunda', 2],
      ['cur_jabuti_anciao', 2],
      ['cur_mandioca_brava', 2],
      ['cur_roda_de_capoeira', 1],
      ['cur_ipe_florido', 1],
      ['cur_mata_virgem', 1],
      ['cur_boi_bumba', 1],
      ['cur_tamandua', 1],
      ['cur_anhanga', 1],
      ['neu_vaqueiro', 1],
      ['neu_sanfoneiro', 1],
      ['neu_rezadeira', 1],
      ['neu_velha_jurema', 1],
      ['neu_saci', 1],
      ['neu_boto', 1],
    ],
  },
  boitata: {
    id: 'boitata',
    name: 'Boitatá',
    title: 'a Serpente de Fogo',
    powerName: 'Brasa',
    powerText: 'Cause 1 de dano.',
    deck: [
      ['boi_faisca', 2],
      ['boi_lamparina', 2],
      ['boi_labareda', 2],
      ['boi_ascua', 2],
      ['boi_fogo_fatuo', 2],
      ['boi_paje_das_chamas', 2],
      ['boi_cobra_coral', 2],
      ['boi_chuva_de_brasa', 2],
      ['boi_serpente_de_brasa', 2],
      ['boi_bola_de_fogo', 2],
      ['boi_fumaca_densa', 1],
      ['boi_carranca', 1],
      ['boi_labarada_viva', 1],
      ['boi_boca_do_vulcao', 1],
      ['boi_fogo_selvagem', 1],
      ['boi_cabeca_de_cuia', 1],
      ['neu_curumim', 1],
      ['neu_ex_voto', 1],
      ['neu_carcara', 1],
      ['neu_cuca', 1],
    ],
  },
}

export function deckList(heroId: HeroId): string[] {
  const out: string[] = []
  for (const [defId, count] of HEROES[heroId].deck) {
    for (let i = 0; i < count; i++) out.push(defId)
  }
  return out
}
