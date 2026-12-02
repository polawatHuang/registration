# AGENTS.md — กฎของโปรเจกต์ (AI อ่านทุกครั้งที่เริ่มงาน)

ระบบรับสมัครอบรม E-Training "LINE SMART TRAINING" ใช้งานจริงที่ register.cipacmeeting.com (Plesk + Passenger)
Node.js 22 · Express 5 · MySQL 8 · Frontend เป็น HTML/CSS/Vanilla JS ไม่มีขั้น build

## อ่านก่อนลงมือ
| ต้องการรู้ | อ่านที่ |
|---|---|
| กฎธุรกิจ สิทธิ์ เกณฑ์ยอมรับ | `docs/requirements.md` |
| คำศัพท์ในระบบ (ใช้คำตามนี้ทั้งในโค้ด เอกสาร และแชต) | `docs/GLOSSARY.md` |
| โครงสร้างและการตัดสินใจสำคัญ | `docs/architecture.md`, `docs/database.md` |
| งานที่กำลังทำ / เริ่มได้ | `docs/changes/FLOW.md` (สร้างใหม่ด้วย `npm run tickets:flow`) |
| สถานะ ส่งมอบ ข้อจำกัด | `docs/handover.md` |

## ลำดับการทำงาน
| ขั้น | คำสั่ง | ได้อะไร |
|---|---|---|
| 1 คุยให้ชัด | `/grilling` | คำตอบที่ตกลงแล้ว บันทึกลง `docs/requirements.md` และ `docs/GLOSSARY.md` |
| 2 เขียน spec | `/to-spec` | `docs/changes/<ชื่อเรื่อง>/spec.md` |
| 3 แตกงาน | `/to-tickets` | `docs/changes/<ชื่อเรื่อง>/issues/NN-*.md` + `FLOW.md` |
| 4 ลงมือ | `/implement <ไฟล์ ticket>` | ทดสอบ → โค้ด → ตรวจ → ทบทวน → commit ทีละใบ |
| 5 ลองใช้ | `npm run dev:local` | เปิด http://localhost:3000 |

`/to-spec` `/to-tickets` `/implement` เริ่มเมื่อผู้ใช้พิมพ์สั่งเท่านั้น ห้ามเริ่มเอง

**งานเล็ก** (แก้ไม่เกิน 3 ไฟล์ ไม่เปลี่ยนโครงสร้างฐานข้อมูลหรือ API) ใช้ `/tdd` หรือ `/diagnosing-bugs` ได้เลย
**งานใหญ่** เดินครบ 1→4 ไม่แน่ใจว่าเล็กหรือใหญ่ ให้ถามผู้ใช้

## กฎของโค้ด
- ชั้น `routes → controllers → services → repositories` บริการภายนอกอยู่ใน `backend/src/integrations/` ห้ามเรียก DB จาก controller
- เปลี่ยนโครงสร้างฐานข้อมูลด้วยไฟล์ migration ใหม่ใน `backend/database/migrations/` เท่านั้น ห้ามแก้ไฟล์ migration ที่ใช้ไปแล้ว
- การเปลี่ยนสถานะใบสมัครต้องผ่าน `backend/src/utils/status.js` และเขียน `domain_events` ใน transaction เดียวกัน
- เลขบัตร เลขภาษี เอกสาร และ API key ต้องเข้ารหัสเสมอ ห้าม log ค่าเหล่านี้
- การกระทำของผู้ดูแลที่เปลี่ยนข้อมูลต้องบันทึก audit (`insertAudit`)
- ข้อความที่ผู้ใช้เห็นเป็นภาษาไทย สั้น บอก "ต้องทำอะไรต่อ" และไม่โชว์ error ดิบ
- ห้ามใช้ node-cron (Passenger ปิดโปรเซสได้) งานตั้งเวลาไปที่ `/internal/jobs/run`
- Frontend ไม่มี build: ไม่เพิ่ม bundler/framework ไลบรารีใหม่ต้องคัดลอกผ่าน `npm run vendor`
- ทำตามรูปแบบโค้ดรอบข้าง คอมเมนต์เป็นภาษาไทย อธิบาย "ทำไม" ไม่ใช่ "ทำอะไร"

## การตรวจ (ต้องผ่านก่อน commit)
```bash
npm test
```
ใช้ MySQL จำลอง (`mysql-memory-server`) ไม่ต้องติดตั้ง MySQL เอง CI รันชุดเดียวกันทุกครั้งที่ push

## ข้อห้าม
- ห้ามใส่ข้อมูลจริง รหัสผ่าน หรือ API key ในไฟล์ที่ commit ค่าลับอยู่ใน `.env` หรือหน้า Admin เท่านั้น
- ห้ามอัปเกรดเวอร์ชันแพ็กเกจหรือ Node เองโดยไม่ได้ตกลง
- ห้ามปิดหรือข้ามการทดสอบเพื่อให้ผ่าน
- ห้ามเดากฎธุรกิจ ถ้าไม่ชัดให้ถาม แล้วบันทึกคำตอบลง `docs/requirements.md`

## Commit
ข้อความ commit ภาษาไทย บรรทัดแรกสั้น บอกผลที่ผู้ใช้ได้ เช่น "แก้ 404 ที่เบราว์เซอร์จำไว้"
