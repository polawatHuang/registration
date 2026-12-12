---
title: เอกสารดาวน์โหลดการอบรม
status: done
depends: [01]
---

## เป้าหมาย
Admin อัปโหลด PDF ให้ผู้สมัครโหลดได้โดยไม่ต้องเข้าระบบ แถบ "ดาวน์โหลดเอกสารการอบรม" ด้านบนแสดงเมื่อมีไฟล์ (spec ข้อ 4 บางส่วน, 7, 12)

## เกณฑ์ยอมรับ
- [x] migration สร้าง `site_documents` (id, title, filename, size_bytes, sha256, data MEDIUMBLOB, sort_order, created_by, created_at)
- [x] `GET|POST /api/v1/admin/site/documents`, `PATCH|DELETE /api/v1/admin/site/documents/:id`, `PUT /api/v1/admin/site/documents/order` ใช้สิทธิ์ `site.manage` (ใบ 02 ยังไม่เสร็จ ให้เพิ่มสิทธิ์ในใบนี้)
- [x] รับเฉพาะ PDF (magic bytes `%PDF-`) ≤10 MB สูงสุด 10 ไฟล์ ชื่อที่แสดง ≤120 ตัวอักษร เกินบอกเหตุผลเป็นภาษาไทย
- [x] หน้าอัปโหลดมีคำเตือนถาวร "ไฟล์นี้ทุกคนโหลดได้ ห้ามใส่ข้อมูลส่วนบุคคลของผู้สมัคร"
- [x] แก้ชื่อที่แสดง เลื่อนลำดับ ลบได้ ทุกการกระทำเขียน Audit `site.document.create|update|delete`
- [x] `/downloads.html` แสดงรายการตามลำดับ (ชื่อ ขนาดไฟล์) `GET /site/docs/<id>` ส่ง `application/pdf` + `Content-Disposition: attachment` ชื่อไฟล์ภาษาไทยถูกต้อง (RFC 5987) ไฟล์ที่ลบแล้วได้ 404
- [x] แถบดาวน์โหลดด้านบนแสดงทุกหน้าของผู้สมัครเมื่อมีอย่างน้อย 1 ไฟล์ ไม่มีไฟล์ไม่แสดง และ `/downloads.html` ได้ 404
- [x] อัปเดต `docs/database.md`, `docs/api-documentation.md`
- [x] 390px ไม่มีการเลื่อนแนวนอน (Playwright)

## ไฟล์ที่น่าจะแตะ
- `backend/database/migrations/` (site_documents)
- `backend/src/middleware/upload.js`, `backend/src/app.js`, `routes/admin.js`
- `controllers/siteDocumentController.js`, `services/siteDocumentService.js`, `repositories/siteDocumentRepository.js` (ใหม่)
- `frontend/downloads.html`, `frontend/admin/site-documents.html`, `frontend/assets/js/admin-site-documents.js` (ใหม่), partial เมนู
- `backend/tests/site-documents.test.js` (ใหม่)

## คำถามที่ยังเปิด
- ไม่มี

## การตัดสินใจ (Decided)
- เก็บ PDF ใน DB รวมสูงสุด 100 MB (spec › การตัดสินใจ)
- ใบนี้ไม่ต้องรอใบ 02 จึงเริ่มพร้อมกันได้ ถ้าทำหลังใบ 02 ให้ใช้สิทธิ์ที่มีอยู่แล้ว
- รวม `site_documents` ไว้ใน 016 (ยังไม่ขึ้นเครื่องจริง) ตัวแก้เป็นแท็บ "เอกสารดาวน์โหลด" ในหน้าเนื้อหาเว็บ แทนหน้า Admin แยก (หาง่ายกว่า ไม่เพิ่มเมนู)
- ไม่กรอกชื่อที่แสดง ใช้ชื่อไฟล์ ชื่อไฟล์ที่ดาวน์โหลดตัดอักขระที่ Windows ไม่รับเป็น `_` และมี `filename="document.pdf"` สำรองให้เบราว์เซอร์เก่า
- จัดลำดับต้องส่งครบทุกไฟล์ ไม่ครบได้ 400 ให้โหลดใหม่ (กันลำดับปนเมื่อมีคนเพิ่ม/ลบพร้อมกัน)
- แถบดาวน์โหลดไม่แสดงในหน้าเอกสารเอง
