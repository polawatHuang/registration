---
title: เลือกสีหลัก 2 สี พร้อมตรวจ contrast แล้วทั้งเว็บเปลี่ยนสี
status: todo
depends: [01]
---

## เป้าหมาย
Super Admin เลือกสีหลักและสีรอง ระบบคำนวณสีอ่อน/เข้มเอง ตรวจ contrast ตาม WCAG AA แล้วส่ง `/brand/theme.css` ทับ CSS variable เดิม

## เกณฑ์ยอมรับ
- [ ] หน้าแบรนด์มีตัวเลือกสี 2 สี พร้อมตัวอย่างปุ่ม/หัวข้อ/แถบเมนูแบบสด และแจ้งทันทีถ้า contrast ไม่ผ่าน
- [ ] เซิร์ฟเวอร์ตรวจซ้ำ: สีต้องเป็นรูปแบบ `#rrggbb` และ contrast กับตัวอักษรที่ใช้บนสีนั้นต้อง ≥ 4.5:1 ถ้าไม่ผ่านจะไม่บันทึก
- [ ] `/brand/theme.css?v=<รุ่น>` กำหนด `--purple`, `--purple-2`, `--purple-deep`, `--lilac*`, `--green`, `--green-2`, `--green-deep` ทุกหน้า (ผู้สมัครและ Admin) โหลดไฟล์นี้ต่อจาก `base.css`
- [ ] สีสถานะ (`--success`, `--warning`, `--danger`) ไม่เปลี่ยน
- [ ] Flex LINE ที่ใช้สีธีมเปลี่ยนตาม
- [ ] ระบบเดิมได้ม่วง `#49378a` / เขียว `#168447` และสีที่คำนวณได้ตรงกับค่าเดิมใน `base.css` (หรือใกล้เคียงจนมองไม่ต่าง)
- [ ] การทดสอบ unit ของฟังก์ชันคำนวณสีและ contrast (คู่สีที่รู้ผล)
- [ ] (manual) ลองสีทดสอบ 3 ชุด (เข้ม อ่อน สด) บนหน้าหลักทุกหน้า อ่านง่าย

## ไฟล์ที่น่าจะแตะ
- `backend/src/services/brandService.js`, `backend/src/utils/color.js` (ใหม่)
- `backend/src/app.js`, `backend/src/middleware/brandHtml.js`
- `backend/src/services/notificationTemplates.js`, `chatTemplates.js`
- `frontend/assets/js/admin-brand.js`, `frontend/*.html`, `frontend/admin/*.html`
- `backend/tests/branding.test.js`

## คำถามที่ยังเปิด
- ไม่มี

## การตัดสินใจ (Decided)
- ถ้าค่าที่คำนวณให้ระบบเดิมไม่ตรงกับ `base.css` เป๊ะ ให้ใช้ค่าเดิมเป็นค่าตั้งต้นของสีย่อยเมื่อสีหลักเป็นค่าเดิม เพื่อให้เจ้าปัจจุบันเห็นเหมือนเดิมทุกพิกเซล
