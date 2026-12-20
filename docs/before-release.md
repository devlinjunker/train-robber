# Before release: debug and playtest-only controls

Everything in the game that exists only for testing: debug keys, URL options, presets and variants,
playtest pages and tools. Each row says what should happen to it in the full game. This file is the
source of truth; the wiki [Playtesting](https://github.com/devlinjunker/train-robber/wiki/Playtesting)
page points here.

Audited against main at 9ea04f95, plus the open PRs listed at the end.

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
| M | Minimap (hidden by default) | **Remove** from release |
| G | Graphics level | **Options menu**; remove the shortcut in release |
| J | 30 fps frame cap when zoomed out | **Options menu**; remove the shortcut in release |
| U | Mute | **Options menu**; remove the shortcut in release |
| Q / Z, - / = | Zoom | Keep, check range limits |
| E, Space, Tab, Shift, C, F, I, X, T, 1-9 | Commit/search, jump, switch train, boost/run, crouch/camp, whistle/cash out, inventory, drop, tickets | Keep |
| Replay: Space, arrows, comma/period, brackets | Play, seek, change speed, step ticks and jump between notes | **Dev flag** with the replay viewer |
| Car viewer: WASD/arrows, 0-5, - / = | Move the walker, select overlays and zoom | **Remove** with the car viewer |

## URL options (apps/game/src/setup.ts, main.ts, map.ts, packages/client/src/gameClient.ts, graphics.ts)

All of these go away in release with one switch: the release build ignores the query string.

| Option | What it does | Fate |
|---|---|---|
| `?preset=`, `?v=`, `?set=path=value` | Pick a preset, variants, any config value | **Dev flag** |
| `?wanted=` | Start at a wanted level | **Dev flag** |
| `?seed=`, `?map=` | Seed and map (gen, line, test maps) | **Dev flag** (a daily seed may come back as a real mode) |
| `?exp=`, `?setup=`, `?pr=`, `?xp=` | Tag runs with an experiment, setup and PR; share an experiment | **Dev flag** |
| `?car=` | Car template viewer | **Remove** from release |
| `?replay=`, `&t=`, dropping a .commands.log | Replay viewer | **Dev flag** |
| `?resetSave=1` | Wipe the save | **Remove** (options menu "New save" instead) |
| `?debug=on`, `?view=topdown` | Debug readout, top-down start | **Dev flag** |
| `?minimap=on` | Start with the minimap shown | **Remove** from release |
| `?runZoom=`, `?runZoomRange=`, `?distanceCue=` | Commit zoom and far-side cue | **Dev flag**, bake the decided defaults |
| `?townEta=`, `?trainNames=`, `?edgeArrows=`, `?jumpCue=`, `?roofPeek=`, `?remembers=`, `?cones=`, `?noiseRing=`, `?boostDust=`, `?lostLootText=`, `?rideHoofbeats=`, `?summary=` | Show or hide one cue each | **Dev flag**, bake the decided defaults |
| `?crouch=toggle\|hold` | Crouch mode | **Options menu** |
| `?graphics=`, `?renderScale=`, `?farFps=`, `?farDetail=` | Graphics knobs | **Options menu** (the useful ones), the rest dev flag |
| `?mute=1` | Start muted | **Options menu** |
| `?landBands=off` (iso/worldScene.ts) | One land band, to compare performance | **Dev flag** |
| `?carHeight=` | Try different visual car heights | **Dev flag**, bake the decided height |
| `?scenery=off`, `?stream=off`, `?groundCover=off`, `?groundSeed=` | Turn off map layers | **Dev flag** |
| `?leaveNotes=off` | Notes prompt on closing the tab | **Dev flag** (the prompt itself is playtest-only) |

## Config, presets and variants (packages/content)

| Thing | Fate |
|---|---|
| 31 presets in `presets/` (alpha-default, doors-only, fall-test, roof-edge-test, start-aboard, train-walker, guards-home, roguelite, short-day, heat-*, wanted-*, spill-*, small-cars, long-train, ...) | **Dev flag**. Release loads one baked config: today's alpha-default becomes a `release` preset |
| 30 variant files in `variants/` | **Dev flag** |
| Test maps (alpha-flats, rock-cut, tight-loop, ...) | **Dev flag**; they will not become levels |
| `playtest` config block (`quickRetry`, `quickRetryGapTiles`, `debugHeatStep`, `initialLifetimeEarned`, `endDayKey`, `edgeGuards`, `startAboard`) | **Dev flag**: disable the controls and practice override in the release config; `quickRetryGapTiles` is unused when retry is off |
| `life.trainsPerDay` (stand-in day end), `life.days` (finite-life experiment), `life.seedPerLife` and `life.resumeOnReload` (A/B switches) | **Dev flag** the test choices; bake the release behavior |
| Sim commands `debugHeat`, `endDay` | **Remove** from the release command set (or reject them unless a dev flag is on) |

## Pages and tools (apps/game)

| Thing | Fate |
|---|---|
| playtests.html and game-page Playtests link (experiments, runs, Send to PR, Send to GitHub issue; page URL filters, view, `exp`, `xp`, `pr`) | **Remove** from the release build |
| Notes prompt on closing the tab (leaveNotes.ts), tester name (tester.ts), run tracker, log sink, Export logs button | **Dev flag** |
| Experiments in `content/playtests/`, including #65's `caboose-early`, `caboose-guard`, `guards-near-openings`, `quiet-boarding` and `side-ladder-meter` | **Remove** from the release bundle |
| `window.trainRobber` sim and config in the dev server | **Dev flag** (already dev-server-only) |

## Added by open PRs

| PR | Adds | Fate |
|---|---|---|
| #70 set pieces | experiment `line-set-pieces` | Dev flag |
| #71 boarding plan | P drops a meet-here marker (real), Shift+P clears all markers | Keep P, **dev flag** Shift+P |
| snap/camera steering | variants `steering:snap` and `steering:camera` (`?v=steering:camera`), `horse.snap.*` config (instant, turnDegPerSec, diagonals, release, repress, doubleTapSec, goKey), experiment `snap-steering` | **Options menu**: a steering picker (heading, screen, snap, camera) with its settings (Devlin, 2026-12-19) |
| livery steering test | `?steeringTest=on` (run the test again over a saved pick) and `?steeringTest=off` (skip it); config `horse.steeringTest` | **Dev flag** for the URL option; the test itself is a real first-visit feature (moves into the hideout stable with step 10a) |
| #99 renderer step 7 | splits the debug readout into game, view and renderer lines | Makes the readout easy to strip |

## The release build

When the release build comes, one flag (for example a Vite `release` mode) turns off the URL parser,
the dev-flag keys, the debug sim commands and the playtest pages together. Items marked dev flag stay
available in playtest builds. Every row in the tables above on main is tagged in the code with `// dev-only:`.
The [dev-only module splitting proposal](plans/dev-module-splitting/README.md) explores how to
organize and enforce that boundary.
