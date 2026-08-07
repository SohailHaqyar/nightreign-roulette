# PROJECT: Elden Ring Nightreign — "Deep of Night Roulette"

## What this is
A single self-contained HTML randomizer for a Discord friend group that plays
Nightreign together. They shuffle who's on whose team, and randomize additional
constraints for fun. Everything runs client-side, no build step, no runtime
dependencies.

Files:
- `nightreign-roulette.html` — the app. Open directly in a browser.
- `build-artifact.py` — derives the publishable Claude artifact from it.
- `nightreign-roulette-artifact.html` — generated. Do not hand-edit.
- `test-roulette.js` — jsdom test suite (128 assertions).

## The group's context (important, drives all design decisions)
- They play **Deep of Night**, everyone around **Depth 5**.
- Deep of Night randomizes the Nightlord and disables Shifting Earth, so
  DO NOT add "roll a Nightlord" or "roll a map event" features. The game
  already does that.
- They queue as **solo / duo / trio**. Ideally everyone's in a trio; leftovers
  queue with randoms.
- Mixed skill levels — that's the fun, not a problem to solve.

## Current feature set
Seven rules, each adding difficulty. All map to a live **Depth meter** (1–5).

| Rule | Weight | Scope | What it does |
|---|---|---|---|
| Class roulette | +0.75 | per player | Assigns one of 10 Nightfarers |
| Designated router | +0.25 | per squad | One captain drawn per squad |
| Banned passive | +1.00 | per player | Locked out of one weapon passive all run |
| Compulsory pickups | +0.75 | per squad | 2–3 passives the squad must take on sight |
| Deep curse requirement | +0.75 | per squad | 3 curses; each Deep relic must carry one |
| Colour rule | +0.25 | per squad | Constrains normal relic colours |
| Level ceiling | +1.25 | per player | Hard cap, uniform 1–15 |

Grouping dropdown: auto (trios first) / force trios / force duos / all solo.

### Per-squad rules
The toggles at the top set the **default**. After rolling, every squad shows a
row of chips (`Class · Router · Ban · Pickups · Curses · Colour · Level`).
Clicking one drops that rule **for that squad only** and repaints just that
squad. This is why the rule blocks live inside each squad group rather than in
one panel above the roster, and why each squad carries its own depth readout.

Each squad **draws its own** curses, pickups and colour rule — squads are
independent runs, not variations on one shared draw.

### The pool
A list of individual name fields in a responsive grid, not a textarea. Enter
inserts a row; Backspace on an empty row removes it; ✕ removes a row; the last
row is never removable; pasting a list splits it on newlines or commas across
rows. Ten names fit without scrolling.

## Data in the file
- `CLASSES` — 10 Nightfarers. Scholar and Undertaker (Forsaken Hollows DLC)
  are ALWAYS included. There is no DLC toggle; the group owns the DLC.
- `CURSES` — all 24 Deep relic curses (name + exact effect description).
- `COLOR_RULES` — 7 entries.
- `PASSIVE_BOONS` — 19 positive in-match weapon passives (8 negation,
  11 attack power). Used **only** as bans.
- `PASSIVE_CURSES` — 19 in-match weapon curses. 
- `PICKUP_POOL` — `PASSIVE_BOONS.concat(PASSIVE_CURSES)`, 38 entries.
- `MAX_LEVEL` — 15.
- `DEPTH_TOGGLES` — id, weight and chip label per rule.
- `DEPTH_WORDS` — Untested, First Descent, Gathering Dark, The Long Night,
  Abyssal, Deepest Dark.
- `EGGS` — easter eggs (see below).

Every passive row carries its relics.pro effect ID in a trailing comment so the
data stays auditable without re-deriving the ID ranges.

## HARD-WON CORRECTIONS — do not regress these

1. **Deep relic curses ≠ weapon/equipment passives.** On relics.pro:
   - `6820000`–`6851700` → Deep relic curses (`CURSES`)
   - other `6xxxxxx` / `7xxxxxx` → relic effects
   - `3xxxxx` / `8xxxxxx` → **in-match weapon/equipment effects**, which is
     what `PASSIVE_BOONS` and `PASSIVE_CURSES` draw from.
   The 24 in `CURSES` are the correct and complete Deep relic curse list.

2. **A requirement is not enforceable in an RNG game; a prohibition is.**
   You cannot tell a player to *run* a passive — finding one isn't under their
   control. You can always tell them not to equip one, and you can always tell
   them to pick one up. This is why the passive rule is a **ban** and the
   pickup rule is **compulsory**, and why no user-facing string says "must be
   running". An earlier version got this backwards. The comment above
   `PASSIVE_BOONS` documents the reasoning; a test asserts the phrase never
   reaches the UI.

3. **Bans draw from boons; pickups draw from both.** Banning a curse would be a
   favour. A forced *boon* is often nastier than a forced curse — the Raider
   hoarding magic attack ups wastes his own slots and starves the Recluse.

4. **A banned passive must never also be a compulsory pickup.** The pickup pool
   excludes that squad's bans, and does so even when one of the two rules is
   switched off, so the guarantee survives the rule being switched back on.

5. **Deep curses are NOT colour-locked.** Any curse can appear on any colour.

6. **If a player has no relic carrying one of the 3 drawn curses, that Deep
   slot stays empty.** That's the intended handicap.

7. **Never prescribe specific relic loadouts.** An early version generated fake
   per-player relic lists. The group rejected it — they want CONSTRAINTS only,
   then they build freely inside them. Output rules + roster, never a build.

8. **Do not explain what the captain does.** Cards show a badge only, no
   descriptive text. The setup panel may *name* the role ("Aka the captain") —
   that wording was requested — but must not describe the job. A test asserts
   the description mentions the draw and avoids `lead/call/ping/mark/decide`.

9. **Easter eggs annotate, they never rename.** An early version replaced
   "nathan" with "No Damage Nathan"; it now keeps the typed name and adds the
   epithet underneath. Matching is on the **whole trimmed name**, never a
   substring — a substring match brands Emanuel, Freeman, Jonathan, Nathaniel
   and Depart with someone else's joke.

10. **Combat roles (DPS/Tank/Support) and the Narrator were removed** and
    should not come back without being asked for. Combat roles duplicated the
    axis the passive rules constrain.

## Easter eggs
Whole-name match, case-insensitive, loose separators (`-`, `_`, space):

| Matches | Epithet |
|---|---|
| `eman`, `e-man`, `e man`, `e_man` | The server booster |
| `nathan` | No Damage Nathan |
| `dpart`, `d-part`, `d part`, `d_part` | Everyone's favorite australian |
| `meandering footnotes`, `meandering`, `footnotes` | Footprints |
| `shiki`, `shikiramu`, `shiki-ramu`, `shiki ramu` | Totally using a seed checker |

## Grouping algorithm (`partition(n, mode)`)
Auto mode maximises trios but never strands a lone player:
- remainder 0 → all trios
- remainder 2 → trios + one duo
- remainder 1 → break one trio into TWO DUOS (avoids a solo queue)

Verified: 1→[1], 4→[2,2], 5→[3,2], 6→[3,3], 7→[3,2,2], 8→[3,3,2], 9→[3,3,3],
10→[3,3,2,2]. Squad headers tag the queue mode: "Trio", "Duo · fills with 1
random", "Solo · fills with 2 randoms" (fill-needed squads tagged in red).

## Depth meter
Depth is a **weighted sum**, not a count of checked toggles.

The weights are chosen so all seven on sums to **exactly 5.00**
(`0.75 + 0.25 + 1.00 + 0.75 + 0.75 + 0.25 + 1.25`). The sum therefore IS the
depth, with no normalisation — so changing the toggle set later cannot silently
re-scale readings taken before it. Every weight is a multiple of `0.25` because
quarters are exact in binary floating point; the sum lands on `5`, not
`5.000000000000001`.

Because weights are fractional, the five rail segments **fill partially**
(`--fill`, 0–1) — otherwise the +0.25 rule would move the total without moving
the meter. The headline number is an integer to match the game's Depth 1–5, and
never reads 0 while anything is on.

The top meter shows the **default**; each squad header shows the depth that
actually applies to it, with the same violet→red colour ramp.

## Code structure (single file, ~960 lines)
- `<style>` — CSS custom properties in `:root`; depth colours via
  `[data-d="N"]`; the rules panel and the toggle panel are both `auto-fit`
  grids (see the threshold comments — they are derived from what has to fit
  inside, not picked as round numbers).
- Markup — header, `.setup` (pool list + rule toggles), `.depth` meter, roll
  button, `#output`.
- `<script>` — data constants, helpers, easter eggs, pool list, `roll()`,
  `squadHTML()` / `toggleSquadRule()`, depth meter.

Fonts: Cinzel (display), Spectral (body), IBM Plex Mono (labels/data).

## Publishing
`nightreign-roulette.html` uses a Google Fonts `@import` and works fine opened
locally. The published artifact **cannot** — a strict CSP blocks every external
host, and the `@import` would fail silently into a default serif.

`python3 build-artifact.py` handles it: strips the document shell (the artifact
host supplies `<!doctype>/<html>/<head>/<body>`, so the source must ship as a
fragment), downloads the woff2 files and inlines them as `@font-face` data
URIs. It dedupes by URL — Google serves these as variable fonts, so Cinzel
500/600/700 resolve to one file; 36 faces collapse to 14 blocks.

Live at `https://claude.ai/code/artifact/9ac1ddbb-8dc1-406b-bb26-b5536781ce21`.
Artifacts are **private by default** — share from the page's share menu.
Re-publishing the same file path keeps the URL.

## Tests
```sh
npm install jsdom     # once, in this directory
node test-roulette.js # 128 assertions
```
jsdom is a test-only dependency; the app itself has none.

Runs the real page in a real DOM, so it presses Enter, clicks ✕, fires paste
events and clicks squad chips rather than calling functions and trusting the
wiring. Notable invariants covered:

- 2000 rolls confirming no squad ever has a passive both banned and compulsory,
  pickups always draw 2–3, exactly one captain per squad.
- Toggling a squad rule off and on does **not** reroll it.
- Dropping rules on one squad leaves every other squad byte-identical.
- 200k level rolls confirming a flat 1–15 distribution.
- Every easter egg variant fires; 19 near-miss names are left alone.
- The `+0.75` labels in the markup match the real `DEPTH_TOGGLES` weights.

Note: chip elements must be re-queried between clicks — `toggleSquadRule`
replaces the squad via `outerHTML`, so a held reference is detached.

## Reference
Primary data source: https://relics.pro/compendium (effects, relics, bosses).
Also useful: eldenringnightreign.wiki.fextralife.com

## Ideas raised but not built
- Reroll button that keeps teams and redraws only the rules
- Copy-to-clipboard formatted for Discord
- Per-squad chip state persisting across rolls (currently resets to the global
  defaults every roll — a new roll is a new night)
- Per-player challenge draws weighted so stronger players pull harsher ones
- Banned weapon class; routing restrictions
