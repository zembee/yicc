---
name: design-sync
description: >-
  Sync UI changes from ../yicc-ux-ui into YICC presentation components
  (*.view.tsx) using .design-sync.json and git diff without touching LIFF,
  Supabase, API routes, or state/business logic.
---

# Design Sync Skill (`yicc`)

1. Run `npm run design:status` and `npm run design:diff`.
2. Inspect `## Impacted Presentation Views` and `## Diff`.
3. Update ONLY the mapped `*.view.tsx` files matching each `data-ui-id` (respecting `DESIGN_SYSTEM.md`).
   - NEVER modify `src/contexts/LiffContext.tsx`, `src/lib/*`, `src/app/api/*`, or container state/logic.
4. Verify with `git diff src/` and run `npm run design:verify` (`npm run build && npm run design:mark-synced`).
