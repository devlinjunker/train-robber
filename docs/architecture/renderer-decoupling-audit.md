# Renderer decoupling audit

Status: audit of `main` at `f007e12` (2026-12-13). Nothing in this document changes code. It is the
first of a series of small PRs (see [Refactoring sequence](#refactoring-sequence)); each later step
gets its own PR and review.

Goal: make the PixiJS renderer replaceable (for example by a Three.js world with a rotatable
isometric camera) without touching `packages/sim`, the game rules or the Tiled content pipeline,
while the game keeps working and looking the same at every step.

## Summary

The simulation is already well isolated: `packages/sim` imports nothing from the browser or from
PixiJS, and dependency-cruiser plus ESLint enforce that. The coupling problem is entirely inside
`packages/client`, and mostly in one function:

- `createGameClient` (`packages/client/src/gameClient.ts`, 1,109 lines) is orchestrator, presenter
  and Pixi scene owner at once. Its `render()` (about 450 lines) reads `sim.state` directly about 60
  times, builds the inputs of four Pixi scenes, projects world points to screen pixels itself, sets
  Pixi transforms (`root.scale`, `pivot`, `position`), drives `app.ticker.maxFPS`, composes the HUD
  prompt text, plays sounds and writes the debug readout.
- The host (`apps/game/src/main.ts`, `replay.ts`) receives a Pixi `Application` and runs the fixed
  step loop on `app.ticker`, so the app depends on Pixi too.
- The design doc already promised a narrow renderer interface (`init`, `applyView`,
  `handleEvents`, `resize`, `dispose`, `screenToWorld`; technical-design "Keeping multiplayer, 3D
  and mobile open"). It was never built.

The good news: most of the presentation logic a second renderer needs already exists in
renderer-free modules (interpolation, guard views and sight cones, roof poses, approach cues,
projection maths, camera follow, cues, clock, the HTML HUD, audio). The Pixi scenes already take
plain "view input" objects (`WorldSceneInput`, `ViewInput`, `ScreenOverlayInput`, `MinimapInput`).
So the work is mostly to give those inputs one home and one owner, not to invent a new model.

The main risk is merge conflicts, not behaviour: every open feature PR (#65, #68, #70, #72, #73,
#74, #92) edits `gameClient.ts`, and most also edit `iso/worldScene.ts` and `hud.ts`. The sequence
below puts the low-conflict steps first and holds the big `gameClient.ts` split until the stack has
merged (or until Devlin says to go ahead and rebase the stack onto it).

## Current architecture

```
apps/game (host)                     packages/client                         packages/sim
─────────────────                    ───────────────                         ────────────
main.ts / replay.ts                  createApp() → Pixi Application
  createApp() ───────────────────▶   createGameClient(app, {sim, map, …})
  app.ticker.add(loop) ◀── Pixi        ├─ KeyboardSource + InputMapper ───▶ Command[]
  loop: client.poll() ──────────▶      ├─ Interpolator (prev/current tick)
        sim.step(cmds) ─────────────────────────────────────────────────▶  step()
        client.afterTick(events)       ├─ noticeFor(event) → notice text, sounds, flashes
        client.render(alpha, host)     └─ render(alpha):
                                            reads sim.state + sim query fns
                                            camera/zoom state machine
                                            isoWorld.update(WorldSceneInput)     (Pixi)
                                            topdownView.update(ViewInput)        (Pixi)
                                            overlay.update(ScreenOverlayInput)   (Pixi)
                                            minimap.update(MinimapInput)         (Pixi)
                                            hud.update(HudState)                 (DOM)
                                            audio.play / rumble                  (WebAudio)
```

Packages and what they own today:

| Package | Owns | Pixi? |
|---|---|---|
| `packages/sim` | Rules, movement, collision, guards, loot, trains, boarding, extraction, events, replay, hashing. Pure and deterministic. | No (enforced) |
| `packages/config` | Schemas, presets, variants, `?set=` overrides, map and scenery types. | No (enforced) |
| `packages/content` | JSON data: `base/` (game.json, car-templates.json generated from `cars-src/` Tiled files), maps, presets, variants, playtests. | No |
| `packages/mapgen` | Seeded map generator (lines, towns, stretches). | No |
| `packages/tools` | CLI: validate, build-maps, build-cars, bots, bench, golden replays. | No |
| `packages/client` | Everything the player sees and presses: Pixi scenes, HTML HUD, audio, input, projection, interpolation. | Yes, 22 of 41 source files |
| `apps/game` | Vite host: boot, fixed-step loop, logs, saves, experiments, replay viewer, Playtests page. | Yes, through `Application` and `app.ticker` |

Note: `packages/client/src` has no `render/` or `present/` folders; Pixi files sit beside pure ones
(`projection.ts` next to `minimap.ts`), and `iso/` mixes pure data (height field) with drawing.

### File responsibilities (verified against the tree)

| File | Lines | What it actually does |
|---|---|---|
| `gameClient.ts` | 1,109 | Orchestrator: URL options, view toggles, zoom state machine, camera follow, input context, event → notice/sound/flash, HUD text, debug text, **plus** creates `Application`, Pixi containers, `LowResPass`, sets transforms and `ticker.maxFPS`. |
| `iso/worldScene.ts` | 869 | The iso world: terrain, scenery, mesas, rocks, towns, cars in 2-tile slices, interiors, ladders, horse, rider, guards, cones, noise ring, markers, see-through hole, gap glow, culling, build pacing. Also reads `?carHeight=` and `?farDetail=` from `location`, and interprets car templates into door spans (`doorSpans`). |
| `iso/interior.ts` | 88 | Draws a car interior from its template and the cell catalog. Mixes layout interpretation (cell height from `blocksMove`/`blocksSight`/`cover`, barrels narrower, flat patches for non-floor walkable cells) with Pixi drawing. |
| `iso/outside.ts` | 71 | Platforms, ledges, coupling plate, ladders round a car (dimensions from `outside.*` config). Pixi drawing. |
| `projection.ts` | 111 | Pure 2:1 iso maths: `isoX/isoY`, `worldToScreen`, `screenToWorld`, `keyDirToWorld`, `depthOf`, zoom steps. No Pixi. |
| `iso/overdraw.ts` | 209 | Pixi-specific occlusion trick: copies of static sorted pieces clipped to a mover's screen box, drawn over it. |
| `carScene.ts` | 209 | The `?car=<id>` debug scene for Tiled layouts: own Pixi scene, own walker, overlays 1-5 (cell types, cover, noise, reachability, loot slots/guard spawns/patrols). Includes pure `reachableFrom`. |
| `iso/occlusion.ts` | 88 | Pure: `carHides`, `screenHull`, `sliceSpans`, `nearestOnCar`. |
| `iso/height.ts` | 754 | Pure height field (`createHeightField`, streamed too) **and** Pixi height layer drawing in the same file. |
| `iso/cells.ts` | 377 | Pixi chunk/culling/lazy-build machinery (`Chunk` holds a `Graphics`). |
| `screenOverlay.ts` | 363 | Pixi screen-space layer: meter, speed label, edge arrows, signs, landing banner, lost loot floater, approach glow. Takes **screen** coordinates. |
| `minimap.ts` | 278 | Pixi minimap. |
| `topdown/worldView.ts`, `topdown/mapOverlay.ts` | 182, 144 | Pixi top-down debug view and map overlay. |
| `lowResPass.ts` | 61 | Pixi render-texture pass for ground and land at lower resolution (graphics level). |
| `hud.ts`, `summary.ts` | 286, 177 | HTML/CSS HUD and run summary. No Pixi. |
| `audio.ts` | 220 | WebAudio synth bus. No Pixi. |
| `input.ts` | 197 | `KeyboardSource` (DOM keys) and `InputMapper` (snapshot → `Command[]`). No Pixi. |
| `interp.ts`, `camera.ts`, `guards.ts`, `roof.ts`, `approach.ts`, `cues.ts`, `clock.ts`, `stretches.ts`, `townEta.ts`, `obstacle.ts`, `tiles.ts`, `graphics.ts` | small | Renderer-free presentation helpers. (`cues.ts` and `guards.ts` hold colours as numbers, which is fine.) |

There is no `packages/client/src/render`, no `Renderer` type and no `RenderFrame` today.

## PixiJS coupling inventory

### 1. Direct dependencies

- `packages/client/package.json`: `"pixi.js": "^8.5.0"`. The only package that declares it.
- `apps/game` does not declare Pixi but imports a Pixi type (`apps/game/src/replay.ts`) and uses
  `Application` and `app.ticker` through `@train-robber/client`.

### 2. Modules that import PixiJS

| Module | Imports | Kind |
|---|---|---|
| `apps/game/src/replay.ts` | `type Application` | Host: uses `app.ticker` for the replay loop |
| `apps/game/src/main.ts` | (indirect) `createApp()` result, `app.ticker.add/FPS` | Host loop |
| `client/gameClient.ts` | `Application, Container, Text` | Orchestrator owns Pixi objects |
| `client/carScene.ts` | `Application, Container, Graphics, Text` | Debug tool |
| `client/screenOverlay.ts` | `Container, Graphics, Text` | Screen layer |
| `client/minimap.ts` | `Container, Graphics, Matrix, Sprite, Texture` | Minimap |
| `client/lowResPass.ts` | `Container, RenderTexture, Sprite, Texture, Renderer` | Render pass |
| `client/topdown/worldView.ts`, `topdown/mapOverlay.ts` | `Container, Graphics(, Text)` | Top-down view |
| `client/iso/worldScene.ts` | `Container, Graphics, GraphicsContext` | Iso world |
| `client/iso/overdraw.ts` | `Graphics, GraphicsContext, Polygon, Container` | Occlusion |
| `client/iso/cells.ts` | `Container, Graphics, ContainerChild` | Chunking |
| `client/iso/{terrain,scenery,mesa,groundCover}.ts` | `Container, Graphics` | Static layers |
| `client/iso/{dust,mud,towns}.ts` | `Graphics` | Effects, towns |
| `client/iso/{draw,interior,outside,rocks,height}.ts` | types only | Drawing helpers |
| `client/test/cells.test.ts`, `overdraw.test.ts` | `Graphics`, `Container` | Tests of Pixi code (fine) |

22 of 41 client source files (plus the host). Everything under `iso/` and `topdown/` is legitimately renderer code;
the problems are the five outside it that are not drawing code (`gameClient.ts`, the host) or that
mix data with drawing (`height.ts`, `interior.ts`, `worldScene.ts`'s `doorSpans`).

### 3. Where rendering code reads simulation state directly

The Pixi scenes mostly receive prepared inputs, which is good. Direct sim reach from Pixi files:

- `iso/worldScene.ts`: `carTemplate`, `carEntryPoints`, `HORSE_RADIUS`, `WALKER_RADIUS`, `CarCatalog`, `SimConfig`, `BoardingCheck` (layout and boarding interpretation inside drawing).
- `iso/interior.ts`, `iso/outside.ts`: `carToWorld`, `PreparedCar`, `CellTypeDef`, `SimConfig['values']['outside']`.
- `topdown/worldView.ts`: `carEntryPoints`, `carTemplate`, radii, `BoardingCheck`.
- `carScene.ts`: `carCatalog`, `cellOpen`, `trainWalkerFits`, `carToWorld`.
- `gameClient.ts` (the Pixi-owning orchestrator): `sim.state` about 60 times plus about 40 sim imports and query
  functions (`boardingCheck`, `commitTarget`, `switchTarget`, `mountCheck`, `ladderInReach`,
  `trainGrid`, `lineOfSight`, `noiseRadius`), and a closure that reads `sim.state.world.trains`
  from inside the world scene (`sceneContent.roof.hasLadder`).

Reading sim *query functions* and pure helpers like `carToWorld` is fine for a presenter; the
problem is that it happens inside renderer files, so a second renderer would have to repeat it.

### 4. Where rendering influences game logic

No rendering code influences the simulation: sim takes commands only, and the client never writes
sim state. Places where renderer-side data influences *client* behaviour:

- **Input direction depends on the view.** `ctx.keyDirToWorld` turns keys into world directions
  through the iso inverse projection or the top-down identity, chosen by `mode`. This is correct
  in principle (camera-dependent input), but the choice lives in `gameClient` rather than in the
  camera/renderer that knows the projection. A rotatable camera must own this.
- **Crash notice text uses the scene.** `isoWorld.obstacleAt` names the obstacle (rock/tree/mesa)
  for the notice. The data behind it (`MapTiles`, `obstacle.ts`) is renderer-free, but it is
  reached through the Pixi scene object.
- **Anchors use the scene's ground height.** `isoWorld.groundZ` (height field) places the meter,
  arrows, signs and lost-loot text. Height is map data that any renderer needs, yet it lives in
  `iso/height.ts` and is reached through the Pixi scene.
- **Visual constants feed presentation maths.** `CAR_HEIGHT` (from `iso/worldScene.ts`, settable
  with `?carHeight=`) sets the player's height on a roof or ladder; `SIGN_TOP_Z` comes from
  `iso/towns.ts`.
- **Frame pacing.** Graphics level and frame cap set `app.ticker.maxFPS` and read
  `app.ticker.elapsedMS`; the host's fixed-step loop runs inside the same Pixi ticker. Simulation
  timing is still tick-based and deterministic, but the loop's clock belongs to Pixi.
- **Duplicated rule.** `roof.ts` `jumpLanding` mirrors the sim's `roofJump`/`comeDown` to draw
  the jump cue (off by default). Not rendering influencing logic, but a copy of a rule outside the
  sim that can drift. Flag for a later sim query (needs a sim change, so out of scope here).

### 5. Game loop

`apps/game/src/main.ts`: `app.ticker.add(cb)`. Each frame accumulates real time; while the
accumulator holds a 1/tickRate step (max 5 catch-up steps) it calls `client.poll()`, logs the
commands, `sim.step()`, logs events, saves on `PersistentChanged`, and `client.afterTick(events)`.
Then `client.render(acc / STEP_MS, host)` with the interpolation alpha. `replay.ts` runs its own
copy with speed, seek and background hash verification. The loop logic is sound; only its clock
source (`app.ticker`, `app.ticker.FPS`) is Pixi.

### 6. Input → commands

`KeyboardSource` (window `keydown`/`keyup`/`blur`) → `InputSnapshot` (held codes + queued game
actions; view actions call back immediately) → `InputMapper.commands(snapshot, MapContext)` →
`Command[]`. `MapContext` supplies steering mode, aboard, `keyDirToWorld`, `keyDirToCar`, commit/
switch targets, inventory, crouch, ladder. This is already layered close to the target; what is
missing: the mouse wheel listener is registered inline in `gameClient.ts`; there is no pointer
input yet (no mouse aim exists); and `keyDirToWorld` should come from the active camera.

### 7. Screen ↔ world

`projection.ts` `worldToScreen`/`screenToWorld` with a `Camera {x, y, zoom, width, height}`, iso
only. Top-down uses an inline formula in `gameClient.ts` (`TOPDOWN_PX * zoom`). `gameClient.ts`
builds its own `project(x, y, z)` per frame (iso: `worldToScreen` with ground height; top-down:
the inline formula) and projects every screen-overlay anchor itself. The four screen corners
(`screenToWorld`) give the cull box and minimap view box. No pointer picking exists.

### 8. Animations and effects

All visual timing is client-side wall-clock (`performance.now()`), driven by sim events and state:
crash/scrape flash (`hitAt`), landing ring and banner, switch flash, heard ear, lost-loot floater,
heat notices, alarm edge, boost dust, mud splashes, loot pulse, gap glow, edge glow, approach
rumble and whistles, hoofbeat rhythm. The sim never waits on any of it. Triggers are spread across
`noticeFor` (event → notice/sound/timestamps) and `render` (state → flags), and the timestamps are
then passed into the Pixi scenes as ages (`hitAge`, `perfectAge`, `switchAge`).

### 9. HUD, menus, audio, camera

- HUD and summary: HTML/CSS (`hud.ts`, `summary.ts`), renderer-independent already. Their *text*
  is composed inside `gameClient.render` (prompt, commit ask, horse line, debug lines).
- Host chrome (Export logs, Playtests link, Reset save, notes prompt) is DOM in `apps/game`.
- Audio: `audio.ts` bus; calls come from `noticeFor` and `render` (ticks, hoofbeats, rumble).
- Camera: a follow point in `gameClient` (`camera.ts` helpers) plus the zoom state machine
  (riding zoom, run zoom lock, run zoom range, stretch zoom floor, auto zoom, scout floor, easing)
  all inline in `render`. The Pixi transform is applied there too.

### 10. Scene construction

- World: `createWorldScene(map, sceneContent, scenery, groundSeed, warmUp)` builds terrain, ground
  cover, mesas, rocks, scenery layers, towns and the dynamic layers once; streamed maps build in
  regions as the view approaches.
- Train exteriors: per frame from `CarPose` (interpolated), in 2-tile slices, cached per angle;
  doors from `doorSpans(template)`; outside planks from `outside.*` dims; ladders from
  `roof.hasLadder`.
- Train interior: the car you are aboard only, from its template (`drawInterior`), plus loot.
- Characters: horse, rider, player, guards drawn as boxes each frame (`drawPlayer`, guard boxes)
  with badges (ear, eye, question, talk).
- Top-down and minimap: separate Pixi views of the same inputs.

### 11. Depth sorting and occlusion

Depth = `x + y` (+ layer offset) from `projection.ts` `depthOf`, applied as `zIndex` in sortable
containers. Cars split in 2-tile slices sort individually; roof figures get a depth bias. Static
land pieces live in depth bands (`DepthBands`); where one is in front of a mover, `Overdraw` draws
a copy clipped to the mover's screen box. When a car hides the horse or player (`carHides`), a
round hole (inverted mask per slice) is cut, stretched toward the car side on the far side. All of
this is specific to a 2D painter's-algorithm renderer and should stay inside the Pixi
implementation; a 3D renderer uses a depth buffer and its own occlusion rule.

### 12. Debug and dev tools that depend on Pixi

| Tool | Pixi? | Notes |
|---|---|---|
| Debug readout (`` ` ``) | No (HTML) | Text built in `gameClient.render`: tick, tick ms, fps, frame times, graphics, seed/config/state hash, map, view/zoom, horse, run, boarding, countdown/heat, meter, guards, loot, timetable, recent events. Mixes sim and renderer lines. |
| Map overlay (O), boarding zones (B), sight cones | Yes | Drawn in the iso and top-down scenes. |
| Top-down view (V) | Yes | Debug view of the same inputs. |
| Minimap (M) | Yes | |
| `?car=<id>` car scene | Yes | Its overlays (cell types, cover, noise, reachability, loot slots, guard spawns, patrols) compute layout facts inline. |
| Replay viewer | Indirectly | Uses the game client and `app.ticker`. |
| `window.trainRobber` (dev) | No | sim + config on window. |
| Headless tools (bots, bench, golden replays, map checks) | No | Node, sim only. |

Missing compared with the task list: actor count, explicit walkable-cell, entry-point and patrol
overlays in the main game (they exist only in `?car=`).

## Separation-of-concerns problems (ranked)

1. **`gameClient.ts` owns Pixi and everything else.** The orchestrator constructs
   `Application`, `Container`s and `LowResPass`, sets transforms and ticker caps. No boundary exists
   for a second renderer to implement. *High impact, high conflict with open PRs.*
2. **Screen projection happens in the orchestrator.** Overlay anchors are passed to Pixi as screen
   pixels computed with `project()` and `isoWorld.groundZ`. A rotatable or 3D camera needs world
   anchors that the renderer projects.
3. **The host loop runs on `app.ticker`.** `apps/game` depends on Pixi's lifecycle. *Low conflict.*
4. **Car layout interpretation is inside drawing code.** `doorSpans`, `cellHeight`, barrel radius,
   floor patches and the `?car=` reachability live in Pixi files. A 3D renderer would copy them.
5. **Map facts are reached through the Pixi scene.** Height field (`groundZ`), obstacle kind
   (`obstacleAt`) and `MapTiles` are renderer-free data but owned by `iso/worldScene`.
6. **Event → effect mapping is a 100-line `if/else` in the orchestrator** mixing text, sounds and
   flash timestamps. Fine behaviour, hard to share or test.
7. **Debug readout mixes sim and renderer facts** in one list inside `render`.
8. **Visual constants and URL flags are read at module load in renderer files** (`?carHeight=`,
   `?farDetail=`), while other client flags are parsed in `gameClient`. One place should parse
   client options.
9. **No lint rule says where Pixi may be imported.** Only sim and config are fenced.

## Target architecture

```
apps/game (host)                 packages/client
  boot, logs, saves,               orchestration/      GameClient: lifecycle, loop hooks, input, HUD, audio,
  experiments, replay                                   camera/zoom state, presentation events
  FrameLoop (rAF) ──────────▶      present/            renderer-free: RenderFrame builder, layout views,
                                                        presentation events, debug lines, map facts
                                   render/types.ts     Renderer interface + RenderFrame types (no Pixi)
                                   render/pixi/        the ONLY place that imports pixi.js
                                     PixiRenderer implements Renderer
                                     iso/, topdown/, screenOverlay, minimap, lowResPass, carScene
packages/sim (unchanged)
```

Boundaries, each enforced by a dependency-cruiser rule:

- `packages/sim`, `packages/config`: unchanged rules (no Pixi, no DOM, no client).
- `apps/**`: no `pixi.js` (step 1).
- `packages/client/src/**` outside `render/pixi/**` and its tests: no `pixi.js` (tightens step by
  step; the final step makes it strict).
- `render/types.ts` and `present/**`: no `pixi.js`, no `three`, no DOM globals.
- `render/pixi/**` may import `present/` and `render/types.ts`, never orchestration.

### Renderer interface (proposed, adjusted to this code)

```ts
/** A renderer draws RenderFrames and knows its own camera projection. No Pixi or Three types. */
export interface Renderer {
  /** Async because Pixi's (and Three's) init and asset loading are async. */
  init(host: HTMLElement): Promise<void>;
  /** Build static world content for a session (map, scenery, car catalog). Separate from init so a
   * replay or a new map can reuse the renderer. */
  loadWorld(world: RenderWorldSetup): void;
  render(frame: RenderFrame): void;
  /** Screen pixels → world point on the ground (null if the ray misses, e.g. sky in 3D). */
  screenToWorld(x: number, y: number, camera: RenderCamera): WorldPoint | null;
  /** A key/stick direction on screen as a unit world direction, for the active camera. */
  screenDirToWorld(dx: number, dy: number, camera: RenderCamera): [number, number];
  /** Ground height under a point, for anchoring screen cues (0 on flat maps). */
  // (moves to present/ as map data in step 5; listed here while it still lives in the scene)
  resize(width: number, height: number): void;
  /** Renderer-only stats for the debug panel (graphics level, ground resolution, draw counts). */
  debugLines(): string[];
  dispose(): void;
}
```

And a frame loop the host owns, so the sim's clock never depends on a renderer:

```ts
export interface FrameLoop {
  start(onFrame: (f: { nowMs: number; deltaMs: number; fps: number }) => void): void;
  /** 0 = uncapped. The graphics frame cap sets this. */
  maxFps: number;
  stop(): void;
}
```

`RenderFrame` is the union of the four existing view inputs, cleaned up so positions are world
coordinates with a height, never screen pixels:

```ts
export interface RenderFrame {
  timeSec: number;
  view: 'iso' | 'topdown';
  camera: RenderCamera;               // {x, y, zoom, width, height} (+ yaw later)
  world: WorldSceneInput;             // what iso/worldScene takes today, minus Pixi
  overlay: OverlayFrame;              // ScreenOverlayInput with world anchors {x, y, z}
  minimap: MinimapFrame | null;
  toggles: { mapOverlay: boolean; zones: boolean; minimap: boolean; cones: 'faint' | 'on' | 'off' };
}
```

This is derived each frame from `sim.state` plus interpolation; it is not a second state store.
Presentation events (`PresentationEvent`: notice, sound, flash, floater) are derived from
`SimEvent`s in `present/events.ts`; the orchestrator routes notices to the HUD, sounds to audio,
and flashes into the next `RenderFrame` as ages.

## Refactoring sequence

Each step is one PR, keeps the game playable and looking the same, runs `npm run check`, and adds
or tightens a dependency-cruiser rule. Steps marked *low conflict* touch little that the open PR
stack touches; *high conflict* steps rewrite parts of `gameClient.ts` that every open PR edits.

| Step | PR | Conflict | Lint rule added |
|---|---|---|---|
| 0 | This audit. | none | — |
| 1 | **Host loop and renderer lifecycle seam.** `FrameLoop` (requestAnimationFrame, with `maxFps`) replaces `app.ticker` in `main.ts` and `replay.ts`; `createApp`/`showFatal` become a `PixiHost` behind a `GameView` handle (`init`, `canvas`, `showFatal`, `dispose`). Apps stop importing Pixi. Boundary tests: sim and config have no renderer imports; apps have none. | low | `apps-no-pixi` |
| 2 | **Map facts out of the scene.** Height field, `MapTiles` and obstacle lookup become a renderer-free `present/worldFacts.ts` (split `iso/height.ts` into data and drawing); `CAR_HEIGHT`, `SIGN_TOP_Z` and figure heights move to `present/dimensions.ts`; client URL flags parsed in one `clientOptions.ts`. | medium (`worldScene.ts`, `towns.ts`) | `present-no-pixi` |
| 3 | **Car layout interpretation.** `present/carLayout.ts`: per template, the cells as kinds (wall, window, prop, seat, floor patch, door), heights, side door spans, entry points, ladders, reachability (from `carScene`). `interior.ts`, `worldScene.ts`, `topdown/worldView.ts` and `carScene.ts` draw from it. Templates stay authoritative; nothing is hand-copied. | medium (`worldScene.ts`, `outside.ts` in #65) | (covered by `present-no-pixi`) |
| 4 | **Renderer interface and RenderFrame.** `render/types.ts`; move Pixi files under `render/pixi/`; `PixiRenderer` owns the scenes, transforms, `LowResPass`, culling corners and projection of overlay anchors; `gameClient` builds a `RenderFrame` (`present/frame.ts`) and calls `renderer.render(frame)`. | **high** | `pixi-only-in-render-pixi` (with a short allowlist) |
| 5 | **Input and coordinates.** `KeyboardSource` + wheel + (future) pointer as `InputSource`s; `MapContext.keyDirToWorld` asks the renderer/camera; pointer → world through `renderer.screenToWorld`. Tests that commands are identical for a scripted key sequence. | medium | `input-no-pixi` |
| 6 | **Presentation events.** `noticeFor` and the state-driven flashes become `present/events.ts` (`SimEvent` → `PresentationEvent[]`), unit-tested against today's notice text. | high (`noticeFor` is edited by most open PRs) | — |
| 7 | **Debug split.** Sim debug lines (`present/debug.ts`, adds actor count) vs `renderer.debugLines()`; overlays (zones, cones, map) as frame toggles. | medium | — |
| 8 | **Strict boundaries + docs.** Remove the allowlist, add a vitest boundary test that scans imports, update `docs/technical-design.md` "Renderer, input and UI", and write "Adding a second renderer". | low | final rules |

### Progress

| Step | Status | What landed |
|---|---|---|
| 0 | PR #94 | This audit. |
| 1 | PR #95 (stacked on #94) | `render/types.ts` (`RenderView`, `FrameTiming`), `render/pixi/view.ts` (`PixiView`, `createPixiView`, `pixiApp`). `main.ts` and `replay.ts` hold a `RenderView` and loop on `view.onFrame`; Pixi's ticker still paces frames, so nothing changes on screen. Rules `apps-no-renderer-libs`, `render-boundary-no-renderer-libs`, `pixi-only-in-renderer-files` (ratchet). Tests `client/test/renderView.test.ts`, `client/test/boundaries.test.ts`. |
| 2 | PR #96 (stacked on #95) | `present/` folder: `tiles.ts` and `obstacle.ts` moved in, the height field split out of `iso/height.ts` into `present/heightField.ts`, and `present/worldFacts.ts` (`createWorldFacts`: tiles, height field, `groundZ`, `obstacleAt`). The game client builds the facts once and hands them to `createWorldScene`; cue heights and crash notices read them instead of the scene. `WorldScene.groundZ/tiles/obstacleAt` stay as deprecated pass-throughs until step 4 so open branches that call them still compile. Rule `present-is-renderer-free` (depcruise) plus an ESLint ban on DOM globals in `present/`. Test `client/test/worldFacts.test.ts`. |
| 3 | PR #97 (stacked on #96) | `present/carLayout.ts`: each template cell as `floor`, `patch` or `box` with its height and footprint (barrels narrower), the side door spans drawn outside, and `reachableFrom` (moved from `carScene.ts`), cached per template. `iso/interior.ts` draws from the layout, `doorSpans` in `iso/worldScene.ts` delegates to it, `carScene.ts` and `topdown/worldView.ts` take `colourOf`/`reachableFrom` from it. Templates and the cell catalog stay the only source. Test `client/test/carLayout.test.ts` runs every real template: shapes and heights follow the catalog, each boarding door lies in a drawn door span, each entry reaches its own cell. A one-off check (not committed) confirmed the old and new code give identical heights, shapes, door spans and reachability for all 14 templates. |
| 4 | PR (stacked on #99) | Added renderer-neutral `RenderFrame`/`Renderer` contracts and `PixiRenderer`; moved Pixi modules under `render/pixi/`. `gameClient` now injects a renderer and submits a `RenderFrame` literal each frame (a `present/frame.ts` wrapper was dropped: it only returned its argument and made `present/` import `render/types.ts`). The renderer owns scene transforms, culling, projection, minimap, pointer listener cleanup and renderer debug lines. `RenderView.onDispose` and host frame timing keep lifecycle and clocks behind the view interface. |
| 5 | PR #98 (stacked on #97) | `projection.ts` gains `ViewProjection` (`worldToScreen`, `screenToWorld`, `keyDirToWorld`) with `isoProjection`, `topdownProjection` and `viewProjection(mode, camera)`; `TOPDOWN_PX` moves there. The game client's inline top-down formulas, its `project` closure, the screen-corner culling box and the input mapper's key directions all go through the active view's projection, so a rotated or 3D camera is one more implementation. `input.ts`: `WheelSource` (the wheel was an inline listener) and `dispose()` on it and `KeyboardSource`. Rule `input-and-projection-renderer-free`. Tests `client/test/viewProjection.test.ts` (round trips, identical to the old iso functions and the old inline top-down formula) and `client/test/inputSources.test.ts` (keys, wheel, dispose). Pointer: rock aiming (#68, merged in) turns the mouse into a world point through `renderer.screenToWorld`; step 4 moves pointer listeners and their cleanup into the active renderer. |
| 6 | Same PR as step 4 | `present/events.ts` maps `SimEvent` plus explicit presentation context to notices, sound effects, heat indicators and flash descriptors. `gameClient` applies those effects and retains only event-sequence bookkeeping and non-event notices. Focused mapping tests cover contextual text, timing, heat, sounds and day/run outcomes. |
| 7 | PR #99 (stacked on #98) | `present/debug.ts`: the debug readout is three groups, game (sim, config and map facts, plus a new actor count), view (view mode, zoom, overlays, sight cones, audio) and renderer (`rendererDebugLines`: frame times, fps, graphics level, ground resolution, frame cap), then the host's recent events. The panel shows them in that order, so fps and graphics moved to the bottom and the cones/audio notes left the guards and countdown lines. Step 4 now makes the renderer group `Renderer.debugLines()` and puts overlays (zones, cones, map) in frame toggles. Test `client/test/debugReadout.test.ts`. |
| 8 | PR (stacked on steps 4 and 6) | Removed the Pixi allowlist in favor of backend-folder rules; only the package entry (`index.ts`) may import a backend folder, and backends never import each other (`backends-only-through-the-package-entry`, `backends-do-not-share-code`); the boundary test checks renderer-library locations, backend folders, and that `present/` imports nothing else in the client. Updated `docs/technical-design.md` with the renderer contracts and second-renderer guidance. |

Step 1 note: the plan above suggested a hand-written requestAnimationFrame loop. Keeping Pixi's
ticker behind `RenderView.onFrame` instead keeps the frame cap (`ticker.maxFPS`) and the
`deltaMS`/`elapsedMS` meaning exactly as they are; a second renderer implements `onFrame` with
requestAnimationFrame. The game client still reads `app.ticker` for the frame cap and frame times
until step 4.

Step 2 note: moving `CAR_HEIGHT`, `SIGN_TOP_Z` and the page URL flags (`?carHeight=`,
`?farDetail=`, `?landBands=`) out of `iso/worldScene.ts` and `iso/towns.ts` was left for step 4:
PR #92 edits the lines right next to them and adds new uses, so moving them now would only make
conflicts. Step 2 kept to the map facts, which no open PR touches.

**Order after the feature stack:** after #65 and #100 merged, #95-#99 were rebased onto fresh
`origin/main`. Steps 4 and 6 follow in one PR stacked on #99; step 8 is a PR stacked on that.

## Risks

- **Merge conflicts** with the open stack (above). Mitigation: order, and move files with `git mv`
  in a commit of their own so rename detection carries edits across.
- **Frame pacing.** Pixi's ticker skips frames for `maxFPS` in a specific way (the 1.06 factor in
  `gameClient.ts`); a hand-written `FrameLoop` must reproduce the cap and `elapsedMS`/`deltaMS`
  semantics, or the Auto graphics level and the 30 fps cap will behave differently.
- **Performance.** `render()` is tuned (culling once per zoom ease, cached slice drawings, depth
  bands). Building a `RenderFrame` must not add per-frame allocations beyond what exists; reuse
  objects where today's code does.
- **Visual drift.** Moving anchor projection from the orchestrator into the renderer must give
  identical pixels; compare screenshots at fixed seeds before and after.
- **Determinism.** None of these steps touch `packages/sim`; the golden replay test and replay
  hash checks must stay green. If a step ever needs a sim change (e.g. a `jumpLanding` query), it
  becomes its own PR.

## Testing requirements (every step)

1. `npm run check` (typecheck, lint, depcruise, validate, maps:check, cars:check, vitest including
   the golden replay and bot sweeps).
2. `npm run build` (Vite) and a headless boot in Chromium: the page reaches a frame with no console
   errors, for `?map=alpha-flats`, `?map=line`, `?car=mail-car-a` and a replay.
3. Screenshots before and after at fixed `?seed=&groundSeed=` in iso and top-down, riding and
   aboard; pixel diff should be zero or explained.
4. Manual playtest list on the PR preview (riding, commit, boarding, aboard, roof, extraction, view
   toggles, zoom, graphics level G, frame cap J, minimap, debug panel, replay viewer).

## Files that should stay untouched

- Everything under `packages/sim/**` (rules, determinism; enforced by existing rules).
- `packages/config/**` schemas and `packages/content/**` data, including the generated
  `packages/content/base/car-templates.json` and generated maps (never hand-edit; regenerate with
  `npm run cars` / `npm run maps`).
- `packages/tools/src/cars/**` and `maps/**` (the Tiled pipeline).
- `packages/mapgen/**`.
- Golden fixtures under `packages/tools/test/fixtures/` (only `npm run golden:update`, and only
  for an intended sim change, which none of these steps are).

## Remaining Pixi dependencies after step 8 (expected)

Only `packages/client/src/render/pixi/**` and its tests import `pixi.js`. A second renderer adds
`render/three/**` implementing the same `Renderer`, picked by a URL option, and reuses `present/`
(frame builder, car layouts, world facts, presentation events) unchanged.
