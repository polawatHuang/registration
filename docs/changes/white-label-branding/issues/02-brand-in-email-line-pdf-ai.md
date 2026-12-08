---
title: อีเมล LINE ใบประกาศ และ AI ใช้ชื่อเว็บ ชื่อหลักสูตร และชื่อผู้ช่วย AI จากแบรนด์
status: todo
depends: [01]
---

## เป้าหมาย
ผู้สมัครเห็นชื่อเดียวกันทุกช่องทาง เพิ่มช่อง "ชื่อหลักสูตร" และ "ชื่อผู้ช่วย AI" ในหน้าแบรนด์

## เกณฑ์ยอมรับ
- [ ] อีเมลทุกแบบใน `emailTemplates.js` (ยืนยันการสมัคร สถานะ ผลคำขอลบข้อมูล แจ้งเจ้าหน้าที่) ใช้ชื่อเว็บในหัวเรื่องและหัวอีเมล
- [ ] ชื่อผู้ส่งอีเมลใช้ `smtp_from_name` ถ้าตั้งไว้ ถ้าไม่ได้ตั้งใช้ชื่อเว็บ
- [ ] ข้อความต้อนรับ (`altText` และหัว Flex) และ Flex แจ้งเตือนใน `notificationTemplates.js` ใช้ชื่อเว็บ
- [ ] ชื่อ Rich Menu ตอนเผยแพร่ใช้ชื่อเว็บ หน้าแบรนด์มีข้อความเตือนว่าต้องกดเผยแพร่ Rich Menu ใหม่
- [ ] metadata ผู้สร้างของ PDF ใบประกาศ และหน้าตรวจสอบใบประกาศ (`certificate.html`) ใช้ชื่อเว็บ
- [ ] ตัวอย่างใบประกาศใน `certificateService.js` ใช้ชื่อหลักสูตรจากแบรนด์
- [ ] prompt ของ AI (`aiService.js`) ใช้ชื่อผู้ช่วย AI ชื่อเว็บ และชื่อหลักสูตรจากแบรนด์ ไม่มี "Training Assistant" เขียนตาย
- [ ] ชื่อผู้ส่งข้อความ AI ใน LINE และหัวหน้าคลังความรู้ใช้ชื่อผู้ช่วย AI
- [ ] การทดสอบ: ตั้งชื่อทดสอบแล้วอีเมล ข้อความ LINE PDF และ prompt ที่ส่งไป AI (ใช้ตัวจำลอง) ไม่มี "E-Training" หรือชื่อหลักสูตรเดิม
- [ ] ระบบเดิมหลัง migrate ได้ข้อความเหมือนก่อนอัปเดต (เทียบกับ snapshot)

## ไฟล์ที่น่าจะแตะ
- `backend/src/services/emailTemplates.js`, `emailService.js`, `chatTemplates.js`, `notificationTemplates.js`, `richMenuService.js`, `certificateService.js`, `aiService.js`
- `backend/src/utils/certificatePdf.js`
- `frontend/certificate.html`, `frontend/assets/js/admin-brand.js`, `admin-knowledge.js`
- `backend/tests/branding.test.js`

## คำถามที่ยังเปิด
- ไม่มี

## การตัดสินใจ (Decided)
- template ที่ตอนนี้เป็นฟังก์ชัน sync จะรับค่าแบรนด์เป็นพารามิเตอร์จากผู้เรียก (ซึ่งอ่านจากแคชของ `brandService`) แทนการอ่าน DB เองทุกครั้ง เพื่อให้ทดสอบง่ายและไม่ช้า
