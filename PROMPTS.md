# ตัวอย่าง Prompt สำหรับฝั่งแอป (`yicc` — IDE 1)

## 1. เช็กสถานะและ Diff จากฝั่ง UX/UI (`yicc-ux-ui`)
> รัน `npm run design:status` และ `npm run design:diff` แล้วสรุปให้หน่อยว่าฝั่ง UX/UI แก้ `data-ui-id` ไหนและกระทบ `*.view.tsx` ไฟล์ไหนบ้าง

## 2. Sync UI จาก UX/UI เข้า `*.view.tsx` (ใช้ Skill `design-sync`)
> ใช้ skill `design-sync` ดึง diff ล่าสุดจาก `yicc-ux-ui` มาอัปเดตเฉพาะ `*.view.tsx` ตาม `AGENTS.md` และ `DESIGN_SYSTEM.md` ห้ามแตะ LIFF / Supabase / state ใน `src/app/page.tsx` แล้วรัน `npm run design:verify`

## 3. แยกหน้าจอเพิ่มเป็น `*.view.tsx`
> ช่วยแยก section เพิ่มจาก `src/app/page.tsx` (หรือ `/events`, `/directory`, `/privileges`) ออกมาเป็น `*.view.tsx` พร้อม `data-ui-id` และเพิ่มลง `.design-sync.json` + `AGENTS.md`

## 4. แก้ UI ด่วนในแอปแล้ว Backport กลับ HTML (ใช้ Skill `design-sync-back`)
> ใช้ skill `design-sync-back` ดึง diff ล่าสุดใน `*.view.tsx` กลับไปสร้าง branch `sync/hotfix-...` และ commit ใน `../yicc-ux-ui` พร้อม `[skip-design-sync]`
