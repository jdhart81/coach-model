# FallLineIQ coach model

**Your coaching, written as data. Your agent writes it, FallLineIQ coaches your athletes with it.**

FallLineIQ films a ski run on a phone and coaches it turn by turn: it measures every turn, splits it into four
phases (transition, pressure build, apex, release), finds what needs work and gives the skier one cue and one
drill. A *coach model* lets a coach decide how that coaching sounds and what comes first for their athletes:

- **Priorities**: which faults lead for your group, when the run shows them.
- **Your words**: your cue for any fault, per level, in English, French or German.
- **Your drills**: your own drills, and which drill answers which fault.
- **Programs**: week-by-week blocks of focus points and drills.
- **Strictness**: judge a level one step up or down.

A model never changes what was measured. Scores, the faults found and the turn counts stay the engine's; the
model chooses the words, the order and the drill.

## Build one with your agent

Give your AI agent (Claude, ChatGPT or any other) your teaching notes and this repository, and ask:

> Build my FallLineIQ coach model from these notes. Use only ids from vocabulary/vocabulary.json, follow
> schema/coach-model.v1.schema.json, then run `node src/check.mjs model.json` and fix every problem it lists.

### Or connect your agent to FallLineIQ directly

Add `https://falllineiq.com/mcp` as a custom connector in Claude, ChatGPT or Gemini and sign in with your
FallLineIQ account. Your agent can then read this vocabulary, check a model, preview it on a sample run (the
standard coaching next to yours) and save it as a draft in your account. Checking works on any plan; previewing,
saving and reading your model are part of **Coach Pro** (7-day free trial at https://falllineiq.com/?upgrade=coach).

A saved draft never reaches athletes on its own: open **Coach > Your coaching model** in the FallLineIQ app, review
it and switch it on for your team.

## What is here

| Path | What |
|---|---|
| `vocabulary/vocabulary.json` | Every id a model can use: faults (with a one-line definition), phases, levels, score dimensions, measurements, FallLineIQ drills, languages |
| `schema/coach-model.v1.schema.json` | The file's shape, as JSON Schema |
| `src/check.mjs` | The checker. The same rules run on FallLineIQ's server when you publish |
| `examples/` | A minimal model and a full club race-team model |

```sh
node src/check.mjs examples/club-u14-race.json
# examples/club-u14-race.json: OK, ready to publish
npm test
```

Node 20 or later, no dependencies.

## The rules a model follows

1. The file is data. Only the format's keys are allowed, and nothing in it is passed to an AI as an instruction.
2. Ids come from the vocabulary. Your own drill ids are unique and never reuse a FallLineIQ drill id.
3. Text is one plain line: cues up to 160 characters, a drill's how-to up to 600. No links, markup, email addresses
   or phone numbers.
4. `judgeAs` moves a level by one step at most.
5. For skiers 12 and under, a cue with coaching jargon or numbers is not used; FallLineIQ's child wording is.
6. Your priorities lead only when the run shows that fault. A model cannot hide a fault or the "have a coach check
   this" flag.

## What is not here

The engine that turns video into measurements, the thresholds that decide a fault, and FallLineIQ's own coaching
library stay private. This repository is the language a coach model is written in, and the tools to get it right.

## Licence

Apache-2.0. "FallLineIQ" and its logo are trademarks of Viridis North LLC and are not covered by the licence.

## Licence

- Code (`src/`, `test/`): [Apache License 2.0](LICENSE).
- The format (`vocabulary/`, `schema/`, `examples/`): [Creative Commons Attribution 4.0 International](vocabulary/LICENSE.md)
  (CC BY 4.0). Use it in your own tools; credit "FallLineIQ coach model format".

FallLineIQ is a trademark of Viridis North LLC. The licences cover this repository, not the FallLineIQ app or service.
