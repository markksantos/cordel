import { useState } from 'react'
import { Board } from './ui/Board'
import { MulliganScreen, ResultScreen, TitleScreen } from './ui/Screens'
import { useGame } from './ui/useGame'
import type { HeroId } from './engine/types'
import './ui/theme.css'
import './ui/card.css'
import './ui/board.css'
import './ui/screens.css'

export default function App() {
  const game = useGame()
  const [pickedHero, setPickedHero] = useState<HeroId | null>(null)

  const start = (hero: HeroId) => {
    setPickedHero(hero)
    game.newGame(hero, hero === 'curupira' ? 'boitata' : 'curupira')
  }

  const state = game.state
  if (!state || !pickedHero) return <TitleScreen onStart={start} />
  if (state.phase === 'mulligan') return <MulliganScreen game={game} state={state} />
  if (state.phase === 'over')
    return <ResultScreen state={state} onAgain={() => setPickedHero(null)} />
  return <Board game={game} />
}
