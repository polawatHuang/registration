---
title: ปรับหน้าขั้นตอนให้ใกล้ mockup 2570
status: done
depends: []
---

## เป้าหมาย
ผู้สมัครเห็นภาพปก ขั้นตอนสมัคร 6 ขั้น การเข้าเรียน MJUMOOC และ "เจาะลึกครบ ทั้ง 13 หลักสูตร" ตาม DOCX บน `/steps.html`

## เกณฑ์ยอมรับ
- [x] `/steps.html` แสดงภาพปกจาก asset ที่สร้างจาก `requirement-on-28-12-2026/images/ขั้นตอนการอบรม.png`
- [x] ไม่ดึงหรือเพิ่ม base64 จากไฟล์ HTML mockup ใน source หน้าจริง
- [x] แสดง 6 ขั้นสมัครและรูปแบบเรียงตาม mockup พร้อมหมายเหตุ Pre-test
- [x] แสดงขั้นเข้าเรียน MJUMOOC และเนื้อหาแนะนำหลักสูตรในลำดับที่อ่านง่าย
- [x] ข้อความโครงสร้างใช้ "เจาะลึกครบ ทั้ง 13 หลักสูตร" ตาม DOCX
- [x] ไม่นำคำ "ผู้ประสานงาน" หรือกล่อง "สอบถามข้อมูลเพิ่มเติม" มาแสดงบนหน้า
- [x] ปุ่มหรือลิงก์สมัครนำผู้ใช้ไป `/apply.html`
- [x] ความสูงภาพปก 9.8 ซม., `object-fit: cover`, มือถือไม่เลื่อนแนวนอน
- [x] (manual) จดวิธีทดสอบ desktop/mobile และลิงก์สมัครในสรุปส่งมอบ

## ไฟล์ที่น่าจะแตะ
- `backend/database/seeds/project-website/content.json`
- `backend/database/seeds/project-website/website-refresh-28-12-2026.json`
- `backend/src/services/siteSeedService.js`
- `backend/src/utils/brandRender.js`
- `frontend/assets/css/public.css`
- `backend/tests/site-pages.test.js`
- `backend/tests/site-seed.test.js`

## คำถามที่ยังเปิด
- ตัวเลขจำนวนรอบสอบและข้อมูลบัญชีชำระเงินยังไม่ยืนยัน ไม่เพิ่มในหน้า
- ไม่แก้คู่ภาพที่ลูกค้าบอกผิดและสลับจนกว่ามีตำแหน่งและไฟล์เป้าหมายชัดเจน

## การตัดสินใจ (Decided)
- ใช้ไฟล์ PNG `ขั้นตอนการอบรม.png` เป็น asset ต้นฉบับ ไม่สร้างภาพด้วย AI
- ใช้เนื้อหา 6 ขั้นที่มีอยู่ใน `site_pages` ไม่เปลี่ยนกระบวนการสมัครจริง
- ใช้คำ "เจาะลึกครบ ทั้ง 13 หลักสูตร" ตาม `Website 5 .docx`
