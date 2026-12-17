// Dependency rules from docs/technical-design.md ("Dependency rules").
// Run with `npm run deps`; part of `npm run check` and CI.
module.exports = {
  forbidden: [
    {
      name: 'sim-is-standalone',
      comment: 'packages/sim must not import the renderer, game, tools or any other workspace package.',
      severity: 'error',
      from: { path: '^packages/sim/src' },
      to: { path: '^(apps/|packages/(?!sim/))|(^|node_modules/)(pixi\\.js|three)(/|$)' },
    },
    {
      name: 'sim-no-node-builtins',
      comment: 'The sim runs in the browser and on a server; it does no I/O.',
      severity: 'error',
      from: { path: '^packages/sim/src' },
      to: { dependencyTypes: ['core'] },
    },
    {
      name: 'config-no-renderer-game-tools',
      severity: 'error',
      from: { path: '^packages/config/src' },
      to: { path: '^(apps/|packages/(tools|client)/)|(^|node_modules/)(pixi\\.js|three)(/|$)' },
    },
    {
      name: 'client-no-game-tools',
      comment: 'packages/client draws the sim and maps input; it never imports the game app or the tools.',
      severity: 'error',
      from: { path: '^packages/client/src' },
      to: { path: '^(apps/|packages/tools/)' },
    },
    {
      name: 'apps-no-renderer-libs',
      comment: 'The host app drives the game through the client and its RenderView; it never imports a renderer library (renderer-decoupling-audit.md step 1).',
      severity: 'error',
      from: { path: '^apps/' },
      to: { path: '(^|node_modules/)(pixi\\.js|three)(/|$)' },
    },
    {
      name: 'render-boundary-no-renderer-libs',
      comment: 'render/types.ts is the renderer boundary: no Pixi or Three types may leak through it.',
      severity: 'error',
      from: { path: '^packages/client/src/render/types\\.ts$' },
      to: { path: '(^|node_modules/)(pixi\\.js|three)(/|$)' },
    },
    {
      name: 'present-is-renderer-free',
      comment: 'present/ holds what every renderer builds from (world facts, later layouts and frames). It imports only present/, sim and config: never pixi.js, three, a renderer folder or the orchestrator (renderer-decoupling-audit.md step 2).',
      severity: 'error',
      from: { path: '^packages/client/src/present/' },
      to: { path: '^packages/client/src/(?!present/|render/types\\.ts$)|(^|node_modules/)(pixi\\.js|three)(/|$)' },
    },
    {
      name: 'input-and-projection-renderer-free',
      comment: 'Input sources, the input mapper and the view projections turn devices into commands and screen into world for any renderer; they never import a renderer or its scenes (renderer-decoupling-audit.md step 5).',
      severity: 'error',
      from: { path: '^packages/client/src/(input|projection)\\.ts$' },
      to: { path: '^packages/client/src/(iso|topdown|render/pixi)/|^packages/client/src/(gameClient|carScene|screenOverlay|minimap|lowResPass)\\.ts$|(^|node_modules/)(pixi\\.js|three)(/|$)' },
    },
    {
      name: 'renderer-libraries-only-in-backends',
      comment: 'Renderer libraries belong only to their own implementation folders; renderer-neutral client code cannot import them (renderer-decoupling-audit.md step 8).',
      severity: 'error',
      from: {
        path: '^packages/client/src/',
        pathNot: '^packages/client/src/render/(pixi|three)/',
      },
      to: { path: '(^|node_modules/)(pixi\\.js|three)(/|$)' },
    },
    {
      name: 'three-outside-pixi',
      severity: 'error',
      from: { path: '^packages/client/src/render/pixi/' },
      to: { path: '(^|node_modules/)three(/|$)' },
    },
    {
      name: 'pixi-outside-three',
      severity: 'error',
      from: { path: '^packages/client/src/render/three/' },
      to: { path: '(^|node_modules/)pixi\\.js(/|$)' },
    },
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)dist/' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.base.json' },
    combinedDependencies: true,
    enhancedResolveOptions: { exportsFields: ['exports'], conditionNames: ['import', 'require', 'node', 'default', 'types'] },
  },
};
