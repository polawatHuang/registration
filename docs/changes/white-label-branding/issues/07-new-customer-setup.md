---
title: ติดตั้งให้ลูกค้าใหม่ได้โดยไม่มีชื่อเจ้าเดิม คู่มือ หน้าความพร้อม และ Powered by
status: todo
depends: [01]
---

## เป้าหมาย
ฐานข้อมูลใหม่ไม่มีข้อมูลของเจ้าปัจจุบัน หน้าความพร้อมเตือนเมื่อยังใช้แบรนด์ตั้งต้น มีคู่มือติดตั้ง และมีบรรทัด Powered by จาก `.env`

## เกณฑ์ยอมรับ
- [ ] `migrator.js` เลิกใส่หลักสูตร `HAZ-SALES-CONTROLLER` ในฐานข้อมูลใหม่ ระบบเดิมไม่กระทบ (หลักสูตรเดิมยังอยู่)
- [ ] ข้อมูลตัวอย่างของ `dev:local` และ `db:seed` ใช้ชื่อกลาง ไม่ใช่ชื่อเจ้าปัจจุบัน
- [ ] หน้าความพร้อม (`readinessService`) มีหัวข้อแบบแนะนำ "แบรนด์" ผ่านเมื่อชื่อไม่ใช่ค่าตั้งต้น และมีโลโก้หรือไอคอนแล้ว ลิงก์ไปหน้าแบรนด์
- [ ] `POWERED_BY_TEXT` (และ `POWERED_BY_URL` ถ้ามี) ใน `.env` แสดงท้ายเว็บผู้สมัคร ถ้าไม่ตั้งไว้จะไม่แสดง และไม่มีช่องแก้ใน Admin
- [ ] `.env.example` มีตัวแปรใหม่พร้อมคำอธิบาย
- [ ] `docs/new-customer.md` ไล่ทีละขั้น: เตรียมโดเมนและ Plesk → `.env` → `db:migrate` → สร้าง Super Admin → ตั้งแบรนด์ → LINE (Messaging, Login, LIFF, Rich Menu) → SMTP → หลักสูตร/รุ่น/มหาวิทยาลัย → ประกาศ PDPA → หน้าความพร้อมผ่าน → ทดสอบสมัครจริง 1 ใบ
- [ ] README และ `docs/handover.md` ลิงก์ไปคู่มือ
- [ ] การทดสอบ: ฐานข้อมูลใหม่หลัง migrate ไม่มีแถวใดใน `courses`, `universities` และ `system_settings` ที่มีคำว่า "วัตถุอันตราย", "cipacmeeting" หรือ "E-Training"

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
