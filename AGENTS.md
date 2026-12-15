# UX/UI to Next.js Sync Rules (`AGENTS.md`)

โปรเจกต์ **Young FTI ELITE 11 (YICC)** เชื่อมกับ Repo แยกของทีม UX/UI (`../yicc-ux-ui`) ผ่าน `.design-sync.json` + `scripts/design-sync.mjs` เพื่อ Sync เฉพาะความเปลี่ยนแปลงของ UI ลง Presentation Components (`*.view.tsx`) โดยไม่กระทบ Supabase, LINE LIFF, Auth หรือ Business Logic เดิม (อ้างอิง Design System ใน `DESIGN_SYSTEM.md`)

## กติกาบังคับเมื่อ Sync UI

1. **อ่านเฉพาะ Diff ข้าม Repo ผ่านสคริปต์ (หรือเรียกใช้ Skill `design-sync`)**
   - รัน `npm run design:status` และ `npm run design:diff` เพื่อดูเฉพาะส่วนที่เปลี่ยนและ `## Impacted Presentation Views`
   - หลังแก้เสร็จ รัน `npm run design:verify` (`npm run build && npm run design:mark-synced`)
2. **แก้เฉพาะ JSX/Tailwind ใน `*.view.tsx` เท่านั้น**
   - คง `data-ui-id`, props binding, `Link href`, และ Luxury Obsidian/Gold tokens ตาม `DESIGN_SYSTEM.md`
3. **ห้ามแตะ Logic / Auth / LIFF / API**
   - ห้ามแก้ `src/contexts/LiffContext.tsx`, `src/lib/*`, `src/app/api/*`, หรือ state/hooks ใน `src/app/page.tsx`

## ตารางจับคู่ `data-ui-id` → Presentation View

| `data-ui-id` | ไฟล์ Presentation View | Container / Logic ที่ควบคุม |
| --- | --- | --- |
| `home-hero-stage` | `src/components/home/HeroStage.view.tsx` | `src/app/page.tsx` |
| `home-upcoming-schedule` | `src/components/home/UpcomingSchedule.view.tsx` | `src/app/page.tsx` |
| `home-privileges-carousel` | `src/components/home/PrivilegesCarousel.view.tsx` | `src/app/page.tsx` |
| `home-sponsor-deals` | `src/components/home/SponsorDeals.view.tsx` | `src/components/home/SponsorDeals.view.tsx` |
| `home-feature-shortcuts` | `src/components/home/FeatureShortcuts.view.tsx` | `src/app/page.tsx` |
| `home-yconnect-band` | `src/components/home/YConnectBand.view.tsx` | `src/app/page.tsx` |
| `home-footer` | `src/components/layout/Footer.tsx` | `src/components/layout/Footer.tsx` |
| `global-bottom-nav` | `src/components/layout/BottomNavigation.tsx` | `src/components/layout/BottomNavigation.tsx` |
| `directory-list` | `src/app/directory/page.tsx` | `src/app/directory/page.tsx` |
| `events-list` | `src/app/events/page.tsx` | `src/app/events/page.tsx` |
| `news-feed` | `src/components/news/NewsFeed.view.tsx` | `src/app/news/page.tsx` |
| `notifications-feed` | `src/app/notifications/page.tsx` | `src/app/notifications/page.tsx` |
| `privileges-header` | `src/app/privileges/page.tsx` | `src/app/privileges/page.tsx` |
| `privileges-sponsors` | `src/app/privileges/page.tsx` | `src/app/privileges/page.tsx` |
| `privileges-hub` | `src/app/privileges/page.tsx` | `src/app/privileges/page.tsx` |
| `sponsor-header` | `src/app/sponsors/[id]/page.tsx` | `src/app/sponsors/[id]/page.tsx` |
| `sponsor-deals` | `src/app/sponsors/[id]/page.tsx` | `src/app/sponsors/[id]/page.tsx` |
| `member-profile` | `src/app/profile/page.tsx` | `src/app/profile/page.tsx` |
| `theme.css` | `src/app/globals.css` | Global Theme |

## Skills ที่มีให้เรียกใช้

- **`design-sync`** (UX/UI → Next.js): ดึง diff จาก `../yicc-ux-ui` ลง `*.view.tsx`
- **`design-sync-back`** (Next.js Hotfix → UX/UI): Backport การแก้ UI เร่งด่วนใน `*.view.tsx` กลับไปสร้าง Branch/Commit ใน `../yicc-ux-ui` พร้อม `[skip-design-sync]`
