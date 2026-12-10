@AGENTS.md

## Claude Code Notes
- Skills are located in `.claude/skills/` (symlinked to `.agents/skills/`):
  - `design-sync`: Sync UI diffs from `../yicc-ux-ui` into `*.view.tsx`
  - `design-sync-back`: Backport urgent `*.view.tsx` hotfixes to `../yicc-ux-ui` on a `sync/hotfix-*` branch
- Always inspect `npm run design:status` and `npm run design:diff` before editing `*.view.tsx`, and finish with `npm run design:verify`.
