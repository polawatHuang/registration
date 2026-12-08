---
title: ติดตั้งให้ลูกค้าใหม่ได้โดยไม่มีชื่อเจ้าเดิม คู่มือ หน้าความพร้อม และ Powered by
status: done
depends: [01]
---

## เป้าหมาย
ฐานข้อมูลใหม่ไม่มีข้อมูลของเจ้าปัจจุบัน หน้าความพร้อมเตือนเมื่อยังใช้แบรนด์ตั้งต้น มีคู่มือติดตั้ง และมีบรรทัด Powered by จาก `.env`

## เกณฑ์ยอมรับ
- [x] `migrator.js` เลิกใส่หลักสูตร `HAZ-SALES-CONTROLLER` ในฐานข้อมูลใหม่ ระบบเดิมไม่กระทบ (หลักสูตรเดิมยังอยู่)
- [x] ข้อมูลตัวอย่างของ `dev:local` และ `db:seed` ใช้ชื่อกลาง ไม่ใช่ชื่อเจ้าปัจจุบัน
- [x] หน้าความพร้อม (`readinessService`) มีหัวข้อแบบแนะนำ "แบรนด์" ผ่านเมื่อชื่อไม่ใช่ค่าตั้งต้น และมีโลโก้หรือไอคอนแล้ว ลิงก์ไปหน้าแบรนด์
- [x] `POWERED_BY_TEXT` (และ `POWERED_BY_URL` ถ้ามี) ใน `.env` แสดงท้ายเว็บผู้สมัคร ถ้าไม่ตั้งไว้จะไม่แสดง และไม่มีช่องแก้ใน Admin
- [x] `.env.example` มีตัวแปรใหม่พร้อมคำอธิบาย
- [x] `docs/new-customer.md` ไล่ทีละขั้น: เตรียมโดเมนและ Plesk → `.env` → `db:migrate` → สร้าง Super Admin → ตั้งแบรนด์ → LINE (Messaging, Login, LIFF, Rich Menu) → SMTP → หลักสูตร/รุ่น/มหาวิทยาลัย → ประกาศ PDPA → หน้าความพร้อมผ่าน → ทดสอบสมัครจริง 1 ใบ
- [x] README และ `docs/handover.md` ลิงก์ไปคู่มือ
- [x] การทดสอบ: ฐานข้อมูลใหม่หลัง migrate ไม่มีแถวใดใน `courses`, `universities` และ `system_settings` ที่มีคำว่า "วัตถุอันตราย", "cipacmeeting" หรือ "E-Training"

## ไฟล์ที่น่าจะแตะ
- `backend/src/utils/migrator.js`, `backend/scripts/seed.js`, `backend/scripts/dev-local.js`
- `backend/src/services/readinessService.js`, `backend/src/config/env.js`, `.env.example`
- `backend/src/middleware/brandHtml.js` (ท้ายเว็บ)
- `docs/new-customer.md` (ใหม่), `README.md`, `docs/handover.md`
- `backend/tests/branding.test.js`, `migrate.test.js`

## คำถามที่ยังเปิด
- ไม่มี

## การตัดสินใจ (Decided)
- คู่มืออ้างขั้นตอนใน `docs/deployment.md` และ `docs/line-setup.md` ที่มีอยู่แล้ว ไม่เขียนซ้ำ
- การทดสอบสร้างหลักสูตร `TEST-01` เองใน `tests/helpers.js` และ `dev:local` สร้าง "หลักสูตรตัวอย่าง" เพราะ `seed()` ไม่ใส่หลักสูตรแล้ว
- Powered by ส่งผ่าน `GET /catalog/site-info` (`poweredBy: {text, url} | null`) แล้ว `shell.js` วาดท้ายเว็บ แบบเดียวกับบรรทัดลิขสิทธิ์ ไม่ใส่ในไฟล์ HTML
- หัวข้อ "แบรนด์" ในหน้าความพร้อมเป็นแบบแนะนำ ระบบเดิมจะเห็นว่ายังไม่ผ่าน (ใช้ชื่อตั้งต้น E-Training) จนกว่าจะตั้งชื่อและภาพ
- คลังความรู้ AI ตั้งต้นใน `knowledge/` ยังเขียนถึงหลักสูตรเดิม คู่มือบอกให้แก้ก่อน `knowledge:import`
