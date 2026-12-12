---
title: ย้ายฟอร์มไป /apply.html และใช้เมนูบน/ท้ายเว็บชุดเดียวทุกหน้า
status: todo
depends: []
---

## เป้าหมาย
ฟอร์มสมัครอยู่ที่ `/apply.html` ทุกลิงก์สมัคร (Rich Menu อีเมล LINE ปุ่มในเว็บ) ชี้หน้าฟอร์ม `/` เป็นหน้าแรกเบื้องต้น (หัวข้อจากแบรนด์ ปุ่มสมัคร รุ่นที่เปิดรับ) และทุกหน้าของผู้สมัครมีเมนูบน/ท้ายเว็บชุดเดียวที่เซิร์ฟเวอร์แทรกให้ (spec ข้อ 1 บางส่วน, 4, 5 บางส่วน, 6)

## เกณฑ์ยอมรับ
- [ ] `/apply.html` ทำงานเหมือนฟอร์มเดิมทุกอย่าง การทดสอบฟอร์มเดิมผ่านโดยเปลี่ยนแค่ URL
- [ ] `GET /` ได้หน้าแรกที่มีหัวข้อ (`brand_hero_title`) ข้อความรอง ปุ่ม "สมัครเข้ารับการอบรม" ชี้ `/apply.html` และรายการรุ่นที่เปิดรับ (ไม่มีรุ่นเปิด แสดง "ยังไม่เปิดรับสมัคร ติดตามได้ทาง LINE")
- [ ] คำถามที่พบบ่อยและ JSON-LD `FAQPage` ออกจากหน้าฟอร์ม (ชั่วคราวอยู่ท้ายหน้าแรก จนกว่าใบ 05 จะย้ายไปหน้าขั้นตอนการสมัคร)
- [ ] ทุกหน้าของผู้สมัคร (`/`, apply, tracking, me, policy, privacy, certificate, 404) แทรก `{{html.siteHeader}}` และ `{{html.siteFooter}}` เมนูมี หน้าแรก และปุ่ม "เข้าสู่ระบบ" ชี้ `/me.html` เมนูหน้าปัจจุบันมี `aria-current="page"` (เมนูหน้าเนื้อหาอื่นยังไม่แสดง เพราะยังไม่มีเนื้อหา)
- [ ] ความกว้าง ≤900px เมนูยุบเป็นปุ่ม ☰ `aria-expanded` เปลี่ยนตาม กด Esc ปิดได้
- [ ] ท้ายเว็บแสดงอีเมล/LINE จากช่องทางติดต่อ ข้อความ "ระบบโดย" และลิงก์นโยบายเดิม
- [ ] ปุ่มสมัครใน Rich Menu ชี้ `/apply.html` และลิงก์สมัครในอีเมล ข้อความ LINE ปุ่มในเว็บทุกจุดชี้ `/apply.html` (การทดสอบไล่ทุกเทมเพลตแล้วไม่พบลิงก์สมัครที่ชี้ `/`)
- [ ] หน้า Rich Menu และรายการตรวจความพร้อมเตือน "เผยแพร่ Rich Menu ใหม่ เพื่อให้ปุ่มสมัครไปที่ฟอร์ม" เมื่อ Rich Menu ที่เผยแพร่อยู่ยังชี้ `/`
- [ ] `sitemap.xml` มี `/apply.html`
- [ ] ทุกหน้าที่แตะใช้ได้ที่ 390px ไม่มีการเลื่อนแนวนอน (Playwright)
- [ ] (manual) เปิดจาก LINE บนมือถือจริง กดปุ่มสมัครแล้วถึงฟอร์มในครั้งเดียว

## ไฟล์ที่น่าจะแตะ
- `frontend/index.html` → `frontend/apply.html` (ใหม่) และ `frontend/index.html` (หน้าแรกเบื้องต้น), `frontend/assets/js/form.js`, `frontend/assets/js/home.js` (ใหม่), `frontend/assets/js/site-menu.js` (ใหม่)
- `frontend/assets/css/*.css`, หน้า HTML ผู้สมัครทุกหน้า
- `backend/src/utils/brandRender.js`, `backend/src/middleware/brandHtml.js` (partial siteHeader/siteFooter)
- `backend/src/services/richMenuService.js`, `emailTemplates.js`, `notificationService.js`, `chatTemplates.js`, `readinessService.js`
- `frontend/sitemap.xml`, `backend/tests/pages.test.js`, `brand-leak.test.js` (fixture หน้าแรกเดิม → หน้าฟอร์ม), การทดสอบ Rich Menu

## คำถามที่ยังเปิด
- ไม่มี

## การตัดสินใจ (Decided)
- เมนูเป็น partial ที่เซิร์ฟเวอร์แทรก แก้ที่เดียวใช้ทุกหน้า (spec › การตัดสินใจ)
- ใบนี้ทำหน้าแรกแบบเบื้องต้นด้วยค่าแบรนด์เดิม ใบ 02 จะเปลี่ยนไปอ่านจากเนื้อหาเว็บ เพื่อให้ใบนี้ลองใช้ได้ทันทีโดยไม่ต้องรอระบบเนื้อหา
