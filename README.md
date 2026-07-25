<div align="center">

# 📜 CORDEL

**Hearthstone's classic rules, an all-new 66-card set cut from Brazilian folklore, and a shared omen that flips every single turn and rewrites the one you're playing**

[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![React](https://img.shields.io/badge/React_19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev)
[![Tests](https://img.shields.io/badge/Tests-62_passing-2F6B3A?style=for-the-badge)](#-how-it-works)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

[Features](#-features) · [The Agouros](#-the-agouros) · [The Cards](#-the-cards) · [Getting Started](#-getting-started) · [How It Works](#-how-it-works) · [Tech Stack](#%EF%B8%8F-tech-stack)

</div>

---

<div align="center">

![Turn 14 — Cio da Terra hanging from the string, a Boto Cor-de-Rosa on the board](docs/board.jpg)

</div>

---

The rules here are Hearthstone's classic rules, copied on purpose and not
improved: thirty life, ten mana crystals, seven board slots, a mulligan and a
coin, taunts and deathrattles and divine shields, summoning sickness, fatigue.
That game works. Rebuilding it badly to prove a point would only make something
worse. Everything on top of it is new — every card, every name, every line of
art, and one mechanic that changes what a turn even is.

That mechanic is the **Agouro**. At the start of every turn a chapbook page
flips face-up on a string strung across the middle of the board, and it governs
that turn for both players before it discards. Blood moon: every minion gets +1
Attack. Flood: battlecries fire twice. Closed forest: nobody may touch a hero
this turn. You do not get to plan around it, because it re-rolls before you draw
— you get to *react* to it, twelve of them shuffled fresh each game. The board
you spent four turns building is a different board depending on which page comes
up, and the hand you were holding for next turn is sometimes the wrong hand
by the time next turn arrives.

The set is drawn from Brazilian folklore — Curupira with his backwards feet,
Boitatá the fire serpent, Saci, Iara, Cuca, Mula-sem-Cabeça, Mapinguari — and
the whole interface is a *folheto de cordel*: the woodcut chapbooks that hang
from string at Brazilian markets. Newsprint parchment, wood type, dye colours
printed slightly off-register from the ink, and a real sextilha on the cover.
Every illustration is a xilogravura woodcut generated from one locked prompt
spine so ~86 separate images read as one printed set.

## ✨ Features

- **Classic rules, unchanged** — 30 life, 1→10 mana, 7 board slots, 10-card hand, mulligan, O Vintém (the coin), fatigue, summoning sickness, simultaneous combat damage
- **Agouros** — a shared omen flips at the start of every turn and rules it for both players; 12 in the deck, reshuffled when exhausted
- **66 collectible cards** across two heroes and a neutral pool, plus 6 tokens — 20 Curupira, 20 Boitatá, 26 neutral, 6 of them legendaries
- **Two heroes, opposed archetypes** — Curupira holds the board with Guarda walls and favourable trades; Boitatá burns it and reaches the hero
- **Renamed keyword set** — Grito, Assombro, Guarda, Benzido, Ímpeto, Redemoinho, Camuflado, Quebranto, Mandinga: identical mechanics, new language
- **Click-to-aim targeting** — a dashed printer's rule from the source to the cursor, legal targets pulsing, Esc to cancel or to decline an optional Grito
- **Cordel presentation** — off-register misprint per card, ink-splat damage, paper-grain everything, the Agouro swinging in on its clothespin
- **Seeded and reproducible** — the RNG cursor lives in the game state, so any game replays exactly from its seed
- **Balance held by a test** — 60 AI-vs-AI games run in CI-time and fail the suite if either hero runs away with it

## 🌗 The Agouros

Twelve pages, one per turn, both players affected.

| Agouro | That turn |
|--------|-----------|
| Lua de Sangue | Every minion has +1 Attack |
| Cheia | Gritos trigger twice |
| Mandinga Velha | Assombros trigger twice |
| Mata Fechada | Minions cannot attack heroes |
| Festa Junina | Each hero takes 1 damage at end of turn |
| Neblina | Minions with 1 or less Attack cannot be targeted |
| Vento Sul | Your first spell costs (1) less |
| Seca | All healing is halved |
| Enchente | Draw an extra card at turn start |
| Cio da Terra | Minions summoned this turn get +0/+1 |
| Zumbido | At end of turn, 1 damage to a random enemy minion |
| Quaresma | Minions cost (1) more |

Festa Junina is the one that produces draws: it hits both heroes as a single
event, so two heroes at 1 life die together and nobody takes the coin.

## 🎴 The Cards

**🌿 Curupira, o Guardião de Pés Virados** — board control. Hero power *Broto*
(2): summon a 1/1 Muda. Tatu-Bola behind a Guarda wall, Jabuti Ancião leaving a
sapling when it dies, Ipê Florido pushing the whole board, Anhangá deleting
whatever it points at.

**🔥 Boitatá, a Serpente de Fogo** — burn and reach. Hero power *Brasa* (2): 1
damage anywhere. Faísca cycling, Bola de Fogo for six, Fogo Selvagem scattering
four damage at random, Cabeça de Cuia arriving with five more.

Six neutral legendaries, and the one that matters most to the mechanic is
**Saci Pererê** — Grito: flip a new Agouro. Three mana to throw out the turn's
rules and roll again.

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- [npm](https://www.npmjs.com/)

### Installation

```bash
git clone https://github.com/markksantos/cordel.git
cd cordel
npm install
npm run dev      # http://localhost:5353
```

```bash
npm test         # 62 engine tests, including the balance simulation
npm run build    # type-check + production build to dist/
```

The interface is in Portuguese, which is the point of it.

## 🔧 How It Works

### The engine knows nothing about the screen

`src/engine/` is pure TypeScript with no DOM and no React. The important
constraint is that **`GameState` is plain data** — no functions, no class
instances. Card behaviour lives in a registry keyed by `defId`, and instances
hold only ids, numbers and flags. That one rule buys three things: the AI can
`structuredClone` the whole game to search it, the test suite can build any
position by hand, and a game replays exactly from its seed.

### Deaths resolve in a sweep

Damage never removes a minion directly. It marks health and calls a sweep that
collects everything at zero, fires Assombros in play order, and repeats until
the board stops changing — which is what makes a deathrattle that kills another
minion resolve correctly instead of half-resolving.

### Simultaneity is explicit

A mutual kill has to be a draw, so effects that hit both heroes at once run
inside `simultaneously()`, which suppresses the game-over check until the whole
effect has landed. Without it, whichever hero the code happened to damage first
would lose.

### The AI is greedy on purpose

One ply: enumerate every legal action, clone the state, apply it, score the
result, keep the best improvement, repeat. It reads board presence, hero life,
cards in hand and lethal-through-Guarda. It plays Curupira better than it plays
Boitatá, because a one-ply search cannot plan a two-turn burn finish — which is
exactly why the balance test's bounds are wide of 50/50 and documented as such.

### Effects are functions, not a DSL

A card's Grito is `(state, ctx) => void` calling engine helpers. Building an
effect interpreter for 66 cards would have been more machinery than the cards
justify.

## 🛠️ Tech Stack

| What | How |
|------|-----|
| Engine | TypeScript, no dependencies, no DOM — pure-data state, registry-backed card behaviour |
| View | React 19, hand-written CSS, no UI framework |
| RNG | mulberry32 with the cursor stored in game state, so games are reproducible |
| Animation | CSS keyframes plus an event queue drained out of the engine for damage numbers and deaths |
| Layout | Fixed 1440×860 spread scaled to fit the window, the way a boxed game keeps its board |
| Art | Gemini 3.1 Flash Image (nano banana) xilogravura woodcuts from one locked prompt spine, centre-cropped and downsized by `scripts/process-art.sh` |
| Placeholder art | Seeded procedural woodcut SVG blocks, so the game is complete before the illustrations are |
| Tests | Vitest over the engine — rules, every Agouro, AI legality, and a 60-game balance simulation |
| Build | Vite |

Art is a work in progress: 17 of ~86 illustrations are in, and every card
without one renders a generated woodcut block instead. Subjects for the rest are
written down in `scripts/art-prompts.json`, so finishing the set is a matter of
running the spine over them.

<div align="center">

![The cover — Folheto nº 1, and the two heroes](docs/cover.jpg)

*Quem tirar o bom agouro vira o jogo e leva a moeda.*

</div>

## 📄 License

[MIT](LICENSE) © Mark Santos
