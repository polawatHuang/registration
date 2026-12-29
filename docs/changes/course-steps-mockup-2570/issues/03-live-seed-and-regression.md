---
title: ปล่อยเนื้อหาและภาพ mockup course/steps ครั้งเดียว
status: done
depends: [01, 02]
---

## เป้าหมาย
ระบบมูลนิธิได้รับภาพและเนื้อหา course/steps แบบ mockup 2570 ครั้งเดียว โดยไม่ทับหน้าที่ Admin เคยบันทึก และชุดติดตั้งลูกค้าใหม่ไม่รับข้อมูลนี้อัตโนมัติ

## เกณฑ์ยอมรับ
- [x] อัปเดต asset/หน้า `course` และ `steps` จาก manifest ด้วย transaction เดียว
- [x] ใช้ธง seed ครั้งเดียวที่เกี่ยวข้อง; รันซ้ำและรันพร้อมกันไม่เปลี่ยนเนื้อหาหรือเพิ่ม asset ซ้ำ
- [x] อัปเดตเฉพาะหน้าที่ `updated_by = NULL`; หน้าที่ Admin เคยบันทึกข้ามและรายงานชื่อหน้า
- [x] หน้า course/steps ใช้ `เจาะลึกครบ ทั้ง 13 หลักสูตร` ตาม DOCX
- [x] หน้า course/steps ไม่แสดงคำ "ผู้ประสานงาน" หรือกล่อง "สอบถามข้อมูลเพิ่มเติม"
- [x] asset ที่เก็บแล้วและไม่มีหน้าใดอ้างถึงถูกลบเฉพาะกรณีปลอดภัย
- [x] หาก transaction ล้ม seed rollback ทั้ง asset หน้าและธง
- [x] ทดสอบ seed, rerun, rollback, หน้า Admin-edited และหน้าไม่มีการแก้ใน `backend/tests/site-seed.test.js`
- [x] เอกสาร database/handover ครอบคลุม seed ครั้งเดียวเดิม ไม่พบ schema เปลี่ยนเพิ่ม

## ไฟล์ที่น่าจะแตะ
- `backend/src/services/siteSeedService.js`
- `backend/database/seeds/project-website/`
- `backend/tests/site-seed.test.js`
- `backend/tests/site-pages.test.js`
- `docs/database.md`
- `docs/handover.md`

## คำถามที่ยังเปิด
- ไม่สร้างเลขบัญชี ชื่อบัญชี QR หรือกำหนดการใหม่โดยเดา
- ภาพที่กล่าวว่าผิดและสลับกันรอคู่ไฟล์เป้าหมายชัดเจน

## การตัดสินใจ (Decided)
- ใช้ `site_pages`, `site_assets` และ system setting ธงครั้งเดียว ไม่เพิ่ม migration/schema
- ชุดติดตั้งลูกค้าใหม่ไม่รับ seed ของระบบมูลนิธิอัตโนมัติ
- โครง seed รองรับหน้า Admin-edited โดยตรวจ `updated_by`
