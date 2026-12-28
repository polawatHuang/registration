---
title: อัปเดตรูปและเนื้อหาเครื่องมูลนิธิครั้งเดียว
status: done
depends: [01, 02, 03]
---

## เป้าหมาย
นำภาพและเนื้อหา 28 ธ.ค. ไปอัปเดตเครื่องมูลนิธิที่ใช้งานอยู่ครั้งเดียว โดยข้ามหน้าที่ Admin เคยบันทึก

## เกณฑ์ยอมรับ
- [x] เพิ่มธง `site_website_refresh_28_dec_2026_seeded` ใน `system_settings`
- [x] เพิ่มธง `site_home_slider_refresh_28_dec_2026_seeded` เพื่อแทนสไลด์ทั้ง 5 ภาพด้วยชุดล่าสุดที่ผู้ใช้ส่งมา
- [x] `db:migrate` และ `site:seed` รัน seed ได้ โดยใช้ transaction เดียวกับ asset และการแก้หน้า
- [x] รันซ้ำและรันพร้อมกันไม่เปลี่ยนเนื้อหาซ้ำและไม่เพิ่ม asset ซ้ำ
- [x] เพิ่ม asset เฉพาะหน้าที่จะอัปเดต; ลบ asset เดิมเมื่อไม่มีหน้าใดอ้างถึงแล้ว
- [x] อัปเดตเฉพาะหน้า `home`, `network`, `course`, `steps` ที่ `updated_by = NULL`
- [x] เปลี่ยนภาพปก course/steps ตาม manifest และอัปเดตสไลด์ทั้ง 5 ภาพตาม manifest ล่าสุด
- [x] หน้า network ใช้ข้อความ/บทบาทตาม DOCX และปิดหมวดโปสเตอร์; โปสเตอร์หน้าแรกทั้งสองภาพคงเดิม
- [x] หน้าที่ Admin เคยบันทึกข้ามและรายงานชื่อหน้าข้าม
- [x] ชุดติดตั้งลูกค้าใหม่ไม่มีเนื้อหามูลนิธิชุดนี้โดยอัตโนมัติ
- [x] หาก transaction ล้ม ธงและการเปลี่ยนหน้า/asset ถูก rollback ทั้งหมด
- [x] อัปเดต `docs/database.md` และ `docs/handover.md`
- [x] (manual) ทดสอบ seed, rerun, rollback, concurrent run และ Admin-edited page ในฐานข้อมูลจำลองผ่าน `backend/tests/site-seed.test.js`

## ไฟล์ที่น่าจะแตะ
- `backend/src/services/siteSeedService.js`
- `backend/src/utils/migrator.js`
- `backend/database/seeds/project-website/`
- `backend/tests/site-seed.test.js`
- `docs/database.md`
- `docs/handover.md`

## คำถามที่ยังเปิด
- คู่ภาพที่ลูกค้าบอกว่า “ผิดและสลับกัน” อยู่นอกขอบเขตจนกว่าจะระบุตำแหน่งและไฟล์เป้าหมาย

## การตัดสินใจ (Decided)
- ใช้ `site_pages`/`site_assets` และธงครั้งเดียว ไม่เพิ่ม migration/schema
- ใช้ธงใหม่ ไม่ใช้ซ้ำธงชุดก่อนหน้า
- แก้เฉพาะหน้า `home`, `network`, `course`, `steps` ที่ Admin ยังไม่เคยบันทึก
- คงโปสเตอร์หน้าแรกตามไฟล์เดิมรวม QR; ปิดโปสเตอร์เฉพาะหน้า network
