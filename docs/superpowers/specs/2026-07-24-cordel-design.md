# CORDEL — *Guerra dos Encantados*

**Date:** 2026-07-24
**Status:** approved, in implementation
**Location:** `~/Developer/Games/cordel`

A Hearthstone-classic card game with an entirely new card set, a new visual
language, and one new mechanic. The rules are deliberately unchanged — the
familiar game is the reason it's fun. Everything else is new.

## 1. Concept

Named for *literatura de cordel*, the woodcut chapbooks that hang on strings at
Brazilian markets. That printing tradition is the art direction: newsprint
parchment, hand-cut ink blocks, vivid dye accents.

The set is drawn from Brazilian folklore — Curupira, Boitatá, Saci, Iara, Cuca,
Mula-sem-Cabeça, Mapinguari, Boto.

## 2. Rules (unchanged from Hearthstone classic)

- Heroes at 30 HP. First to 0 loses; simultaneous 0 is a draw.
- Mana: gain 1 crystal at the start of your turn, cap 10, refill each turn.
- Board: 7 minion slots per side. Summons past 7 fizzle.
- Hand: 10 cards. Draws past 10 are burned (revealed and discarded).
- Opening: first player draws 3, second draws 4 plus **O Vintém** (the Coin —
  0-cost spell, +1 mana this turn only). Mulligan: replace any subset once
  before the game starts.
- Fatigue: drawing from an empty deck deals 1, 2, 3… damage to your own hero.
- Summoning sickness: minions can't attack the turn they're played unless they
  have **Ímpeto**.
- Attacks: one per turn (two with **Redemoinho**). Attacker deals its Attack to
  the target and takes the target's Attack simultaneously. 0-Attack minions
  can't attack.
- Hero power: 2 mana, once per turn.
- Deaths resolve in a sweep after any damage or destroy, in play order, and
  repeat until stable.

### Keyword renames (identical mechanics, new names)

| Hearthstone | CORDEL | Behaviour |
|---|---|---|
| Battlecry | **Grito** | Triggers when played from hand |
| Deathrattle | **Assombro** | Triggers when the minion dies |
| Taunt | **Guarda** | Enemies must attack this minion |
| Divine Shield | **Benzido** | Ignores the next instance of damage |
| Charge | **Ímpeto** | Can attack the turn it's played |
| Freeze | **Enfeitiçado** | Can't attack next turn |
| Windfury | **Redemoinho** | Attacks twice per turn |
| Stealth | **Camuflado** | Untargetable by enemies until it attacks |
| Silence | **Quebranto** | Strips text, keywords, auras, buffs |
| Spell Damage | **Mandinga** | Adds to spell damage only, never hero power |

## 3. New mechanic — Agouros (Omens)

At the start of **every** turn, one card flips face-up from the shared Omen deck
in the centre of the board. It governs that turn only, for both players, then
discards. 12 Omens, shuffled per game with a seeded RNG.

This is the whole randomness thesis: the rules never change, but the puzzle
re-rolls every turn.

| Omen | Effect (that turn) |
|---|---|
| Lua de Sangue | All minions have +1 Attack |
| Cheia | Gritos trigger twice |
| Mandinga Velha | Assombros trigger twice |
| Mata Fechada | Minions can't attack heroes |
| Festa Junina | Each hero takes 1 damage at end of turn |
| Neblina | Minions with 1 or less Attack can't be targeted |
| Vento Sul | The active player's first spell costs (1) less |
| Seca | Healing is halved, rounded down |
| Enchente | Each player draws an extra card at turn start |
| Cio da Terra | Minions summoned this turn get +0/+1 |
| Zumbido | At end of turn, deal 1 damage to a random enemy minion |
| Quaresma | Minions cost (1) more |

Implementation: an `OmenDef` exposes optional query hooks (`attackBonus`,
`gritoMultiplier`, `assombroMultiplier`, `canAttackHero`, `costDelta`,
`isTargetable`, `onTurnEnd`, `drawBonus`, `healMultiplier`). The rules consult
`activeOmen?.hook ?? default`. No omen mutates the rules engine.

## 4. Heroes

**🌿 Curupira, o Guardião de Pés Virados** — board control, nature ramp,
favourable trades, Guarda walls.
Hero power *Broto* (2): summon a 1/1 Muda.

**🔥 Boitatá, a Serpente de Fogo** — burn, reach, direct damage, tempo.
Hero power *Brasa* (2): deal 1 damage to any target.

## 5. Card set (~66 + 12 Omens)

- 20 Curupira, 20 Boitatá, 26 neutral.
- Rarity mix per class: ~10 common, ~6 rare, ~3 epic, ~1 legendary.
- Neutral legendaries: Saci Pererê, Iara, Mula-sem-Cabeça, Cuca, Boto Cor-de-Rosa,
  Mapinguari.
- No weapons and no secrets in v1 — neither hero needs them, and both add UI
  surface for no gain. Both are additive later.

## 6. Architecture

```
src/engine/          pure TypeScript, zero DOM, zero React
  types.ts           GameState, CardInstance, Minion, PlayerState, GameEvent
  rng.ts             mulberry32 seeded PRNG carried inside GameState
  registry.ts        id → CardDef lookup
  state.ts           createGame, cloneState
  rules.ts           playCard, attack, heroPower, endTurn, damage, heal,
                     summon, death sweep, fatigue, legality queries
  omens.ts           OmenDef list + hook resolution
  ai.ts              greedy 1-ply search
  cards/             curupira.ts, boitata.ts, neutral.ts, index.ts
src/ui/              React view layer, reads state, dispatches engine calls
```

**Critical constraint: `GameState` is pure data.** Card behaviour lives in the
def registry keyed by `defId`; instances hold only ids, stats, and flags. This
makes the state `structuredClone`-able, which the AI's search and the test suite
both depend on, and makes replays possible from a seed.

**Events for animation.** Engine calls append to `state.events` (`damage`,
`death`, `summon`, `attack`, `omenFlip`, `draw`, `burn`, `fatigue`). The UI
drains the queue to drive floating numbers, ink splats, and the log. The engine
never knows the UI exists.

**Effects are functions, not a DSL.** A card's `grito`/`assombro`/`play` is
`(state, ctx) => void` using engine helpers (`dealDamage`, `summon`, `buff`,
`draw`). Building an effect interpreter for 66 cards would be over-engineering.

## 7. AI

Greedy 1-ply: enumerate legal actions (play card ± target, hero power, each
attack), clone the state, apply, score, take the best, repeat until no action
improves the score. Heuristic: hero HP differential, board Attack+Health
differential, cards in hand, Guarda presence, and an explicit lethal check that
respects Guarda. Good enough to lose to fairly and to punish bad boards.

## 8. Visual design

- Palette: parchment `#F2E8D5`, ink `#17120E`, cochineal `#C4342B`, mata green
  `#1F7A4C`, ochre `#E2A733`, indigo `#2A3D8F`.
- Type: wood-type slab display for names and costs, a warm serif for rules text.
- Frames: printed-block borders with ornamental corner cuts, halftone paper
  grain overlay, per-hero frame colour, gold ribbon and ornament on legendaries.
- Motion: 3D tilt and lift on hand hover, arc-to-board on play, lunge on attack,
  ink-splatter damage numbers, paper-burn crumple on death, `rotateY` flip on
  the Omen.
- Art ships last. Cards render with procedural woodcut sigil panels first, so
  the game is fully playable before a single image is generated; ~80
  nano-banana illustrations (66 cards, 12 omens, 2 hero portraits) drop in over
  the top from one style-locked prompt spine.

## 9. Testing

vitest over the engine only: mana and cost legality, board cap, hand cap burn,
fatigue ramp, Guarda enforcement, Camuflado targeting, Benzido absorption,
Redemoinho double attack, Assombro chains and multiplier, each Omen hook, and
that every AI-chosen action is legal across many seeded games.

## 10. Out of scope for v1

Deckbuilder and collection, online multiplayer, sound, weapons, secrets,
additional heroes, persistence. Each is additive on top of the engine boundary.
