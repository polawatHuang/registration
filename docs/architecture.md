# สถาปัตยกรรม

```mermaid
flowchart LR
  W[เว็บสมัคร/ติดตาม] --> API[Express /api/v1]
  ADM[Admin] --> API
  API --> DB[(MySQL)]
  API --> FS[เอกสารเข้ารหัส STORAGE_PATH]
  API --> LL[LINE Login]
  API --> MM[MiniMax]
  API --> SMTP
  CRON[Plesk Scheduled Task] --> API
```
`routes → controllers → services → repositories` และ `integrations/` สำหรับบริการภายนอก

## การตัดสินใจสำคัญ
- **ระบบนี้คือแหล่งข้อมูลหลัก** ไม่มีเว็บเดิม รอบถัดไปใช้ `applicants`, `applications`, `training_sessions` ชุดนี้
- **โดเมนเดียว** frontend และ API ไม่ใช้ CORS
- **หน้าเว็บเติมค่าแบรนด์ที่เซิร์ฟเวอร์** ไฟล์ HTML/robots/sitemap/manifest มี token เช่น `{{brand.name}}` `{{app.url}}` ซึ่ง `middleware/brandHtml.js` เติมก่อนส่ง (escape แล้ว, แคชในหน่วยความจำ, `no-cache` + ETag) เพื่อให้ Google และภาพแชร์ลิงก์เห็นชื่อจริง ห้ามเขียนชื่อลูกค้าหรือโดเมนลงไฟล์ (มีการทดสอบตรวจ)
- **ไฟล์ต้นแบบหน้าเว็บอยู่ที่ `backend/views/` ไม่ใช่ `frontend/`** เพราะ nginx ของ Plesk ส่งไฟล์ที่มีอยู่ใน Document root (`frontend`) เองโดยไม่ผ่าน Node ผู้ใช้จะเห็น `{{html.siteHeader}}` แทนเมนู `frontend/` จึงมีเฉพาะ `assets/` (JS CSS ภาพ ฟอนต์) หน้าใหม่ให้สร้างใน `backend/views/`
- **Passenger อาจปิดโปรเซส** จึงไม่ใช้ node-cron ให้ Plesk เรียก `/internal/jobs/run` ล็อกงานและคิวอยู่ใน DB
- **เลขบัตร/เลขภาษี/เอกสาร/API key** เข้ารหัส AES-256-GCM (ผูก AAD กับที่ใช้งาน) ค้นหาเลขบัตรด้วย HMAC
- **บุคคลแยกจากใบสมัคร** การสมัครซ้ำไม่ทับข้อมูลเดิม
- **LINE ผูกกับบุคคลหลังเอกสารผ่านเท่านั้น** ก่อนหน้านั้นเห็นเฉพาะใบที่ตนส่งหรือยืนยันได้ กันคนใช้เลขบัตรผู้อื่นสมัครดัก
- **ทุกการเปลี่ยนสถานะเขียน `domain_events`** ใน transaction เดียวกัน เป็นต้นทางของการแจ้งเตือน LINE
- **API key ตั้งจากหน้า Admin ได้** (ผู้ว่าจ้างสั่งเปลี่ยนจากแผนเดิมที่ใช้ `.env` อย่างเดียว) ค่าใน DB มาก่อน `.env`
- `package.json` และ `app.cjs` อยู่ที่ราก ต่างจาก PART 13 เพราะข้อกำหนดของ Plesk
- ภาพถ่ายหน้าตรงรับเฉพาะ JPG/PNG เพราะต้องใช้บนใบประกาศ
