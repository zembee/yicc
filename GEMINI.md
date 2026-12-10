@AGENTS.md

## Gemini CLI / Antigravity Notes
- Skills are located in `.agents/skills/` (also linked at `.gemini/skills/`):
  - `design-sync`: Sync UI diffs from `../yicc-ux-ui` into `*.view.tsx`
  - `design-sync-back`: Backport urgent `*.view.tsx` hotfixes to `../yicc-ux-ui` on a `sync/hotfix-*` branch
- Always inspect `npm run design:status` and `npm run design:diff` before editing `*.view.tsx`, and finish with `npm run design:verify`.
