---
title: แก้ข้อความหน้าแรก คำอธิบายสำหรับ Google และคำถามที่พบบ่อย
status: todo
depends: [01]
---

## เป้าหมาย
Super Admin แก้หัวข้อใหญ่ คำอธิบายใต้หัวข้อ คำอธิบายสำหรับ Google และคำถามที่พบบ่อยได้ หน้าแรกและ JSON-LD (`WebPage`, `Course`, `FAQPage`) เปลี่ยนตาม

## เกณฑ์ยอมรับ
- [ ] หัวข้อใหญ่ (≤ 120 ตัว) คำอธิบาย (≤ 300) และคำอธิบายสำหรับ Google (≤ 160 มีตัวนับ) แก้ได้ แล้วหน้าแรก `<meta name="description">`, `og:description` และ `twitter:description` เปลี่ยนตาม
- [ ] คำถามที่พบบ่อย เพิ่ม/แก้/ลบ/เลื่อนขึ้นลงได้ ไม่เกิน 20 ข้อ คำถาม ≤ 200 คำตอบ ≤ 1,000 ตัว
- [ ] หน้าแรกแสดงคำถามตามลำดับที่ตั้ง และ JSON-LD `FAQPage` สร้างจากรายการเดียวกัน ถ้าไม่มีคำถามเลยให้ซ่อนส่วนนี้และไม่ใส่ `FAQPage`
- [ ] JSON-LD `Course` ใช้ชื่อหลักสูตรจากแบรนด์
- [ ] ข้อความทุกช่องเป็นตัวอักษรธรรมดา HTML/สคริปต์ไม่ทำงาน ขึ้นบรรทัดใหม่ได้
- [ ] ระบบเดิมได้ข้อความและคำถามที่พบบ่อยเหมือนที่อยู่ใน `index.html` ตอนนี้ (migration ย้ายค่ามา)
- [ ] JSON-LD ผ่านการตรวจรูปแบบ (parse เป็น JSON ได้และมี `@type` ครบ) ในการทดสอบ
- [ ] (manual) ตรวจด้วย Rich Results Test ของ Google หลังขึ้นเครื่องจริง

## ไฟล์ที่น่าจะแตะ
- `backend/database/migrations/015_brand_home.sql` (ใหม่: ย้ายข้อความและคำถามที่พบบ่อยเดิมจาก `index.html` มาเป็นค่าของระบบเดิม)
- `backend/src/services/brandService.js`, `backend/src/middleware/brandHtml.js`
- `frontend/index.html`, `frontend/assets/js/admin-brand.js`
- `backend/tests/branding.test.js`

## คำถามที่ยังเปิด
- ไม่มี

## การตัดสินใจ (Decided)
- คำถามที่พบบ่อยเก็บเป็น JSON ใน `brand_faq_json` เพราะเป็นรายการสั้น อ่านพร้อมกันทั้งชุด และไม่ต้องค้นหา
