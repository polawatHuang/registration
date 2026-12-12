# Handover — สถานะ การตัดสินใจ และข้อจำกัด

> อ่านไฟล์นี้ก่อนรับช่วงงานต่อ อัปเดตเมื่อจบแต่ละเรื่องใหญ่

## สถานะ (ธ.ค. 2569)
- ระบบใช้งานจริงที่ register.cipacmeeting.com บน Plesk + Passenger
- ทำครบ: สมัคร ตรวจเอกสาร เช็กชื่อ QR ใบประกาศ LINE OA (รวมแชต AI แจ้งเตือน Rich Menu LIFF) RBAC Audit PDPA สำรองข้อมูล ([README](../README.md))
- ระบบแบรนด์ (white-label) เสร็จแล้ว: ชื่อ ภาพ สี ข้อความหน้าแรก และภาพประกอบเกษตร ตั้งจาก Admin > แบรนด์ ชุดติดตั้งใหม่ไม่มีชื่อหรือหลักสูตรของเจ้าเดิม ดู [ติดตั้งให้ลูกค้าใหม่](new-customer.md)
- งานที่กำลังทำ: ดู [changes/FLOW.md](changes/FLOW.md)

## เริ่มรับช่วงต่อ
1. `npm install` แล้ว `npm run dev:local` เปิด http://localhost:3000 (ไม่ต้องมี MySQL)
2. `npm test` ต้องผ่านทั้งหมด
3. อ่าน `AGENTS.md`, [requirements](requirements.md), [GLOSSARY](GLOSSARY.md), [architecture](architecture.md)
4. `npm run tickets:flow` ดูว่างานไหนเริ่มได้
5. ขายให้ลูกค้ารายใหม่: ทำตาม [ติดตั้งให้ลูกค้าใหม่](new-customer.md) (ฐานข้อมูลแยก แบรนด์ตั้งจากหน้า Admin ไม่ต้องแก้โค้ด)

## การตัดสินใจสำคัญ
ดู "การตัดสินใจสำคัญ" ใน [architecture](architecture.md) และหัวข้อการตัดสินใจใน `docs/changes/*/spec.md`

## ข้อจำกัดที่รู้อยู่
- หน้าแรก (`/`) เป็นเว็บไซต์โครงการ ฟอร์มสมัครอยู่ที่ `/apply.html` หลังอัปเดตต้องกด "เผยแพร่" Rich Menu ใหม่ในหน้า LINE OA ไม่อย่างนั้นปุ่มสมัครบน LINE ยังพาไปหน้าแรก (หน้า LINE OA และหน้าความพร้อมจะเตือน)
- ระบบแบรนด์ยังไม่ได้ลองติดตั้งด้วยฐานข้อมูลว่างบนเครื่องจริงตาม `new-customer.md` และยังไม่ได้ดูอีเมล/LINE จริงด้วยตา
- ระบบเดิมจะเห็นหัวข้อ "แบรนด์" ในหน้าความพร้อมเป็นยังไม่ผ่าน (แบบแนะนำ) จนกว่าจะตั้งชื่อเว็บและอัปโหลดโลโก้หรือไอคอน
- ยังไม่ได้ทดสอบกับของจริงหลายส่วน: Plesk/Passenger, LINE/LIFF/Rich Menu, SMTP, MiniMax, มือถือจริง, กล้องสแกนจริง ([test-report](test-report.md#ยังไม่ได้ทดสอบ), [device-checklist](device-checklist.md))
- Rich Menu ตั้งได้สองทาง (หน้า Admin ผ่าน API หรือ LINE Official Account Manager) ให้ใช้ทางเดียว เมนูจาก API แสดงทับเมนูจาก OA Manager
- ปุ่ม "ติดต่อเจ้าหน้าที่" ใน Rich Menu ที่ตั้งจาก OA Manager เป็นการโทรออก ส่วนเมนูจากหน้า Admin ยังเป็นปุ่มเปิดแชต
