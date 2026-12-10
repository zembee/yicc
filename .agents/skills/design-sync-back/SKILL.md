---
name: design-sync-back
description: >-
  Backport urgent UI/CSS/copy hotfixes from YICC *.view.tsx components back into
  ../yicc-ux-ui on a dedicated sync/hotfix-* branch with [skip-design-sync].
---

# Reverse Design Sync Skill (`yicc`)

1. Inspect `git diff -- 'src/**/*.view.tsx'` (or `HEAD~1..HEAD`). Ignore logic/API/LIFF files.
2. Read `.design-sync.json` to locate `../yicc-ux-ui`.
3. Create a branch `sync/hotfix-<ui-id>-<short-slug>` in `../yicc-ux-ui`.
4. Apply only visual/markup/copy changes to the matching HTML block in `home.html` (`className` → `class`, keep static mock content).
5. Commit with `sync(<ui-id>): backport hotfix from yicc@<short-sha> [skip-design-sync]`.
6. Remind Dev to run `npm run design:mark-synced` once merged into UX/UI `main`.
