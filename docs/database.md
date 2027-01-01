# ฐานข้อมูล

Migration อยู่ที่ `backend/database/migrations` รันด้วย `npm run db:migrate` ไฟล์ที่ใช้แล้วห้ามแก้ (มี checksum) ให้เพิ่มไฟล์ใหม่
เวลาเก็บเป็น UTC ทุกตาราง แสดงผลเป็น Asia/Bangkok

| กลุ่ม | ตาราง |
|---|---|
| อบรม | universities, courses, training_sessions, lookup_options |
| สมัคร | applicants, applications, application_documents, application_status_history, consents |
| LINE | line_users, line_account_links, line_login_states, applicant_sessions |
| เจ้าหน้าที่ | admin_users, roles, permissions, role_permissions, admin_sessions, admin_audit_logs, auth_attempts |
| ระบบ | domain_events, legal_versions, notification_queue, notification_logs, notification_templates, notification_campaigns, admin_notification_prefs, admin_line_codes, chat_conversations, chat_messages, line_webhook_events, data_requests, purge_log, purge_files, email_queue, ai_knowledge, system_settings, brand_assets, job_locks, schema_migrations |

ข้อบังคับหลัก: `uq_applications_person_session` (1 คน 1 รุ่น เว้นใบที่ยกเลิก/ไม่ผ่าน), `uq_applications_idem` (กันส่งซ้ำ), `uq_link_line`/`uq_link_applicant` (1 LINE ↔ 1 คน), ที่นั่งนับหลังล็อกแถวรุ่น

## สถานะใบสมัคร
`submitted → under_review → documents_approved → approved → awaiting_training → attended → passed → certified`
แยกไป `documents_incomplete` (ผู้สมัครส่งใหม่ครบแล้วกลับ `under_review` เอง), `rejected`, `cancelled`
`attended/passed/certified` เจ้าหน้าที่กดเองไม่ได้ มาจากระบบเช็กชื่อ/ใบประกาศในรอบ 4

ทดสอบบน MySQL 8.4 แล้ว **ยังไม่ได้ทดสอบบน MariaDB** (เขียนให้เลี่ยง syntax เฉพาะเจ้า ต้องใช้ 10.2 ขึ้นไป)

## แบรนด์ (014)
- ค่าข้อความอยู่ใน `system_settings` key `brand_*` (`brand_name`, `brand_full_name`, `brand_org` …) ช่องที่ยังไม่มีแถวใช้ค่าตั้งต้นในโค้ด (`brandService.js`)
- `brand_agri_art` = `1` ใช้ภาพประกอบธีมเกษตร (ระบบเดิม) ว่าง = ปิด (ชุดติดตั้งใหม่) ปิดแล้วเซิร์ฟเวอร์ใส่ class `no-agri` ที่ `<body>` ตัดบล็อก `<!-- agri -->…<!-- /agri -->` ในหน้าเว็บ และหัวข้อแจ้งเตือนที่ยังไม่ถูกแก้ใช้ข้อความกลาง
- `brand_hero_title`, `brand_hero_text`, `brand_seo_description` ข้อความหน้าแรกและคำอธิบายสำหรับ Google, `brand_faq_json` คำถามที่พบบ่อยเป็น JSON `[{q,a}]` (migration 015 ขยาย `system_settings.setting_value` เป็น MEDIUMTEXT เพื่อให้ 20 ข้อภาษาไทยเต็มความยาวบันทึกได้) ค่าตั้งต้นอยู่ใน `config/brandDefaults.js`
- `brand_legacy` = `1` เมื่อ migrate บนระบบที่มี `applications` หรือ `training_sessions` อยู่แล้ว (ลูกค้าเจ้าเดิม ได้ค่าเดิม "E-Training") ส่วน `0` คือชุดติดตั้งใหม่ ได้ค่ากลาง
- `brand_assets` เก็บภาพแบรนด์ (โลโก้ ไอคอน ภาพแชร์) เป็น MEDIUMBLOB หนึ่งแถวต่อ `kind` เพื่อให้ระบบสำรองข้อมูลพาไปด้วย

## เนื้อหาเว็บไซต์โครงการ (016)
- `site_pages` หน้าละหนึ่งแถว (`page_key` = `home`, `footer` …) `content_json` เป็น JSON ตามโครงใน `backend/src/utils/siteSchemas.js` หมวดตายตัว ทุกช่องมีค่าตั้งต้น จึงเพิ่มช่องได้โดยไม่ต้องย้ายข้อมูล ค่าที่อ่านไม่ได้ใช้ค่าตั้งต้นแทน (หน้าเว็บไม่ล่ม)
- `revision` เริ่ม 1 เพิ่มทุกครั้งที่บันทึก บันทึกได้เฉพาะเมื่อ revision ที่ส่งมาตรงกัน (กัน Admin สองคนทับกัน) `updated_by` อ้าง `admin_users` (ลบผู้ใช้แล้วเป็น NULL)
- หน้าที่ยังไม่มีแถว หน้าเว็บใช้หัวข้อ/คำอธิบายจากค่าแบรนด์ (`brand_hero_*`, `brand_seo_description`)
- หน้า `steps` ไม่เก็บคำถามที่พบบ่อยใน `content_json` (เก็บ `[]`) คำถามอยู่ที่ `system_settings.brand_faq_json` ตามเดิม
- `line_login_states.redirect_uri` (016) callback ที่ใช้ตอนเริ่ม LINE Login ขั้นแลก token ต้องส่งค่าเดียวกัน (NULL = โดเมนหลัก)
- `site_documents` เอกสารดาวน์โหลดสาธารณะ (PDF ตรวจ `%PDF-`) ไม่เกิน 10 ไฟล์ ไฟล์ละ 10 MB `sort_order` เรียงตามที่ Admin ตั้ง `created_by` อ้าง `admin_users` (ลบผู้ใช้แล้วเป็น NULL) ห้ามใส่ข้อมูลผู้สมัคร
- `site_assets` ภาพเนื้อหาเว็บ (MEDIUMBLOB เหมือน `brand_assets`) `sha256` UNIQUE อัปโหลดภาพเดิมซ้ำได้แถวเดิม เสิร์ฟที่ `/site/<sha256 8 ตัวแรก>.<ext>` เนื้อหาอ้างภาพด้วย `{file, alt}`
  - ลบภาพตอนบันทึกหน้า: ภาพที่หน้านั้นเคยใช้แต่ไม่มีหน้าไหนใช้แล้ว และภาพที่อัปโหลดค้างไว้เกิน 1 วันโดยไม่มีหน้าไหนใช้ (ภาพที่เพิ่งอัปโหลดรอกดบันทึกจึงไม่หาย)
- เนื้อหาตั้งต้นของระบบเดิม: `seed()` (หลัง migrate) ใส่ `site_pages` และ `site_assets` จาก `backend/database/seeds/project-website/` เฉพาะเมื่อ `brand_legacy = 1` และยังไม่มี setting `site_seeded` แล้วตั้ง `site_seeded = 1` หน้าที่มีอยู่แล้วไม่ทับ ชุดติดตั้งใหม่ไม่ได้รับ
- เอกสารอบรมตั้งต้น: `seed()` และ `site:seed` ใส่ `training-document.pdf` ลง `site_documents` เมื่อมี `site_seeded` แต่ยังไม่มี setting `site_document_seeded` (ข้ามถ้ามีเอกสารอยู่แล้ว) แล้วตั้งธง Admin ลบไฟล์แล้วไม่ใส่ซ้ำ
- ภาพแบนเนอร์ Online Plus++: `seed()` และ `site:seed` เพิ่ม `06-hero-online-plus.webp` เป็นภาพแรกของแบนเนอร์หน้าแรกเมื่อมี `site_seeded` แต่ยังไม่มี setting `site_banner_seeded` (ข้ามถ้ามีภาพครบ 6 หรือมีภาพนี้แล้ว) แล้วตั้งธง Admin เอาออกแล้วไม่ใส่ซ้ำ
- ภาพที่ลูกค้าส่งมาทีหลัง (`seedLateImages`): `seed()` และ `site:seed` ใส่ภาพในช่องที่ยังว่าง ครั้งเดียวต่อภาพ: `26-about-cover.webp` → `about › cover.image` (ธง `site_about_cover_seeded`) และ `27-course-topics.webp` → `course › topics.image` (ธง `site_course_table_seeded`) เมื่อมี `site_seeded` แต่ยังไม่มีธงนั้น แม้ Admin เคยบันทึกหน้านี้ (ช่องใหม่ ข้อความอื่นไม่แตะ และ `updated_by` คงเดิม) แล้วตั้งธง Admin เอาออกแล้วไม่ใส่ซ้ำ
- ภาพสไลด์มือถือ: ภาพใน `home.sections.hero.images[]` มี `mobile: { file } | null` (ใช้ alt ของภาพหลัก) ตัวนับภาพที่ใช้ (`imageRefs`, `refsOf`) นับ `mobile.file` ด้วย จึงไม่ถูกลบเป็นภาพที่ไม่ใช้
  - `seed()` และ `site:seed` ใช้ธง `site_home_slider_mobile_square_2026_seeded` (แทนธงแรก `site_home_slider_mobile_2026_seeded` ที่ใส่ชุดแนวตั้ง) เติมภาพมือถือจัตุรัส 5 ภาพตาม `home-slider-mobile-2026.json` ครั้งเดียว แทนภาพชุดแนวตั้งที่ระบบเคยใส่ (`replaces`) และลบภาพชุดนั้นเมื่อไม่มีหน้าใช้ จับคู่ด้วยไฟล์ภาพแนวนอนชุด 28 ธ.ค. เฉพาะสไลด์ที่ยังไม่มีภาพมือถือ ทำแม้ Admin เคยบันทึกหน้านี้ (ไม่แตะสไลด์ที่ Admin เปลี่ยนภาพหรือใส่ภาพมือถือเอง)
- ชื่อผู้ประสานงานท้ายเว็บ: ธง `site_footer_coordinator_2026_seeded` แก้ "คุณพงศ์ภัทร ศิริกุลปิยรัตน์" เป็น "พงศ์ภัทร ศิริกุลปิยรัตน์" ครั้งเดียว เฉพาะเมื่อยังเป็นชื่อเดิมตรงตัว
- `updatePage` ที่ระบบเรียก (adminId ว่าง) คง `updated_by` เดิมไว้ หน้าที่ Admin เคยแก้จึงยังถูกนับว่าแก้แล้ว
- เนื้อหาปี 2570: `seed()` และ `site:seed` อัปเดตเครื่องที่มี `site_seeded` แต่ยังไม่มี setting `site_2570_seeded` ครั้งเดียวในธุรกรรมเดียว แล้วตั้งธง (ติดตั้งครั้งแรกได้เนื้อหา 2570 จาก seed แรกและตั้งธงพร้อมกัน)
  - หน้าที่ `updated_by` ว่าง (Admin ยังไม่เคยบันทึก): `course` `steps` แทนทั้งหน้า · `home` เติมหมวด `how` `schedule` และ `sessions.fee` · `network` แทนหมวด `posters` · `footer` เติม `coordinator` หน้าที่ `updated_by` ไม่ว่างไม่แตะ และ `db:migrate`/`site:seed` พิมพ์ชื่อหน้าที่ข้าม
  - ภาพที่หน้าที่อัปเดตเคยใช้และไม่มีหน้าไหนใช้แล้วถูกลบจาก `site_assets`
  - `contact_phone` `contact_email` ใส่จาก `seeds/project-website/contact.json` เฉพาะช่องที่ว่าง (ตอน seed แรกด้วย)
  - `site_documents` แถวที่ `sha256` ตรงกับ `replaces` ใน `document.json` (เอกสารตั้งต้นฉบับเดิมที่ Admin ยังไม่เปลี่ยน) ถูกแทนเนื้อไฟล์ด้วย `training-document.pdf` ฉบับใหม่ คงชื่อและลำดับเดิม
- เนื้อหาตามคำขอลูกค้า 22 ธ.ค. 2569: `seed()` และ `site:seed` ใช้ธง `site_customer_website_update_2026_seeded` อัปเดตเฉพาะระบบที่มี `site_seeded` ครั้งเดียว
  - เปลี่ยนภาพแบนเนอร์หน้าแรก 2 ภาพและซ่อนหมวดขั้นตอนสมัคร, เปลี่ยนข้อความแนะนำมูลนิธิ, ภาพ MJUMOOC 2 ภาพ และรายการโลโก้เครือข่าย
  - แก้ `home`, `about`, `course`, `network` เฉพาะเมื่อ `updated_by` ว่าง หน้าที่ Admin เคยบันทึกแล้วข้ามและรายงานชื่อหน้า
  - นำเข้าภาพ แก้หน้า และตั้งธงในธุรกรรมเดียว; ภาพเก่าที่ไม่มีหน้าใช้อ้างอิงหลังอัปเดตถูกลบ ส่วนภาพที่ยังมีหน้าใช้อยู่คงไว้
  - ชุดติดตั้งใหม่ไม่มี `site_seeded` จึงไม่ได้เนื้อหานี้จาก `db:migrate`; การรัน `site:seed` เป็นการสั่งใส่เนื้อหามูลนิธิโดยเจตนา
- ชุดภาพสไลด์หน้าแรกตามตัวอย่าง `image-slider/01`–`05`: `seed()` และ `site:seed` ใช้ธง `site_home_slider_refresh_2026_seeded` อัปเดตเฉพาะระบบที่มี `site_seeded` ครั้งเดียว
  - แทนรายการภาพหน้าแรกทั้งหมดด้วย 5 ภาพต้นฉบับจาก `backend/database/seeds/project-website/` ตามลำดับใน manifest `home-slider-2026.json`; คงเนื้อหาอื่นในหน้าแรก
  - เพิ่ม asset, แก้หน้า `home` และตั้งธงในธุรกรรมเดียว; ถ้า `updated_by` ไม่ว่างให้ข้ามหน้าและรายงาน `home` โดยไม่เพิ่ม asset
  - ภาพสไลด์เดิมที่ไม่มีหน้าใดอ้างถึงหลังการแทนที่ถูกลบ; asset ที่หน้าอื่นยังใช้อยู่คงไว้
  - ชุดติดตั้งใหม่ไม่มี `site_seeded` จึงไม่รับภาพนี้จาก `db:migrate`; ใช้ `site:seed` เฉพาะเครื่องมูลนิธิ
- ข้อความ/โลโก้/โปสเตอร์หน้าแรกและภาพปก/โปสเตอร์หน้าเครือข่ายตามคำขอลูกค้า: `seed()` และ `site:seed` ใช้ธง `site_home_network_refresh_2026_seeded` เฉพาะเครื่องที่มี `site_seeded` ครั้งเดียว
  - หน้า `home` เพิ่มข้อความความร่วมมือและโลโก้ 11 ภาพ, เปลี่ยน `schedule` เป็นโปสเตอร์สีฟ้าแล้วสีส้ม; หน้า `network` เพิ่มภาพปกใน `sections.intro.image` และใช้โปสเตอร์สองภาพเรียงลำดับเดียวกัน
  - เพิ่ม asset, อัปเดตแต่ละหน้า และตั้งธงใน transaction เดียว; หน้า `home`/`network` ที่ `updated_by` ไม่ว่างข้ามแยกกันและรายงานชื่อหน้า หากทั้งสองหน้าถูกแก้แล้วไม่เพิ่ม asset
  - ภาพเก่าที่หน้าอัปเดตเคยอ้างและไม่มีหน้าใดใช้อยู่ถูกลบ ส่วน asset ที่ยังมีหน้าใช้อยู่คงไว้; ชุดติดตั้งใหม่ไม่รับข้อมูลนี้จาก `db:migrate`
  - `home.path.foundationText` และ `home.path.logos` เป็นข้อมูลเพิ่ม; `home.schedule.images` รับได้ไม่เกิน 2 ภาพและ renderer ยังรองรับ `schedule.image` เดิม; `network.intro.image` เป็นภาพปกเต็มความกว้างและเมื่อมีภาพ title ย้ายจากหมวด intro ไปเป็น H1 บนภาพ
- ภาพปกหน้า `course` และ `steps`: `seed()` และ `site:seed` ใช้ธง `site_course_steps_cover_2026_seeded` เฉพาะเครื่องที่มี `site_seeded` ครั้งเดียว
  - เพิ่มภาพปกจาก `course-steps-covers-2026.json` ในหมวด `cover`; ข้ามแต่ละหน้าที่ `updated_by` ไม่ว่าง และรายงานชื่อหน้าที่ข้าม
  - เพิ่ม asset, อัปเดตหน้า และตั้งธงในธุรกรรมเดียว; ชุดติดตั้งใหม่ไม่มี `site_seeded` จึงไม่รับภาพปกเฉพาะมูลนิธิ
  - หน้า Admin เปลี่ยนภาพปกได้; ไม่มีภาพหรือซ่อนภาพแล้ว H1 คงอยู่ในเนื้อหา และเมื่อแสดงภาพปก H1 จะแสดงบนภาพเพียงตำแหน่งเดียว
- ภาพและเนื้อหาตามคำขอ 28 ธ.ค. 2569: `seed()` และ `site:seed` ใช้ธง `site_website_refresh_28_dec_2026_seeded` เฉพาะระบบเดิมที่มี `site_seeded` ครั้งเดียว
  - อัปเดต `home`, `course`, `steps`, `network` เฉพาะหน้าที่ `updated_by` ว่าง; ข้ามหน้า Admin แก้แล้วและรายงานชื่อหน้า
  - เปลี่ยนภาพปก `course`/`steps` ตาม `website-refresh-28-12-2026.json`; แทนเนื้อหาเครือข่ายและปิดโปสเตอร์เฉพาะหน้า `network` โดยคงโปสเตอร์หน้าแรกทั้งสองภาพ
- ออกแบบหน้า `network` พร้อมภาพความเชี่ยวชาญฉบับล่าสุดและข้อความปิดท้าย: `seed()` และ `site:seed` ใช้ธง `site_network_expertise_2026_seeded` เฉพาะระบบเดิมที่มี `site_seeded`; ทำครั้งเดียว ข้ามหน้าที่ Admin แก้แล้ว โดยไม่เพิ่ม migration/API
  - เพิ่ม asset, แก้หน้า และตั้งธงในธุรกรรมเดียว; ลบ asset เดิมเฉพาะเมื่อไม่มีหน้าใดอ้างถึง; ชุดติดตั้งใหม่ไม่รับเนื้อหานี้โดยอัตโนมัติ
  - `network.sections.expertise.partnersTitle` เป็นหัวข้อบทบาทพันธมิตรที่แก้ผ่าน Admin ได้; `footer.coordinator` ยังคงเก็บได้แต่ไม่แสดงบนหน้าเว็บ
- ภาพสไลด์หน้าแรกชุดล่าสุด: `seed()` และ `site:seed` ใช้ธง `site_home_slider_refresh_28_dec_2026_seeded` บนระบบที่มี `site_seeded` เพื่อแทนภาพทั้ง 5 ภาพตาม `home-slider-28-12-2026.json` หลัง seed เนื้อหา 28 ธ.ค.; อัปเดตหน้า `home` เฉพาะเมื่อ `updated_by` ว่าง, ลบ asset ชุดก่อนที่ไม่ถูกอ้างแล้ว และทำในธุรกรรมเดียวกับการตั้งธง ชุดติดตั้งใหม่ไม่รับภาพนี้


## สรุปรายวัน (019)
- ใส่ `admin_notification_prefs (admin_id, 'daily_digest')` ให้ผู้ใช้ที่มีอยู่ เพราะสรุปรายวันเปิดเป็นค่าตั้งต้น ผู้ใช้ใหม่ได้แถวนี้ตอนสร้าง · คิวใช้ `notification_type = 'admin_daily_digest'` คีย์ `digest:<admin_id>:<วันไทย>`

## ผู้ลงชื่อรอ (018)
- `registration_waitlist (id, line_user_id, university_id, created_at)` UNIQUE `(line_user_id, university_id)` อ้าง `line_users.id` และ `universities.id` แบบลบตาม · เก็บแค่บัญชี LINE กับมหาวิทยาลัย ลบเมื่อส่งแจ้งเตือนแล้วหรือครบ 365 วัน

## ผู้ช่วย Admin (017)
- `ai_interactions.channel` เพิ่มค่า `admin` และคอลัมน์ `admin_id` (อ้าง `admin_users` ลบผู้ใช้แล้วเป็น NULL, index `(admin_id, created_at)` ใช้นับโควตาต่อคนต่อวัน)
- แถวของผู้ช่วยเก็บแค่ token เวลา และ `mode` (`assistant` = ตอบได้, `error` = เสีย token แต่ใช้คำตอบไม่ได้) `question_enc` เป็น `-` ที่เข้ารหัส ไม่เก็บข้อความคำถาม เพราะ admin อาจพิมพ์ข้อมูลผู้สมัครมาถาม
- นับรวมในเพดาน token รายเดือนเดียวกับ AI ตอบแชต
- `system_settings.ai_admin_assistant_enabled`: `0` = ปิดผู้ช่วย Admin ไม่มีแถวหรือ `1` = เปิด · โควตา 30 คำถาม/คน/วันนับจากแถว `channel = 'admin' AND mode = 'assistant'` ของวันนั้นตามเวลาไทย (ใช้ index `ix_ai_admin_day`)
