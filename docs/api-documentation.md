# REST API (`/api/v1`)

ตอบเป็น `{success, message, data, meta}` เมื่อผิดพลาด `meta.code` และ `meta.errors[{field,message}]`
คำขอที่ใช้ cookie และไม่ใช่ GET ต้องส่ง `X-CSRF-Token` (จาก `/auth/session` หรือ `/admin/auth/me`)

## สาธารณะ
`GET /health` · `GET /catalog/universities` · `GET /catalog/sessions?universityId=` (data = รุ่นที่สมัครได้ตอนนี้ · `meta.nextOpening` = วันเปิดรับที่ใกล้ที่สุดของรุ่นที่ยังไม่ถึงวันเปิดรับ หรือ `null`) · `GET /catalog/options` · `GET /catalog/site-info` (มี `poweredBy: {text, url} | null` จาก `.env`) · `GET /catalog/legal` · `GET /catalog/brand` (ชื่อเว็บ ชื่อเต็ม หน่วยงาน ชื่อหลักสูตร ชื่อผู้ช่วย AI และรุ่นของแบรนด์)
`POST /applications` (multipart: ช่องข้อมูล + `id_card`, `previous_certificate`, `payment_slip`, `portrait_photo`, ต้องมี `idempotencyKey` UUID)

## ผู้สมัคร
| | |
|---|---|
| `GET /auth/session`, `POST /auth/logout` | สถานะ session |
| `GET /auth/line/start`, `GET /auth/line/callback` | LINE Login (redirect_uri เป็น callback ของโดเมนที่ผู้ใช้เข้ามาเมื่ออยู่ใน `APP_URL`/`APP_ALT_URLS` ไม่เช่นนั้นใช้โดเมนหลัก จำไว้ใน state แล้วใช้ค่าเดียวกันตอนแลก token) |
| `POST /line/link-account`, `POST /line/unlink-account` | ผูก/ยกเลิก (ต้องล็อกอิน LINE) |
| `POST /waitlist {universityId}` | ลงชื่อรอแจ้งเตือนเมื่อเปิดรับ (ต้องล็อกอิน LINE) ลงซ้ำได้ผลเดิม ตอบ `{friend: friend\|blocked\|unknown}` · มหาวิทยาลัยไม่มีรุ่นรอเปิด 400 `NOT_WAITABLE` |
| `POST /applications/access` | ยืนยันด้วยเลขที่ใบสมัคร + เลขบัตร + มือถือ |
| `GET /applications/me/status` | ใบสมัครที่มีสิทธิ์เห็น |
| `POST /applications/me/:id/erasure-request`, `/cancel` | ขอลบข้อมูล/ยกเลิกคำขอ |
| `POST /applications/me/:id/withdraw-consent` | ถอนความยินยอมข้อมูลอ่อนไหว |
| `POST /applications/me/:id/documents` | ส่งเอกสารที่ไม่ผ่านใหม่ |

## เจ้าหน้าที่ (`/admin`)
| Endpoint | สิทธิ์ |
|---|---|
| `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | — |
| `POST /assistant` `{question ≤500, page}` → `{answer, links:[{label, href}], at, remaining}` ผู้ช่วย Admin ตอบวิธีใช้จากคู่มือ + เมนูที่ผู้ถามมีสิทธิ์ และตัวเลขรวมเฉพาะหมวดที่มีสิทธิ์ (ผู้สมัคร: applicants.view · งานค้าง: applicants.review · รุ่น: catalog.manage · แชตรอเจ้าหน้าที่: chat.reply · เครดิต/token/คำถามที่ AI ตอบไม่ได้ 10 ข้อ (redact แล้ว): ai.manage · ความพร้อม: settings.manage) ตัวเลข 2 หลักขึ้นไปที่ไม่มีในข้อมูลที่ส่งหรือคำถาม คำตอบเป็น "ยังไม่มีข้อมูลนี้" คำตอบที่มีตัวเลขต่อท้าย "(ข้อมูล ณ …)" `page` = รหัสหน้าในเมนู (ค่าอื่นไม่ใช้) ลิงก์ในคำตอบมีเฉพาะหน้าที่มีสิทธิ์ MiniMax ไม่ตอบใน 25 วินาทีหรือล้มได้ 503 `ASSISTANT_UNAVAILABLE` (หมดเวลาไม่นับเป็น MiniMax ล่ม) จำกัด 60 ครั้ง/15 นาที/IP · 30 คำถาม/คน/วัน (เวลาไทย ครั้งที่ล้มเหลวไม่นับ) ครบได้ 429 "ใช้ครบ 30 คำถามของวันนี้แล้ว" · ปิดอยู่ 503 `ASSISTANT_OFF` · ยังไม่ตั้ง MiniMax 503 `ASSISTANT_NOT_READY` · token เดือนนี้ ≥ 90% ของเพดาน 503 `ASSISTANT_PAUSED` (ไม่ตั้งเพดาน = ไม่จำกัด) `remaining` = คำถามที่เหลือวันนี้ | ผู้ดูแลทุกบทบาท |
| `GET /assistant/state` → `{enabled, configured, paused, limit, remaining, setupHref}` (`setupHref` เฉพาะผู้มีสิทธิ์ integrations.manage เมื่อยังไม่ตั้ง MiniMax) | ผู้ดูแลทุกบทบาท |
| `PUT /assistant/settings` `{enabled}` เปิด/ปิดผู้ช่วย Admin ทั้งระบบ (`system_settings.ai_admin_assistant_enabled` ไม่มีแถว = เปิด) ลง Audit `ai.admin_assistant` | integrations.manage (Super Admin) |
| `GET /dashboard`, `GET /applications`, `GET /applications/:id` | applicants.view |
| `POST /applications/:id/status`, `/documents/:docId/review`, `/resend-email` | applicants.review |
| `GET /applications/:id/documents/:docId`, `POST /applications/:id/reveal-ids` | documents.view (ลง audit) |
| `GET /applications/export` | applicants.export |
| `GET /catalog`, `POST/PUT/DELETE /catalog/{universities,options,sessions}` | catalog.manage · `universities[].waitlist` = จำนวนผู้ลงชื่อรอ (ไม่มีรายชื่อ) |
| `GET/PUT /settings`, `GET/PUT /legal` | settings.manage |
| `GET/PUT /site/pages/:key` (key = `home`, `about`, `course`, `steps`, `network`, `footer`; จำนวนบทในตารางหลักสูตร (ช่อง `hours`) เป็นตัวเลข 0–99 ทศนิยม 1 ตำแหน่ง · `course` มีหมวด `why`/`structure` (รายการหัวข้อ ≤120 + คำอธิบาย ≤600 ไม่เกิน 6) `intro.org` ≤200 `highlights.items[].title` ≤120 ไม่บังคับ `format.cards` (≤4 หัวข้อ คำอธิบาย ภาพ) `access.stepsTitle` ≤120 `access.steps` (≤10) · `network.sections.expertise.partnersTitle` ≤120 หัวข้อก่อนการ์ดบทบาท · `footer.coordinator` ≤120 (เก็บข้อมูลเดิม แต่ไม่แสดงบนหน้าเว็บ) · `about` › `cover.image` ภาพปกเต็มความกว้าง ไม่บังคับ (หัวข้อหน้าวางบนภาพ ไม่มีภาพหรือซ่อน หัวข้ออยู่ที่เดิม) · `home` › `schedule` (หัวข้อ ≤120 ภาพโปสเตอร์ ไม่มีภาพไม่แสดง) · `home` › `how` เก็บแค่หัวข้อ/หัวรอง (≤120) ขั้นตอนดึงจาก `steps` › `steps.items` (หมายเหตุ `note` ≤300 ไม่บังคับ) · `steps` › `faq.items` (≤20, q ≤200, a ≤1,000) เก็บที่ `brand_faq_json` GET คืนคำถามปัจจุบันให้; PUT `{revision, content}` content ตามโครงใน `utils/siteSchemas.js` ข้อความทุกช่องเป็นตัวอักษรธรรมดา revision ไม่ตรงได้ 409 `STALE_REVISION` หน้าไม่มีได้ 404 ภาพ `{file, alt}` ต้องอัปโหลดแล้วและมี alt) | `site.manage` |
| `GET/POST /site/documents` (POST multipart `file` PDF ≤ 10 MB ตรวจ `%PDF-` + `title` ≤ 120 ว่าง = ชื่อไฟล์ ได้สูงสุด 10 ไฟล์ ตอบ 201) · `PATCH /site/documents/:id` `{title}` · `DELETE /site/documents/:id` · `PUT /site/documents/order` `{ids}` (ต้องครบทุกไฟล์) ทุกการกระทำลง Audit `site.document.*` | `site.manage` |
| `POST /site/assets` (multipart `file` PNG/JPG/WebP ≤ 2 MB กว้าง ≤ 2000px ตรวจจาก header เกินได้ "ภาพใหญ่เกินไป ลองภาพที่เล็กลง" ตอบ 201 `{file, url, width, height}` ภาพเดิมซ้ำได้ file เดิม หน้า Admin ย่อเป็น WebP ให้ก่อนส่ง) | `site.manage` |
| `GET/PUT /brand` (`{name, fullName, org, courseName, aiName, logoBuiltin, colorPrimary, colorSecondary, agriArt, seoDescription}` seoDescription ≤ 160 ข้อความเป็นตัวอักษรธรรมดา · ไม่รับ/ไม่คืน `heroTitle` `heroText` `faq` แล้ว (แก้ที่ `/site/pages`) · สีต้องเป็น #rrggbb และตัวอักษรขาวบนสีต้องได้ contrast ≥ 4.5:1 ส่งเฉพาะช่องที่แก้ได้ GET คืน `values` และ `defaults`) | branding.manage (Super Admin) |
| `POST /brand/assets/:kind` (multipart `file`; kind = `logo`, `share`, `icon-32`, `icon-180`, `icon-192`, `icon-512`; PNG/JPG/WebP ≤ 2 MB ตรวจขนาดภาพ ไอคอนต้องเป็น PNG), `DELETE /brand/assets/:kind` (`icon` ลบทุกขนาด) | branding.manage |
| `GET/PUT /integrations`, `POST /integrations/test/:target` | integrations.manage (Super Admin, PUT ต้องยืนยันรหัสผ่าน) |
| `GET/POST/PUT /users` | users.manage |
| `GET /retention/{summary,due/:kind,requests,log}`, `POST /retention/purge`, `/retention/requests/:id/{decide,notice}`, `POST /applications/:id/hold` | retention.manage (Super Admin) |
| `GET /audit-logs` | audit.view |

## AI (`/ai`, สิทธิ์ ai.manage)
`GET/POST /knowledge` · `GET/PUT/DELETE /knowledge/:id` · `POST /documents` (อัปโหลด) · `POST /chat` (ทดสอบถาม)

## แชต (`/admin/chat`)
| Endpoint | สิทธิ์ |
|---|---|
| `GET /state`, `GET /poll`, `GET /:id`, `GET /:id/messages` | chat.reply |
| `POST /:id/messages` (text, clientId), `POST /:id/messages/:mid/retry`, `GET …/media` | chat.reply |
| `POST /:id/update` (aiMode, status, assign, readUpTo, attention), `POST /:id/suggest` | chat.reply |
| `PUT /ai` เปิด/ปิด AI ทั้งระบบ | chat.manage |

`POST /line/webhook` ตรวจ `x-line-signature` จาก raw body

## แจ้งเตือน (`/admin/notifications`, สิทธิ์ notifications.manage)
`GET /state` · `PUT /settings` · `GET/POST /templates`, `PUT/DELETE /templates/:key` · `POST /preview`, `/test` · `GET /queue`, `/queue/:id/logs`, `POST /queue/:id` (retry/cancel) · `POST /campaigns/estimate`, `GET/POST /campaigns`, `POST /campaigns/:id/cancel` · `GET /recipients`, `PUT /recipients/:id`
`POST /link-code`, `/unlink` ใช้ได้ทุกคนที่ล็อกอิน (เชื่อม LINE ของตัวเอง)

## เช็กชื่อ (`/admin/attendance`, สิทธิ์ attendance.manage)
`GET /sessions` · `GET /sessions/:id/roster` (filter all/present/absent/ready/failing, q, day) · `GET /sessions/:id/export`, `/scans` · `POST /sessions/:id/scan {token, action: in|out}` · `GET /sessions/:id/people/:appId`, `/portrait` · `POST /sessions/:id/people/:appId {action, at?, note}`
ต้องมี attendance.result: `POST /sessions/:id/announce {ids, override, reason}` · `POST /records/:id/undo {what, reason}`
ผลสแกน: ok · already · not_in · wrong_session · wrong_day · unauthorized · revoked · invalid

## ใบประกาศ (`/admin/certificates`, สิทธิ์ certificates.manage)
`GET /`, `GET /:id/pdf`, `POST /:id/revoke` · `GET /candidates/:sessionId`, `POST /issue {ids}` · `GET/POST /templates`, `PUT|POST|DELETE /templates/:id`, `POST /templates[/:id]/preview` · `PUT /prefix`
สาธารณะ: `GET /certificates/verify/:code` และหน้า `/certificate/verify/:code`

## พื้นที่ผู้สมัครและ LIFF
`POST /auth/liff/session {idToken}` · `GET /applications/me/:id/qr`, `/qr.svg`, `POST /qr/renew` · `GET /applications/me/:id/attendance`, `/certificate.pdf` · `GET /catalog/schedule`

## LINE OA (`/admin/line`, สิทธิ์ notifications.manage)
`GET /state`, `/users` · `POST|DELETE /rich-menu` · `PUT /welcome`
- `GET /state` คืน `menuOutdated: true` เมื่อ Rich Menu ที่เผยแพร่ไว้ยังพาปุ่มสมัครไปหน้าแรก (เผยแพร่ก่อนย้ายฟอร์มไป `/apply.html`) ให้กดเผยแพร่ใหม่

## AI (`/ai`, สิทธิ์ ai.manage)
`GET /credit` · `POST /credit {kind: balance|topup, amount}` · `PUT /credit/options` · `POST /credit/check` · `GET /report`, `/history` · `POST /report/resolve {ids}` · `PUT /settings`

## หลักสูตร (`/admin/catalog/courses`) `POST`, `PUT|DELETE /:id`

## งานตั้งเวลา
`GET /admin/system` ความพร้อมและสถานะสำรอง (settings.manage) · `POST /admin/system/backup` สำรองทันที (integrations.manage)

`POST /internal/jobs/run` พร้อม header `X-Jobs-Secret` · 200 เมื่อทุกงานสำเร็จ · 500 `JOBS_FAILED` พร้อมชื่องานและรหัสสาเหตุเมื่อมีงานล้ม (งานอื่นยังทำต่อ) · 403 secret ไม่ตรง

## ภาพแบรนด์ (นอก `/api`)
`GET /brand/<kind>-<sha256 8 ตัว>.<png|jpg|webp>` ส่งภาพจาก `brand_assets` พร้อม `Cache-Control: public, max-age=31536000, immutable` เปลี่ยนภาพแล้วชื่อไฟล์เปลี่ยน
`GET /brand/theme.css?v=<รุ่น>` ค่า CSS variable ของสีธีม (แคช 1 ปีเมื่อ v ตรงรุ่นปัจจุบัน) ทุกหน้าโหลดต่อจาก `base.css`

## ภาพเนื้อหาเว็บ (นอก `/api`)
`GET /site/<sha8>.<webp|png|jpg>` ภาพที่ Admin อัปโหลดในหน้าเนื้อหาเว็บ แคช 1 ปี (`immutable`) ไม่มีหรือนามสกุลไม่ตรงชนิดจริงได้ 404
`GET /site/docs/<id>` เอกสารดาวน์โหลด `application/pdf` + `Content-Disposition: attachment` ชื่อไฟล์ = ชื่อที่แสดง (`filename*` UTF-8) ไม่มีได้ 404 · หน้า `/downloads.html` ได้ 404 เมื่อไม่มีเอกสาร
