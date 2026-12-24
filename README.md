[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/A-z123580/botarena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/A-z123580/botarena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

# BotArena — a replayable duel arena for autonomous bots

Entry for [Build BotArena: a replayable duel arena for autonomous bots](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b) on make.fun.

Two bot strategies bid sealed on delivery orders. Watch a duel live, replay a loss
move by move from its seed, check the round-robin leaderboard, and compare two
versions of your own bot on identical tasks.

## How to open

Open **`game/index.html`** in desktop Chrome (double-click it, or drag it into a
Chrome window). That's it — the whole app is that one static file: no build step,
no server, no network requests.

To regenerate the entry outputs (game, screenshots, `dossier.json`) with Node 22+:

```bash
node main.ts                    # writes to /output
OUTPUT_DIR=./out node main.ts   # or choose the output directory
```

## The discipline: sealed-bid delivery orders

- A duel has exactly **30 delivery orders**. Each needs **1–5 capacity units** and
  pays at most **8–28 points** (the price ceiling).
- Each bot starts a leg with **24 capacity units**.
- On every order both bots see the order size, the price ceiling and their own
  remaining capacity. Each submits one hidden integer bid, or passes.
- A bid is valid only if it is **above the bot's cost** (3 points per capacity
  unit), **not above the ceiling**, and the bot has **enough capacity** left.
- The **lowest valid bid** wins. On equal bids a **fixed seat priority** decides:
  Seat 1 wins ties (the UI always says so when it happens).
- The winner spends the capacity and earns **bid − cost**.
- Every order sequence is played **twice with the seats swapped**, so the seat
  priority helps each bot once. Higher total score wins the duel; equal totals
  are a draw.

**Determinism:** the same seed and the same two bots always produce exactly the
same duel log. The Arena and Replay screens show the seed and a short hash of the
duel log; re-running a duel from its seed reproduces both.

## Screens

1. **Arena / live duel** — choose bot A, bot B and a seed; step forward/back,
   play and pause through all 60 orders (30 × 2 legs) with both bids, the winner,
   capacity left and running score visible. Future bids stay sealed.
2. **Replay** — open any finished duel from its seed (or from the leaderboard, or
   an imported log) and step through every order with a plain-words explanation of
   why it was won or lost, including tie-breaks and invalid bids.
3. **Leaderboard** — round-robin of all built-in bots: each pair, both seat
   orders, several seeds, with wins/draws/losses, league points (3 per win,
   1 per draw) and average score.
4. **Version comparison** — run version X and version Y (defaults: Taktik vs
   Taktik v2) against the same three opponents on the same seeds; see the score
   difference per opponent and the full list of orders where the result changed.
5. **Developer** — the bot interface, a sandbox to register your own bot and seat
   it in the Arena, and JSON export/import of a full duel log (the hash is
   recomputed and checked on import).

## Built-in bots

All deterministic; behaviour is fixed by the seed, never by the clock.

| Bot | Strategy |
| --- | --- |
| **Sprint** | Bids `cost + 1` whenever winnable — wins volume, earns 1 point a time, burns capacity fast. |
| **Marge** | Bids for margin (~2.2/unit, at least 4), passes thin orders, keeps capacity for rich ones. |
| **Taktik** (v1) | Adapts to remaining capacity and orders left: spends freely while capacity is plentiful, turns picky when scarce, dumps leftovers late. |
| **Taktik v2** | Version 2: margin-per-unit thresholds, prices in the Seat-1 tie priority, aggressive late spend-down. |
| **Zufall-fix** | Seeded pseudo-random: passes ~15%, otherwise bids uniformly in `(cost, ceiling]` via `state.rng()`. |

## The bot interface

A bot is a plain JavaScript object with a `bid(state)` function. It receives
exactly what it may see and returns an **integer bid** or **`null`** to pass:

```js
const myBot = {
  id: "my-bot",            // unique, stable
  name: "MyBot",
  tagline: "What it tries to do",
  bid(state) {
    // state.order       { index, size, ceiling }
    // state.size        capacity units needed (1–5)
    // state.ceiling     max payable points (8–28)
    // state.capacity    your units left (starts at 24)
    // state.cost        3 * size — a valid bid must beat it
    // state.ordersLeft  orders including this one (30…1)
    // state.leg         0 or 1 (seats swap in leg 1)
    // state.seat        0 = Seat 1 (wins ties), 1 = Seat 2
    // state.seed        duel seed (string)
    // state.rng()       deterministic random in [0, 1),
    //                   seeded per bot + leg + order
    if (state.capacity < state.size) return null;
    if (state.ceiling <= state.cost) return null;
    return state.cost + 2;
  }
};
```

Rules for bot authors:

- Return an integer `> state.cost` and `<= state.ceiling`, or `null`. Anything
  else is an invalid bid and cannot win (the replay explains why).
- Never call `Math.random()` or read the clock — use `state.rng()` so duels stay
  replayable from their seed.
- A bot sees only its own capacity, never the opponent's bid or capacity.

## How to add a bot

**Quick way (no files):** open the **Developer** screen, paste a `bid` function
body, give it a name and click **Register bot** — it is seated in the Arena
immediately and appears in every bot picker.

**Permanent way:** add an object like the one above to the `BOTS` array in the
engine section of `game/index.html` (between the `ENGINE_START` / `ENGINE_END`
markers), with a unique `id`. It then shows up in the Arena, Replay, version
comparison and — if it is among the first five — the leaderboard. `main.ts`
extracts the same engine to render screenshots, so screenshots and app can never
disagree about a duel.

## Duel log format

Export (Developer screen) produces JSON like:

```json
{
  "version": 1,
  "game": "botarena",
  "seed": "424242",
  "bots": ["sprint", "taktik"],
  "botNames": ["Sprint", "Taktik"],
  "orders": [{ "index": 0, "size": 3, "ceiling": 19 }],
  "legs": [{
    "leg": 0, "seats": ["sprint", "taktik"], "scores": [14, 22],
    "entries": [{
      "leg": 0, "orderIndex": 0, "size": 3, "ceiling": 19, "cost": 9,
      "bids": [10, 13], "valid": [true, true], "invalidReasons": [null, null],
      "winnerSeat": 0, "winnerBotId": "sprint", "profit": 1,
      "reason": "Sprint wins with the lowest valid bid (10 < 13).",
      "capacityAfter": [21, 24], "scoreAfter": [1, 0]
    }]
  }],
  "totals": [31, 40],
  "winnerBotId": "taktik",
  "hash": "0123456789"
}
```

(Orders/entries arrays are complete in a real export: 30 orders, 2 legs × 30
entries.) Importing a log re-opens it in Replay and verifies the stored hash
against a recomputed one, so a tampered log is flagged.

## Repository layout

```
game/index.html   the complete app (single self-contained static file)
main.ts           Node 22 builder: writes game/, screenshots/, dossier.json to /output
screenshots/      4 screenshots (1280×480) generated by main.ts
dossier.json      machine-readable summary of the entry
README.md         this file
LICENSE           MIT
```

Screenshots are drawn programmatically by `main.ts` (pure Node, tiny bitmap font,
hand-rolled PNG encoder) from real engine duels — the seed and duel-log hash in
screenshots 1 and 2 are the ones the app itself shows for that duel.

## License

MIT — see [LICENSE](LICENSE).
