# Notes for Claude

## Debug and playtest-only controls

Any change that adds a debug key, URL option (`?name=`), preset, variant, playtest config switch or
Playtests page feature must, in the same PR:

1. Add a row to [docs/before-release.md](docs/before-release.md) with what it does, where it lives and
   its fate (remove, dev flag, options menu, merge into a mechanic, or keep).
2. Tag the code with a `// dev-only: <fate>` comment so `grep -rn "dev-only:"` finds it.
3. Mention it in the PR's manual testing checklist.

When a PR merges, move its rows from "Added by open PRs" into the main tables of that doc.
