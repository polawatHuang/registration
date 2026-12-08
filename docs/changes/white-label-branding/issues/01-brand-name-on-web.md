---
title: Super Admin ตั้งชื่อเว็บและชื่อหน่วยงาน แล้วหน้าเว็บทุกหน้าเปลี่ยนตาม
status: done
depends: []
---

## เป้าหมาย
วางแกนของระบบแบรนด์ทั้งหมด และทำให้ใช้ได้จริงกับเรื่องแรก คือ **ชื่อ**
- migration ตาราง `brand_assets` และ key `brand_*` (แยกระบบเดิมกับระบบใหม่)
- `brandService` พร้อมแคช
- สิทธิ์ `branding.manage`
- หน้า Admin "แบรนด์" ช่องชื่อเว็บ ชื่อเต็ม/คำโปรย และชื่อหน่วยงาน
- middleware เติมค่าลงหน้า HTML ทุกหน้า
- หัวเว็บ (`shell.js`) และหัว Admin (`admin.js`) ใช้ชื่อจากแบรนด์
- เอา `register.cipacmeeting.com` ออกจากไฟล์ HTML (canonical/og ใช้ `APP_URL`)

## เกณฑ์ยอมรับ
- [x] `db:migrate` บนฐานข้อมูลที่มี `applications` หรือ `training_sessions` อยู่แล้ว ได้ `brand_name` = "E-Training" และค่าเดิมทุกช่อง ส่วนฐานข้อมูลใหม่ได้ค่าตั้งต้นที่เป็นกลาง ("ระบบรับสมัครอบรม") และรัน migrate ซ้ำแล้วไม่ทับค่าที่ตั้งไว้
- [x] Super Admin เห็นเมนู "แบรนด์" ส่วน Admin ไม่เห็น และเรียก `PUT /api/v1/admin/brand` แล้วได้ 403
- [x] บันทึกชื่อใหม่แล้ว title, หัวเว็บ, ท้ายเว็บ, หัว Admin, `og:site_name`, canonical และ JSON-LD `Organization`/`WebSite` ของทุกหน้าเปลี่ยนทันที โดยไม่ต้องรีสตาร์ต
- [x] canonical และ `og:url` สร้างจาก `APP_URL` ไม่มีคำว่า `cipacmeeting` ในไฟล์ใต้ `frontend/`
- [x] ชื่อเว้นว่าง ยาวเกิน 40 ตัว (ชื่อเต็มเกิน 120) ถูกปฏิเสธพร้อมบอกว่าช่องไหนผิด
- [x] ค่าที่มี `<script>`, `"` หรือ `</title>` แสดงเป็นตัวอักษรทั้งใน HTML และใน JSON-LD
- [x] ปุ่ม "คืนค่าเดิม" รายช่องได้ค่าตั้งต้น และทุกการบันทึกเขียน Audit `brand.update` พร้อมรายชื่อช่องที่เปลี่ยน
- [x] หน้า HTML ส่ง `Cache-Control: no-cache` พร้อม ETag ตามรุ่นแบรนด์ คำขอซ้ำได้ 304
- [x] `GET /api/v1/catalog/brand` ไม่ต้องล็อกอิน และคืนเฉพาะค่าสาธารณะ
- [x] `npm run pages` (stamp) ยังทำงานกับหน้าที่มี token แบรนด์
- [x] `npm run test:perf` ยังผ่านเกณฑ์เดิม
- [ ] (manual) เปิดหน้าแรก ติดตามสถานะ พื้นที่ของฉัน และ Admin บนมือถือหลังเปลี่ยนชื่อ ไม่มีอะไรล้นจอ

## ไฟล์ที่น่าจะแตะ
- `backend/database/migrations/014_branding.sql`
- `backend/src/config/permissions.js`
- `backend/src/services/brandService.js` (ใหม่)
- `backend/src/middleware/brandHtml.js` (ใหม่)
- `backend/src/app.js`, `backend/src/routes/index.js`
- `backend/src/controllers/adminController.js`, `publicController.js`
- `backend/src/utils/schemas.js`
- `frontend/*.html`, `frontend/admin/brand.html` (ใหม่)
- `frontend/assets/js/admin-brand.js` (ใหม่), `admin.js`, `shell.js`
- `backend/scripts/stamp-pages.js`
- `backend/tests/branding.test.js` (ใหม่)

## คำถามที่ยังเปิด
- ไม่มี

## การตัดสินใจ (Decided)
- ตาม spec: ค่าข้อความอยู่ใน `system_settings` ด้วย key `brand_*`, HTML เติมโดยเซิร์ฟเวอร์พร้อมแคชที่ล้างทันทีเมื่อบันทึก, แยกระบบเดิมกับระบบใหม่จากข้อมูลในฐานข้อมูล
- สร้างตาราง `brand_assets` ใน migration นี้เลย เพื่อให้ใบ 03 ไม่ต้องมี migration ของตัวเอง และลดการชนกันของเลข migration
- ระหว่างทำ: ใช้ token ในไฟล์ (`{{brand.name}}`, `{{brand.fullName}}`, `{{brand.org}}`, `{{app.url}}`) แทนบล็อก `<!-- brand:head -->` เพราะชื่อปรากฏนอก `<head>` ด้วย (หัวเว็บ หัว Admin) และ stamp ไม่ต้องรู้จักบล็อกใหม่ ค่าใน JSON-LD escape แบบ JSON อัตโนมัติ
- ระหว่างทำ: migration ใส่ `brand_legacy` (1 = ระบบเดิม) ไว้ด้วย ใบถัดไปเพิ่มช่องใหม่ได้โดยคำนวณค่าตั้งต้นจากค่านี้ ไม่ต้องมี migration ทุกใบ
- ระหว่างทำ: robots.txt, sitemap.xml และ site.webmanifest ผ่าน middleware เดียวกัน เพื่อเอาโดเมนลูกค้าออกจาก `frontend/` ทั้งหมด
- ระหว่างทำ: ถ้าอ่านค่าแบรนด์จากฐานข้อมูลไม่ได้ หน้าเว็บยังเปิดได้ด้วยค่าล่าสุด (หรือค่ากลาง) ไม่ตอบ 500
- ระหว่างทำ: JS ฝั่งหน้าเว็บอ่านชื่อจาก `<meta name="application-name" content="…" data-org="…">` ที่เซิร์ฟเวอร์เติมไว้ ไม่ต้องรอ API จึงไม่กระพริบ
