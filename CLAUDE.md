# Notes for Claude

Standing rules from Devlin for any Claude session working on this repo. They match the instructions
in the claude.ai project; keep the two in step when either changes.

## Branches

Name every new branch after the phase, milestone and goal, keeping the `claude/` prefix, e.g.
`claude/phase-1-m3-boarding-health`. Never use generic names like `claude/project-thread-xxxx`.

## Pull requests

- **Manual testing checklist.** Every pull request gets a manual testing checklist as a PR comment
  that Devlin can work through to confirm the behavior makes sense and nothing broke. Whenever you
  push updates to the PR, update that checklist comment to match. Before editing, re-read the current
  comment from GitHub and keep every item Devlin already checked off as checked (`[x]`). Only uncheck
  an item if its behavior actually changed in the push, and say so next to it. Never regenerate the
  checklist from scratch with all boxes empty.
- **Preview links.** In PR descriptions, checklists and playtest comments, include direct links into
  the PR preview (`https://devlinjunker.github.io/train-robber/pr-preview/pr-<n>/`) that open the
  exact setup to test: the specific map, seed, preset, variants and `?set=` values for each item.
  Also link each relevant experiment on the preview's Playtests page focused on it
  (`playtests.html?exp=<id>&pr=<n>`, which shows only that experiment and its runs). Every such link
  carries the PR number (`?pr=<n>`) so experiments opened from it can "Send to PR" back to that PR.
  Use plain Markdown links (GitHub strips `target="_blank"` in PR text).
- **Playtest questions.** When a PR comes with playtest questions, also post a template PR comment
  listing each question with a blank answer area Devlin can fill in. Do not commit a file for this.
  Keep the comment in sync when the questions change.
- **Merge main before handing a PR over to test.** A PR with conflicts against main does not deploy
  its preview, so merge main in and resolve conflicts before asking Devlin to test.

## Other standing rules

- **Versioning:** the game version is `0.<phase>.<milestone>`; each phase or milestone PR bumps it.
- **When unsure, make it a config value** to playtest rather than hard-coding a choice.
- **Playtests page:** a PR adds its new run numbers to one run-list view (Robbery, Boarding, All) and
  the expanded run, never as a new column in every table.
- **Decided values:** ask Devlin before changing any decided value in docs/technical-design.md.

## Debug and playtest-only controls

Any change that adds a debug key, URL option (`?name=`), preset, variant, playtest config switch or
Playtests page feature must, in the same PR:

1. Add a row to [docs/before-release.md](docs/before-release.md) with what it does, where it lives and
   its fate (remove, dev flag, options menu, merge into a mechanic, or keep).
2. Tag the code with a `// dev-only: <fate>` comment so `grep -rn "dev-only:"` finds it.
3. Mention it in the PR's manual testing checklist.

When a PR merges, move its rows from "Added by open PRs" into the main tables of that doc.
