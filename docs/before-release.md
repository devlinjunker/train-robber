# Before release: debug and playtest-only controls

Everything in the game that exists only for testing: debug keys, URL options, presets and variants,
playtest pages and tools. Each row says what should happen to it in the full game. This file is the
source of truth; the wiki [Playtesting](https://github.com/devlinjunker/train-robber/wiki/Playtesting)
page points here.

First audited 2026-12-14 on main at f007e12, plus the open PRs listed at the end.

**Keeping this list current:** any PR that adds a debug key, URL option, preset, variant or Playtests
page feature adds a row here in the same PR, and tags the code with a `// dev-only: <fate>` comment
so `grep -rn "dev-only:"` finds it. When a PR merges, move its rows from "Added by open PRs" into
the main tables.

Fates:
- **Remove**: drop it from the release build.
- **Dev flag**: keep for playtest builds, hidden in release (one build flag, see the end).
- **Options menu**: a real player setting (the in-game options menu idea).
- **Merge**: fold into a real mechanic.
- **Keep**: already a real control.

## Keys (packages/client/src/input.ts)

| Key | What it does | Fate |
|---|---|---|
| Esc | Cancel the run. Banks nothing (`outcomePolicy.cancelled`). On the horse it cancels in place (`commit.cancelInPlace`), otherwise back to spawn. | **Merge** into F cash-out / riding away. A release game has no "cancel" |
| R | Quick retry after a run | **Dev flag** (no retries in a roguelite life) |
| K | End the day off a run (heal, day +1, wanted decay). Sim command `endDay` | **Dev flag**. Real day ends come from camp, stage home and dusk (#72 to #74) |
| H / Shift+H | Raise heat a step / an alarm's worth. Sim command `debugHeat`, heat cause `debug` | **Dev flag** |
| ` (backquote) | Debug readout, with the Reset save button | **Dev flag**. Reset save becomes "New save" in the options menu |
| B | Boarding range circles | **Dev flag** (or an assist option later) |
| O | Map overlay (zones, routes) | **Dev flag** |
| V | Isometric / top-down toggle | **Dev flag** (top-down is a testing view) |
| L | Export logs | **Dev flag** |
| N | Add a playtest note | **Dev flag** |
| M | Minimap (hidden by default) | **Options menu** or decide with the HUD redesign |
| G | Graphics level | **Options menu** |
| J | 30 fps frame cap when zoomed out | **Options menu** |
| U | Mute | **Options menu** |
| Q / Z, - / = | Zoom | Keep, check range limits |
| E, Space, Tab, Shift, C, F, I, X, 1-9 | Commit/search, jump, switch train, boost/run, crouch, whistle/cash out, inventory, drop | Keep |

## URL options (apps/game/src/setup.ts, main.ts, map.ts, packages/client/src/gameClient.ts, graphics.ts)

All of these go away in release with one switch: the release build ignores the query string.

| Option | What it does | Fate |
|---|---|---|
| `?preset=`, `?v=`, `?set=path=value` | Pick a preset, variants, any config value | **Dev flag** |
| `?wanted=` | Start at a wanted level | **Dev flag** |
| `?seed=`, `?map=` | Seed and map (gen, line, test maps) | **Dev flag** (a daily seed may come back as a real mode) |
| `?exp=`, `?setup=`, `?pr=` | Tag runs with a Playtests experiment and setup | **Dev flag** |
| `?car=` | Car template viewer | **Remove** from release |
| `?replay=`, `&t=`, dropping a .commands.log | Replay viewer | **Dev flag** |
| `?resetSave=1` | Wipe the save | **Remove** (options menu "New save" instead) |
| `?debug=on`, `?minimap=on`, `?view=topdown` | Debug readout, minimap, top-down start | **Dev flag** |
| `?runZoom=`, `?runZoomRange=`, `?distanceCue=` | Commit zoom and far-side cue | **Dev flag**, bake the decided defaults |
| `?townEta=`, `?trainNames=`, `?edgeArrows=`, `?jumpCue=`, `?roofPeek=`, `?remembers=`, `?cones=`, `?noiseRing=`, `?boostDust=`, `?lostLootText=`, `?rideHoofbeats=`, `?summary=` | Show or hide one cue each | **Dev flag**, bake the decided defaults |
| `?crouch=toggle\|hold` | Crouch mode | **Options menu** |
| `?graphics=`, `?renderScale=`, `?farFps=`, `?farDetail=` | Graphics knobs | **Options menu** (the useful ones), the rest dev flag |
| `?mute=1` | Start muted | **Options menu** |
| `?landBands=off` (iso/worldScene.ts) | One land band, to compare performance | **Dev flag** |
| `?scenery=off`, `?stream=off`, `?groundCover=off`, `?groundSeed=` | Turn off map layers | **Dev flag** |
| `?leaveNotes=off` | Notes prompt on closing the tab | **Dev flag** (the prompt itself is playtest-only) |

## Config, presets and variants (packages/content)

| Thing | Fate |
|---|---|
| 28 presets in `presets/` (alpha-default, fall-test, roof-edge-test, start-aboard, train-walker, guards-home, heat-*, wanted-*, spill-*, small-cars, long-train, ...) | **Dev flag**. Release loads one baked config: today's alpha-default becomes a `release` preset |
| 30 variant files in `variants/` | **Dev flag** |
| Test maps (alpha-flats, rock-cut, tight-loop, ...) | **Dev flag** unless they become levels |
| `playtest` config block (`quickRetry`, `debugHeatStep`, `endDayKey`, `edgeGuards`, `startAboard`) | **Dev flag**: all off in the release config, which already turns R, H and K off |
| Sim commands `debugHeat`, `endDay` | **Remove** from the release command set (or reject them unless a dev flag is on) |

## Pages and tools (apps/game)

| Thing | Fate |
|---|---|
| playtests.html (experiments, runs, Send to PR, Send to GitHub issue) | **Remove** from the release build |
| Notes prompt on closing the tab (leaveNotes.ts), tester name (tester.ts), run tracker, log sink | **Dev flag** |
| Experiments in `content/playtests/` | **Remove** from the release bundle |

## Added by open PRs

| PR | Adds | Fate |
|---|---|---|
| #65 quiet boarding | preset `doors-only`, 3 experiments | Dev flag |
| #68 core loop | 10 experiments | Dev flag |
| #70 set pieces | experiment `line-set-pieces` | Dev flag |
| #71 boarding plan | P drops a meet-here marker (real), Shift+P clears all markers | Keep P, **dev flag** Shift+P |
| #72 stakes | 2 experiments; K now goes through the shared day end | K stays dev flag |
| #73 life | preset `roguelite`, `life.days` variant, `life.seedPerLife` and `life.resumeOnReload` (A/B switches), T tickets (real) | Presets and switches dev flag; T keep |
| #74 day clock | presets `short-day`, `roguelite` edits, 2 experiments | Dev flag |
| #90 guard search | experiment `guard-search` | Dev flag |
| #92 town law | 3 experiments | Dev flag |
| #99 renderer step 7 | splits the debug readout into game, view and renderer lines | Makes the readout easy to strip |

## The release build

When the release build comes, one flag (for example a Vite `release` mode) turns off the URL parser,
the dev-flag keys, the debug sim commands and the playtest pages together. Items marked dev flag stay
available in playtest builds. Every row in the tables above on main is tagged in the code with `// dev-only:`.
