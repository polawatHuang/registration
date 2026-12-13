# ติดตั้งบน Plesk (Shared Linux, Node.js 22)

## 1. เตรียม
1. สร้างฐานข้อมูลใน Plesk จดชื่อ/ผู้ใช้/รหัสผ่าน และตรวจว่าเป็น MySQL 8 หรือ MariaDB เวอร์ชันใด
2. เปิด SSL (Let's Encrypt) และ redirect เป็น HTTPS
3. นำโค้ดขึ้น (Git หรืออัปโหลด) ไปที่โฟลเดอร์แอป **ไม่ต้อง** อัปโหลด `node_modules`, `.local`

## 2. ตั้งค่า Node.js ใน Plesk
| ช่อง | ค่า |
|---|---|
| Node.js version | 22 |
| Application root | โฟลเดอร์ที่มี `app.cjs` |
| Document root | โฟลเดอร์ย่อย `frontend` |
| Application startup file | `app.cjs` |
| Application mode | production |

> nginx ส่งไฟล์ใน `frontend` (JS CSS ภาพ) เองโดยไม่ผ่าน Node หน้าเว็บอยู่ที่ `backend/views/` nginx หาไม่เจอจึงส่งต่อให้ Node เติมเนื้อหา ถ้าหน้าเว็บขึ้น `{{html.siteHeader}}` แปลว่ายังมีไฟล์ `.html` เก่าค้างใน `frontend/` บนเครื่อง ให้ลบไฟล์ `.html` `sitemap.xml` `robots.txt` `site.webmanifest` และโฟลเดอร์ `admin` ใน `frontend/` ออก (ไฟล์จริงอยู่ที่ `backend/views/`)

กด **NPM install** แล้วสร้าง `.env` ใน Application root จาก `.env.example` กุญแจสร้างด้วย `npm run keys:generate`

> **สำคัญ:** เก็บ `DATA_ENCRYPTION_KEY` และ `DATA_HASH_KEY` สำรองแยกจากฐานข้อมูล ถ้าหาย เลขบัตร เอกสาร และ API key จะถอดรหัสไม่ได้ถาวร ถ้าเปลี่ยน `DATA_HASH_KEY` จะค้นเลขบัตรเดิมไม่เจอ

## 3. สร้างตารางและผู้ดูแล (Run script หรือ SSH)
`db:migrate` (อัปเดตสิทธิ์ให้ด้วย ต้องรันทุกครั้งที่อัปเดตโค้ด และกด **NPM install** ก่อนเมื่อมี package ใหม่) → `knowledge:import`

- `db:migrate` ค้างหรือถูกตัดกลางทาง: รันซ้ำได้ ระบบทำต่อจากจุดที่ค้างและไม่ลบตารางใด ผลสำเร็จต้องลงท้ายด้วย `database is up to date`
- ถ้าแจ้งว่า "โครงสร้างไม่ตรง" แปลว่ามีตารางชื่อเดียวกันของระบบอื่น ให้ใช้ฐานข้อมูลว่างสำหรับระบบนี้โดยเฉพาะ
- `db:status` ตรวจชนิดฐานข้อมูล ตารางที่ขาด และจำนวนผู้ดูแล (อ่านอย่างเดียว)

จากนั้นสร้าง Super Admin:
```bash
ADMIN_PASSWORD='ตั้งรหัสอย่างน้อย12ตัว' npm run admin:create -- ชื่อผู้ใช้ "ชื่อที่แสดง"
```
ไม่มี SSH: เพิ่ม `ADMIN_USERNAME`, `ADMIN_NAME`, `ADMIN_PASSWORD` ใน `.env` ชั่วคราว → Run script `admin:create` ใน Plesk → **ลบทั้ง 3 บรรทัดทันที** แล้วเปลี่ยนรหัสผ่านที่หน้าผู้ใช้

**ลืมรหัสผ่านผู้ดูแล:** Plesk → Node.js → Run Node.js commands พิมพ์ `run admin:reset-password -- ชื่อผู้ใช้` (มี SSH: `npm run admin:reset-password -- ชื่อผู้ใช้`)
ระบบสุ่มรหัสชั่วคราวแสดงในผลลัพธ์ครั้งเดียว บัญชีนั้นถูกออกจากระบบทุกเครื่อง และบันทึก audit `user.password_reset` เข้าสู่ระบบแล้วเปลี่ยนรหัสที่เมนูผู้ใช้ทันที
ไม่ต้องพิมพ์รหัสลงคำสั่ง (npm จดคำสั่งเต็มลงไฟล์ log บนโฮสต์) ถ้าเพิ่งลองผิดหลายครั้งให้รอ 15 นาทีก่อนเข้าสู่ระบบ

## 4. งานตั้งเวลา (จำเป็น: ส่งอีเมลซ้ำ ประมวลผลแชตค้าง เตือนก่อนอบรม ส่งแจ้งเตือนซ้ำ และล้าง session)
แอปรันงานเมื่อถึงรอบ (ราว 4 นาที) ตอนเปิดแอปและตอนมีคนเรียก `/api/v1/health` ซึ่งรองานจบก่อนตอบ โฮสต์ปิดโปรเซสเร็วเมื่อว่าง จึงต้องมีตัวปลุก เลือกแบบใดแบบหนึ่ง:

**แบบแนะนำ ไม่มี secret:** Scheduled Task ชนิด **Fetch a URL** ทุก 5 นาที ไปที่ `https://โดเมน/api/v1/health`

**แบบสั่งงานโดยตรง:**
```bash
curl -fsS -m 240 -o /dev/null -X POST -H "X-Jobs-Secret: ค่าใน.env" https://โดเมน/api/v1/internal/jobs/run
```
`curl: (77)` = chroot ของ hosting ไม่มีไฟล์ CA ให้ใช้แบบแนะนำ หรือเพิ่ม `--cacert ไฟล์.pem` ห้ามใช้ `-k`

ถ้าล้มเหลว เปลี่ยนชั่วคราวเป็น `curl -sS -m 240 -w "\nHTTP %{http_code}\n" …` (ไม่มี `-f` และ `-o`) เพื่อดูว่างานใดล้มเพราะอะไร:
- 403 = secret ไม่ตรง หรือยังไม่ Restart App หลังแก้ `.env`
- 500 `ER_NO_SUCH_TABLE`/`ER_BAD_FIELD_ERROR` = รัน `db:migrate` ไม่ครบ · `EACCES`/`EROFS`/`EPERM` = `STORAGE_PATH` เขียนไม่ได้

## 4.1 ความเร็ว
วัดเมื่อ 25 พ.ย. 2569: โฮสต์นี้ปิดแอปเมื่อว่างเพียง 4–10 วินาที (ค่าปกติของ Passenger คือ 5 นาที) คำขอแรกหลังว่างจึงรอแอปเปิดใหม่ แจ้งผู้ให้บริการ: **ตั้ง `PassengerMinInstances 1` หรือเพิ่ม `PassengerPoolIdleTime` เป็น 300 วินาทีให้ register.cipacmeeting.com**
- ระบบลดเวลาเปิดแอปด้วยแคชโค้ดที่คอมไพล์แล้วใน `tmp/compile-cache` (ลบได้ สร้างใหม่เอง) และโหลดไลบรารีใหญ่เมื่อใช้
- ก่อนปิดโปรเซส ระบบรองานเบื้องหลังจบสูงสุด 50 วินาที
- แคชของไฟล์ตั้งใน Node (หน้า สคริปต์ สไตล์ `no-cache` ฟอนต์และไลบรารี 7 วัน) `frontend/.htaccess` ตั้งแบบเดียวกันสำหรับไฟล์ที่ Apache ส่งเอง
- วัดเอง: `npm run test:perf` (API กับข้อมูลมาก) · แก้ import ในหน้าแล้วรัน `npm run pages`

## 5. Security headers
Node ส่ง security headers ให้แล้ว (helmet) ถ้าต้องการเพิ่มที่ nginx ให้ใส่ใน Additional nginx directives:
```
add_header X-Content-Type-Options nosniff always;
add_header X-Frame-Options SAMEORIGIN always;
add_header Referrer-Policy same-origin always;
client_max_body_size 25m;
```
`client_max_body_size` ต้องรองรับ 4 ไฟล์ × `MAX_UPLOAD_MB`

## 6. ตรวจหลังติดตั้ง
- `https://โดเมน/api/v1/health` ตอบ `ok`
- `/.env`, `/package.json`, `/app.cjs`, `/storage/` **ต้องได้ 403/404**
- Admin > ตั้งค่า ใส่ LINE Login, SMTP, MiniMax แล้วกดทดสอบ
- เพิ่มมหาวิทยาลัย ตัวเลือกระยะเวลาเปิดร้าน และรุ่น (สถานะ "เปิดรับสมัคร") แล้วลองสมัคร 1 ใบ

## กฎหมายก่อนเปิดรับสมัครจริง
1. Admin > ตั้งค่า > กฎหมาย/PDPA กรอกให้ครบ ให้ฝ่ายกฎหมาย/DPO ตรวจ แล้วเผยแพร่
2. ให้ Plesk เก็บ access log ไม่น้อยกว่า 90 วัน หากหน่วยงานเข้าข่ายผู้ให้บริการตามประกาศ พ.ศ. 2564 (ข้อ 12)
3. ทำข้อตกลงประมวลผลข้อมูล (DPA) กับผู้ให้บริการ hosting อีเมล และ AI
4. จัดทำบันทึกรายการกิจกรรม (มาตรา 39) และแผนรับมือเหตุละเมิดภายใน 72 ชั่วโมง
5. แก้ข้อความใน privacy.html หรือ policy.html เมื่อใด ให้เพิ่มเลข TEMPLATE ใน legalService.js

## 7. สำรองและกู้คืน
สำรองทุกวัน 3 ส่วน: ฐานข้อมูล, `STORAGE_PATH`, และกุญแจใน `.env` (เก็บคนละที่)
- ฐานข้อมูล: แอปสำรองเองวันละครั้งหลัง 02:00 น. (`BACKUP_AUTO`, `BACKUP_HOUR`) ดูผลที่ Admin > ตั้งค่า > ระบบ หรือ Run script `db:backup` ได้ไฟล์เข้ารหัสใน `STORAGE_PATH/backups` ตรวจอ่านกลับทุกครั้ง เก็บ 14 ไฟล์ล่าสุด (`BACKUP_KEEP`) **ต้องดาวน์โหลดไปเก็บนอกเครื่องด้วย** หรือใช้ Backup Manager ของ Plesk ควบคู่
- ตรวจไฟล์: `npm run db:restore -- --check ชื่อไฟล์`
- กู้: สร้างฐานข้อมูลว่าง แก้ `DB_NAME` แล้ว `npm run db:restore -- ชื่อไฟล์` (ระบบปฏิเสธฐานข้อมูลที่ไม่ว่าง)
- ไม่สำรอง session และรหัสชั่วคราว ทุกคนต้องล็อกอินใหม่หลังกู้

กู้คืน: restore DB → วางโฟลเดอร์ storage → ใช้กุญแจชุดเดิม → วาง `purge-ledger.jsonl` ฉบับล่าสุด → `db:migrate` → **`retention:reapply`** ([เหตุผล](data-retention.md)) → ตรวจ health และเปิดเอกสารเก่า 1 ฉบับ ซ้อมอย่างน้อยไตรมาสละครั้ง
