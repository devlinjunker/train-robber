# Dev-only module splitting

**Status: proposal.** This starts a plan; it does not change the game or settle release behavior.
[Before release](../../before-release.md) remains the inventory and source of truth for each
control's fate. Ask Devlin before changing decided values in [technical design](../../technical-design.md).

## Goal

Make playtest-only functionality easy to find, keep available in playtest builds, and exclude or
disable reliably in a future release build. Preserve existing behavior during the migration.

## Proposed boundaries

Use a few modules in the packages that own the behavior, rather than one file for the whole game:

- **Game app:** parse playtest URL overrides and host replay, car-viewer and Playtests entry points.
- **Client:** dev-only bindings, debug actions and overlays. Keep normal input and player settings
  separate; for example, mute and graphics may become options rather than disappear.
- **Content:** keep presets, variants and experiments in their existing folders, but control which
  content is included in each build.
- **Simulation:** preserve the standalone, deterministic sim and existing log/replay compatibility.
  Decide at the release boundary how debug commands are rejected without breaking playtest replays.

The normal game should receive the settings or callbacks it needs, not depend on dev UI. The
playtest entry point can wire the two together. Exact module names and interfaces are not decided.

## Build and enforcement

- Investigate an explicit **build-time** playtest/release selection; do not assume Vite's normal
  development mode is the same thing as a playtest build. PR previews need playtest features.
- Arrange entry points and imports so release output excludes dev-only modules and pages where
  practical, rather than merely hiding controls. Verify the built output; a conditional alone does
  not prove code or content was excluded.
- Extend the existing dependency checks to keep ordinary modules from importing dev-only modules,
  with explicit composition points. Preserve the existing package dependency rules.
- Add tests for both builds: representative dev keys, URL overrides and tools still work in
  playtest builds; release builds ignore or reject them, including debug sim commands. Check that
  normal controls and intended player settings still work.
- Check the release build for excluded entry points and content, including Playtests and experiments.
  If a structured control registry is introduced, check it against the inventory and actual entry
  points. A registry or comment by itself cannot detect every new, unregistered control.
- Continue the inventory, code-tag and PR checklist rules in [AGENTS.md](../../../AGENTS.md) until
  an agreed replacement is implemented. Review is still needed to identify new debug-only behavior.

## Incremental migration

Wait to start implementation until #95–#99 and #104–#105 have merged, then revisit the affected
code and this plan against the updated main branch. #104 is already merged.

1. Inventory the current entry points and group controls by their existing release fate. Separate
   player options and real mechanics from playtest-only controls.
2. Design and test the build boundary and release defaults without changing playtest behavior.
3. Move URL handling, bindings and tools in small groups, with focused tests and inventory updates.
4. Handle sim command rejection, content inclusion and replay/log compatibility explicitly; verify
   existing logs and golden replays before changing any format or deterministic behavior.
5. Add dependency and release-output checks to CI, then verify both builds and update the
   contributor instructions to match the implemented architecture.

## Release direction

Agreed with Devlin on 2026-12-17; these describe the intended release boundary, not current behavior:

- Keep the replay viewer and existing playtest logs in playtest builds only. Playtest builds continue
  to accept debug commands in old replays; release builds reject debug sim commands.
- Offer mute, graphics quality, the frame cap and crouch mode as player options. In release, mute,
  graphics and frame cap use the options menu rather than their current keyboard shortcuts.
- Ship only maps selected for the game, not the test-map collection. The specific release maps
  remain to be selected.
- Use a separate, clean release save rather than carrying playtest saves forward.
- Use one curated release configuration; its values will be chosen later.
- Use the remaining fates in [Before release](../../before-release.md) as the working baseline,
  asking Devlin before changing ambiguous behavior.

## Questions to resolve

- Which maps and configuration values should be selected for release?
- How should release builds reject debug sim commands while playtest replays remain compatible?
- Which checks can be automated reliably, and which remain manual review?
