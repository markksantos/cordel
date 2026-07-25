import { Card } from './Card'
import { Sigil } from './Sigil'
import { HEROES } from '../engine/heroes'
import { getDef } from '../engine/registry'
import { HUMAN, type useGame } from './useGame'
import type { GameState, HeroId } from '../engine/types'

type Game = ReturnType<typeof useGame>

const ROLES: Record<HeroId, { role: string; note: string }> = {
  curupira: {
    role: 'Mata · controle',
    note: 'Muros de Guarda, trocas favoráveis e um tabuleiro que só cresce.',
  },
  boitata: {
    role: 'Fogo · alcance',
    note: 'Queima o tabuleiro e o herói. Se o jogo demora, você perde.',
  },
}

const SEXTILHA = `No fundo da mata fechada,
por uma estreita vereda,
duas forças se encontraram:
a raiz e a labareda.
Quem tirar o bom agouro
vira o jogo e leva a moeda.`

export function TitleScreen({ onStart }: { onStart: (hero: HeroId) => void }) {
  return (
    <div className="screen">
      <div className="cover corners">
        <div className="cover__eyebrow">
          <span className="eyebrow">Folheto nº 1</span>
          <span className="eyebrow">Mata &amp; Fogo</span>
          <span className="eyebrow">Um contra um</span>
        </div>
        <h1 className="cover__title">CORDEL</h1>
        <p className="cover__subtitle">Guerra dos Encantados</p>
        <div className="cover__block">
          <Sigil seed={777} tone="var(--cochineal)" />
        </div>
        <p className="sextilha">{SEXTILHA}</p>
        <div className="picker">
          {(Object.keys(HEROES) as HeroId[]).map((id) => (
            <button type="button" className="pick corners" key={id} onClick={() => onStart(id)}>
              <span className="pick__medal">
                <Sigil
                  seed={id === 'curupira' ? 201 : 202}
                  tone={id === 'curupira' ? 'var(--mata)' : 'var(--cochineal)'}
                />
              </span>
              <span>
                <span className="pick__name">{HEROES[id].name}</span>
                <span className="pick__role">{ROLES[id].role}</span>
                <p className="pick__note">{ROLES[id].note}</p>
                <p className="pick__power">
                  <b>{HEROES[id].powerName}</b> (2) — {HEROES[id].powerText}
                </p>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export function MulliganScreen({ game, state }: { game: Game; state: GameState }) {
  const hand = state.players[HUMAN].hand
  const outCount = game.mulliganPicks.size

  return (
    <div className="screen">
      <div className="mulligan">
        <h1 className="mulligan__title">Abra a mão</h1>
        <p className="mulligan__note">
          Marque o que não serve. O que for marcado volta ao baralho e você compra o mesmo
          tanto.
        </p>
        <div className="mulligan__hand">
          {hand.map((card) => {
            const def = getDef(card.defId)
            const out = game.mulliganPicks.has(card.uid)
            const coin = def.id === 'tok_vintem'
            return (
              <button
                type="button"
                className="mull"
                data-out={out}
                key={card.uid}
                onClick={() => !coin && game.toggleMulligan(card.uid)}
                aria-pressed={out}
                title={coin ? 'O Vintém fica na mão' : undefined}
              >
                <Card def={def} cost={def.cost} interactive={false} />
              </button>
            )
          })}
        </div>
        <button type="button" className="big-button" onClick={game.confirmMulligan}>
          {outCount === 0 ? 'Ficar com esta mão' : `Trocar ${outCount} e começar`}
        </button>
      </div>
    </div>
  )
}

export function ResultScreen({
  state,
  onAgain,
}: {
  state: GameState
  onAgain: () => void
}) {
  const outcome = state.winner === HUMAN ? 'win' : state.winner === 'draw' ? 'draw' : 'loss'
  const verdict = outcome === 'win' ? 'Vitória' : outcome === 'draw' ? 'Empate' : 'Derrota'
  const line =
    outcome === 'win'
      ? 'A mata guardou o seu nome. O folheto termina aqui.'
      : outcome === 'draw'
        ? 'Os dois caíram no mesmo agouro. Ninguém leva a moeda.'
        : 'O agouro não veio. Feche o folheto e comece outro.'

  return (
    <div className="screen">
      <div className="cover corners">
        <div className="cover__eyebrow">
          <span className="eyebrow">Última folha</span>
          <span className="eyebrow">Turno {state.turn}</span>
        </div>
        <h1 className="result__verdict" data-outcome={outcome}>
          {verdict}
        </h1>
        <p className="result__line">{line}</p>
        <div className="cover__block">
          <Sigil seed={outcome === 'win' ? 313 : 404} tone="var(--ochre)" />
        </div>
        <button type="button" className="big-button" onClick={onAgain}>
          Jogar outra
        </button>
      </div>
    </div>
  )
}
