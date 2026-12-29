# FLOW — สถานะงาน

> สร้างอัตโนมัติด้วย `npm run tickets:flow` อย่าแก้ไฟล์นี้เอง

## admin-assistant · เสร็จ 4/4

**Can start now:** เสร็จครบแล้ว

| # | งาน | สถานะ | ต้องเสร็จก่อน | ไฟล์ |
|---|---|---|---|---|
| 01 | ไอคอนผู้ช่วย Admin ทุกหน้า ถามวิธีใช้ระบบได้ พร้อมลิงก์ไปหน้าที่มีสิทธิ์ | ✓ done | — | [01-ask-how-to.md](admin-assistant/issues/01-ask-how-to.md) |
| 02 | ผู้ช่วยตอบตัวเลขผู้สมัคร งานค้าง และรุ่น ตามสิทธิ์ ไม่เดาตัวเลข | ✓ done | 01 | [02-numbers-applicants-sessions.md](admin-assistant/issues/02-numbers-applicants-sessions.md) |
| 03 | ผู้ช่วยตอบเรื่องแชตที่รอเจ้าหน้าที่ เครดิต AI และความพร้อมก่อนเปิดรับสมัคร | ✓ done | 02 | [03-numbers-chat-ai-readiness.md](admin-assistant/issues/03-numbers-chat-ai-readiness.md) |
| 04 | จำกัด 30 คำถามต่อวัน หยุดเมื่อใช้เพดาน 90% และ Super Admin เปิด/ปิดได้ | ✓ done | 01 | [04-limits-and-switch.md](admin-assistant/issues/04-limits-and-switch.md) |

```mermaid
flowchart LR
  t01["01 ไอคอนผู้ช่วย Admin ทุกหน้า ถามวิธีใช้ระบบได้ พร้อมลิงก์ไปหน้าที่มีสิทธิ์"]:::done
  t02["02 ผู้ช่วยตอบตัวเลขผู้สมัคร งานค้าง และรุ่น ตามสิทธิ์ ไม่เดาตัวเลข"]:::done
  t03["03 ผู้ช่วยตอบเรื่องแชตที่รอเจ้าหน้าที่ เครดิต AI และความพร้อมก่อนเปิดรับสมัคร"]:::done
  t04["04 จำกัด 30 คำถามต่อวัน หยุดเมื่อใช้เพดาน 90% และ Super Admin เปิด/ปิดได้"]:::done
  t01 --> t02
  t02 --> t03
  t01 --> t04
  classDef done fill:#d3f0dd,stroke:#168447
  classDef doing fill:#fff1d6,stroke:#f5821f
  classDef todo fill:#fff,stroke:#49378a
```

## content-2570 · เสร็จ 6/6

**Can start now:** เสร็จครบแล้ว

| # | งาน | สถานะ | ต้องเสร็จก่อน | ไฟล์ |
|---|---|---|---|---|
| 01 | ขั้นตอนการสมัคร 6 ขั้น พร้อมหมายเหตุ และหน้าแรกใช้ขั้นตอนชุดเดียวกัน | ✓ done | — | [01-six-steps.md](content-2570/issues/01-six-steps.md) |
| 02 | หน้าหลักสูตรอบรม หมวดใหม่ รูปแบบการอบรม 2 แบบ และตาราง 43 บท | ✓ done | — | [02-course-page.md](content-2570/issues/02-course-page.md) |
| 03 | กำหนดการอบรม 2570 ในหน้าแรกและหน้าเครือข่าย พร้อมค่าอบรม 1,000 บาท | ✓ done | — | [03-schedule-2570.md](content-2570/issues/03-schedule-2570.md) |
| 04 | ผู้ประสานงานท้ายเว็บ และกล่องสอบถามข้อมูลในหน้าหลักสูตรอบรม | ✓ done | — | [04-coordinator-contact.md](content-2570/issues/04-coordinator-contact.md) |
| 05 | ตรากรมวิชาการเกษตรแบบทางการ โลโก้ COOP ตรง และไอคอนเป้า | ✓ done | — | [05-official-doa-logo.md](content-2570/issues/05-official-doa-logo.md) |
| 06 | อัปเดตเครื่องที่ใช้งานอยู่ให้ได้เนื้อหา 2570 ครั้งเดียวตอน db:migrate | ✓ done | 01, 02, 03, 04 | [06-live-update.md](content-2570/issues/06-live-update.md) |

```mermaid
flowchart LR
  t01["01 ขั้นตอนการสมัคร 6 ขั้น พร้อมหมายเหตุ และหน้าแรกใช้ขั้นตอนชุดเดียวกัน"]:::done
  t02["02 หน้าหลักสูตรอบรม หมวดใหม่ รูปแบบการอบรม 2 แบบ และตาราง 43 บท"]:::done
  t03["03 กำหนดการอบรม 2570 ในหน้าแรกและหน้าเครือข่าย พร้อมค่าอบรม 1,000 บาท"]:::done
  t04["04 ผู้ประสานงานท้ายเว็บ และกล่องสอบถามข้อมูลในหน้าหลักสูตรอบรม"]:::done
  t05["05 ตรากรมวิชาการเกษตรแบบทางการ โลโก้ COOP ตรง และไอคอนเป้า"]:::done
  t06["06 อัปเดตเครื่องที่ใช้งานอยู่ให้ได้เนื้อหา 2570 ครั้งเดียวตอน db:migrate"]:::done
  t01 --> t06
  t02 --> t06
  t03 --> t06
  t04 --> t06
  classDef done fill:#d3f0dd,stroke:#168447
  classDef doing fill:#fff1d6,stroke:#f5821f
  classDef todo fill:#fff,stroke:#49378a
```

## course-steps-mockup-2570 · เสร็จ 3/3

**Can start now:** เสร็จครบแล้ว

| # | งาน | สถานะ | ต้องเสร็จก่อน | ไฟล์ |
|---|---|---|---|---|
| 01 | ปรับหน้าหลักสูตรให้ใกล้ mockup 2570 | ✓ done | — | [01-course-page-mockup.md](course-steps-mockup-2570/issues/01-course-page-mockup.md) |
| 02 | ปรับหน้าขั้นตอนให้ใกล้ mockup 2570 | ✓ done | — | [02-steps-page-mockup.md](course-steps-mockup-2570/issues/02-steps-page-mockup.md) |
| 03 | ปล่อยเนื้อหาและภาพ mockup course/steps ครั้งเดียว | ✓ done | 01, 02 | [03-live-seed-and-regression.md](course-steps-mockup-2570/issues/03-live-seed-and-regression.md) |

```mermaid
flowchart LR
  t01["01 ปรับหน้าหลักสูตรให้ใกล้ mockup 2570"]:::done
  t02["02 ปรับหน้าขั้นตอนให้ใกล้ mockup 2570"]:::done
  t03["03 ปล่อยเนื้อหาและภาพ mockup course/steps ครั้งเดียว"]:::done
  t01 --> t03
  t02 --> t03
  classDef done fill:#d3f0dd,stroke:#168447
  classDef doing fill:#fff1d6,stroke:#f5821f
  classDef todo fill:#fff,stroke:#49378a
```

## customer-website-updates-2026 · เสร็จ 4/5

**Can start now:** 05 อัปเดตเนื้อหาเว็บไซต์มูลนิธิครั้งเดียว

| # | งาน | สถานะ | ต้องเสร็จก่อน | ไฟล์ |
|---|---|---|---|---|
| 01 | ปรับแบนเนอร์และหมวดขั้นตอนหน้าแรก | ✓ done | — | [01-home-banner-and-steps.md](customer-website-updates-2026/issues/01-home-banner-and-steps.md) |
| 02 | ปรับข้อความแนะนำมูลนิธิ | ✓ done | — | [02-about-foundation-copy.md](customer-website-updates-2026/issues/02-about-foundation-copy.md) |
| 03 | เปลี่ยนภาพแกลเลอรี MJUMOOC | ✓ done | — | [03-course-mjumooc-gallery.md](customer-website-updates-2026/issues/03-course-mjumooc-gallery.md) |
| 04 | เพิ่มแถวโลโก้เครือข่ายและย้ายภาพความเชี่ยวชาญ | ✓ done | — | [04-network-logos-and-expertise.md](customer-website-updates-2026/issues/04-network-logos-and-expertise.md) |
| 05 | อัปเดตเนื้อหาเว็บไซต์มูลนิธิครั้งเดียว | ◐ doing | 01, 02, 03, 04 | [05-seed-customer-website-update.md](customer-website-updates-2026/issues/05-seed-customer-website-update.md) |

```mermaid
flowchart LR
  t01["01 ปรับแบนเนอร์และหมวดขั้นตอนหน้าแรก"]:::done
  t02["02 ปรับข้อความแนะนำมูลนิธิ"]:::done
  t03["03 เปลี่ยนภาพแกลเลอรี MJUMOOC"]:::done
  t04["04 เพิ่มแถวโลโก้เครือข่ายและย้ายภาพความเชี่ยวชาญ"]:::done
  t05["05 อัปเดตเนื้อหาเว็บไซต์มูลนิธิครั้งเดียว"]:::doing
  t01 --> t05
  t02 --> t05
  t03 --> t05
  t04 --> t05
  classDef done fill:#d3f0dd,stroke:#168447
  classDef doing fill:#fff1d6,stroke:#f5821f
  classDef todo fill:#fff,stroke:#49378a
```

## home-slider-refresh-2026 · เสร็จ 0/1

**Can start now:** 01 เปลี่ยนภาพสไลด์หน้าแรกเป็นชุดใหม่

| # | งาน | สถานะ | ต้องเสร็จก่อน | ไฟล์ |
|---|---|---|---|---|
| 01 | เปลี่ยนภาพสไลด์หน้าแรกเป็นชุดใหม่ | ◐ doing | — | [01-replace-home-slider-images.md](home-slider-refresh-2026/issues/01-replace-home-slider-images.md) |

```mermaid
flowchart LR
  t01["01 เปลี่ยนภาพสไลด์หน้าแรกเป็นชุดใหม่"]:::doing
  classDef done fill:#d3f0dd,stroke:#168447
  classDef doing fill:#fff1d6,stroke:#f5821f
  classDef todo fill:#fff,stroke:#49378a
```

## project-website · เสร็จ 8/8

**Can start now:** เสร็จครบแล้ว

| # | งาน | สถานะ | ต้องเสร็จก่อน | ไฟล์ |
|---|---|---|---|---|
| 01 | ย้ายฟอร์มไป /apply.html และใช้เมนูบน/ท้ายเว็บชุดเดียวทุกหน้า | ✓ done | — | [01-apply-page-and-site-menu.md](project-website/issues/01-apply-page-and-site-menu.md) |
| 02 | Admin แก้เนื้อหาหน้าแรกและท้ายเว็บได้ (สิทธิ์จัดการเนื้อหาเว็บ) | ✓ done | 01 | [02-site-content-editor.md](project-website/issues/02-site-content-editor.md) |
| 03 | อัปโหลดภาพเนื้อหาเว็บและแบนเนอร์สลับภาพหน้าแรก | ✓ done | 02 | [03-images-and-banner.md](project-website/issues/03-images-and-banner.md) |
| 04 | หน้ารู้จักมูลนิธิ และหน้าเครือข่ายการจัดอบรม | ✓ done | 03 | [04-about-and-network-pages.md](project-website/issues/04-about-and-network-pages.md) |
| 05 | หน้าหลักสูตรอบรม และหน้าขั้นตอนการสมัคร (ย้ายคำถามที่พบบ่อยมาที่นี่) | ✓ done | 03 | [05-course-and-steps-pages.md](project-website/issues/05-course-and-steps-pages.md) |
| 06 | เอกสารดาวน์โหลดการอบรม | ✓ done | 01 | [06-download-documents.md](project-website/issues/06-download-documents.md) |
| 07 | ใช้ได้ทั้งโดเมนเก่าและโดเมนใหม่ (canonical และ LINE Login ตามโดเมน) | ✓ done | — | [07-two-domains.md](project-website/issues/07-two-domains.md) |
| 08 | ระบบเดิมได้เนื้อหาและภาพตามเอกสารลูกค้าตอนอัปเดต | ✓ done | 04, 05, 06 | [08-legacy-content-and-images.md](project-website/issues/08-legacy-content-and-images.md) |

```mermaid
flowchart LR
  t01["01 ย้ายฟอร์มไป /apply.html และใช้เมนูบน/ท้ายเว็บชุดเดียวทุกหน้า"]:::done
  t02["02 Admin แก้เนื้อหาหน้าแรกและท้ายเว็บได้ (สิทธิ์จัดการเนื้อหาเว็บ)"]:::done
  t03["03 อัปโหลดภาพเนื้อหาเว็บและแบนเนอร์สลับภาพหน้าแรก"]:::done
  t04["04 หน้ารู้จักมูลนิธิ และหน้าเครือข่ายการจัดอบรม"]:::done
  t05["05 หน้าหลักสูตรอบรม และหน้าขั้นตอนการสมัคร (ย้ายคำถามที่พบบ่อยมาที่นี่)"]:::done
  t06["06 เอกสารดาวน์โหลดการอบรม"]:::done
  t07["07 ใช้ได้ทั้งโดเมนเก่าและโดเมนใหม่ (canonical และ LINE Login ตามโดเมน)"]:::done
  t08["08 ระบบเดิมได้เนื้อหาและภาพตามเอกสารลูกค้าตอนอัปเดต"]:::done
  t01 --> t02
  t02 --> t03
  t03 --> t04
  t03 --> t05
  t01 --> t06
  t04 --> t08
  t05 --> t08
  t06 --> t08
  classDef done fill:#d3f0dd,stroke:#168447
  classDef doing fill:#fff1d6,stroke:#f5821f
  classDef todo fill:#fff,stroke:#49378a
```

## registration-alert-daily-digest · เสร็จ 4/4

**Can start now:** เสร็จครบแล้ว

| # | งาน | สถานะ | ต้องเสร็จก่อน | ไฟล์ |
|---|---|---|---|---|
| 01 | ฟอร์มบอกวันเปิดรับรุ่นถัดไปของมหาวิทยาลัยที่เลือก | ✓ done | — | [01-next-opening-on-form.md](registration-alert-daily-digest/issues/01-next-opening-on-form.md) |
| 02 | ปุ่ม "แจ้งฉันทาง LINE เมื่อเปิดรับ" ลงชื่อรอด้วย LINE และ Admin เห็นจำนวนรอ | ✓ done | 01 | [02-waitlist-signup.md](registration-alert-daily-digest/issues/02-waitlist-signup.md) |
| 03 | ส่ง LINE ครั้งเดียวเมื่อเปิดรับ ยกเลิกด้วยคำสั่งแชต และลบรายการเกิน 1 ปี | ✓ done | 02 | [03-send-alert-and-cancel.md](registration-alert-daily-digest/issues/03-send-alert-and-cancel.md) |
| 04 | สรุปรายวัน 08:00 น. ทาง LINE ถึง Admin ตามสิทธิ์ | ✓ done | 02 | [04-admin-daily-digest.md](registration-alert-daily-digest/issues/04-admin-daily-digest.md) |

```mermaid
flowchart LR
  t01["01 ฟอร์มบอกวันเปิดรับรุ่นถัดไปของมหาวิทยาลัยที่เลือก"]:::done
  t02["02 ปุ่ม 'แจ้งฉันทาง LINE เมื่อเปิดรับ' ลงชื่อรอด้วย LINE และ Admin เห็นจำนวนรอ"]:::done
  t03["03 ส่ง LINE ครั้งเดียวเมื่อเปิดรับ ยกเลิกด้วยคำสั่งแชต และลบรายการเกิน 1 ปี"]:::done
  t04["04 สรุปรายวัน 08:00 น. ทาง LINE ถึง Admin ตามสิทธิ์"]:::done
  t01 --> t02
  t02 --> t03
  t02 --> t04
  classDef done fill:#d3f0dd,stroke:#168447
  classDef doing fill:#fff1d6,stroke:#f5821f
  classDef todo fill:#fff,stroke:#49378a
```

## website-refresh-28-12-2026 · เสร็จ 4/4

**Can start now:** เสร็จครบแล้ว

| # | งาน | สถานะ | ต้องเสร็จก่อน | ไฟล์ |
|---|---|---|---|---|
| 01 | อัปเดตภาพหน้าแรกและมาตรฐานความสูงภาพ | ✓ done | — | [01-home-images-and-layout.md](website-refresh-28-12-2026/issues/01-home-images-and-layout.md) |
| 02 | ปรับหน้าเครือข่ายเป็นเนื้อหาครั้งใหม่ | ✓ done | — | [02-network-page-refresh.md](website-refresh-28-12-2026/issues/02-network-page-refresh.md) |
| 03 | ลบเนื้อหาและจุดนำทางรุ่นที่ลูกค้าไม่อนุมัติ | ✓ done | — | [03-remove-obsolete-content.md](website-refresh-28-12-2026/issues/03-remove-obsolete-content.md) |
| 04 | อัปเดตรูปและเนื้อหาเครื่องมูลนิธิครั้งเดียว | ✓ done | 01, 02, 03 | [04-live-seed-28-dec.md](website-refresh-28-12-2026/issues/04-live-seed-28-dec.md) |

```mermaid
flowchart LR
  t01["01 อัปเดตภาพหน้าแรกและมาตรฐานความสูงภาพ"]:::done
  t02["02 ปรับหน้าเครือข่ายเป็นเนื้อหาครั้งใหม่"]:::done
  t03["03 ลบเนื้อหาและจุดนำทางรุ่นที่ลูกค้าไม่อนุมัติ"]:::done
  t04["04 อัปเดตรูปและเนื้อหาเครื่องมูลนิธิครั้งเดียว"]:::done
  t01 --> t04
  t02 --> t04
  t03 --> t04
  classDef done fill:#d3f0dd,stroke:#168447
  classDef doing fill:#fff1d6,stroke:#f5821f
  classDef todo fill:#fff,stroke:#49378a
```

## white-label-branding · เสร็จ 8/8

**Can start now:** เสร็จครบแล้ว

| # | งาน | สถานะ | ต้องเสร็จก่อน | ไฟล์ |
|---|---|---|---|---|
| 01 | Super Admin ตั้งชื่อเว็บและชื่อหน่วยงาน แล้วหน้าเว็บทุกหน้าเปลี่ยนตาม | ✓ done | — | [01-brand-name-on-web.md](white-label-branding/issues/01-brand-name-on-web.md) |
| 02 | อีเมล LINE ใบประกาศ และ AI ใช้ชื่อเว็บ ชื่อหลักสูตร และชื่อผู้ช่วย AI จากแบรนด์ | ✓ done | 01 | [02-brand-in-email-line-pdf-ai.md](white-label-branding/issues/02-brand-in-email-line-pdf-ai.md) |
| 03 | อัปโหลดโลโก้ ไอคอน และภาพแชร์ลิงก์ แล้วใช้ทุกช่องทาง | ✓ done | 01 | [03-logo-icon-share-image.md](white-label-branding/issues/03-logo-icon-share-image.md) |
| 04 | เลือกสีหลัก 2 สี พร้อมตรวจ contrast แล้วทั้งเว็บเปลี่ยนสี | ✓ done | 01 | [04-theme-colors.md](white-label-branding/issues/04-theme-colors.md) |
| 05 | สวิตช์ปิดภาพประกอบธีมเกษตร | ✓ done | 01 | [05-agri-art-toggle.md](white-label-branding/issues/05-agri-art-toggle.md) |
| 06 | แก้ข้อความหน้าแรก คำอธิบายสำหรับ Google และคำถามที่พบบ่อย | ✓ done | 01 | [06-homepage-text-faq.md](white-label-branding/issues/06-homepage-text-faq.md) |
| 07 | ติดตั้งให้ลูกค้าใหม่ได้โดยไม่มีชื่อเจ้าเดิม คู่มือ หน้าความพร้อม และ Powered by | ✓ done | 01 | [07-new-customer-setup.md](white-label-branding/issues/07-new-customer-setup.md) |
| 08 | ตรวจทั้งระบบว่าไม่มีชื่อเจ้าเดิมหลงเหลือ และกันไม่ให้กลับมา | ✓ done | 02, 03, 04, 05, 06, 07 | [08-no-leftover-brand-check.md](white-label-branding/issues/08-no-leftover-brand-check.md) |

```mermaid
flowchart LR
  t01["01 Super Admin ตั้งชื่อเว็บและชื่อหน่วยงาน แล้วหน้าเว็บทุกหน้าเปลี่ยนตาม"]:::done
  t02["02 อีเมล LINE ใบประกาศ และ AI ใช้ชื่อเว็บ ชื่อหลักสูตร และชื่อผู้ช่วย AI จากแบรนด์"]:::done
  t03["03 อัปโหลดโลโก้ ไอคอน และภาพแชร์ลิงก์ แล้วใช้ทุกช่องทาง"]:::done
  t04["04 เลือกสีหลัก 2 สี พร้อมตรวจ contrast แล้วทั้งเว็บเปลี่ยนสี"]:::done
  t05["05 สวิตช์ปิดภาพประกอบธีมเกษตร"]:::done
  t06["06 แก้ข้อความหน้าแรก คำอธิบายสำหรับ Google และคำถามที่พบบ่อย"]:::done
  t07["07 ติดตั้งให้ลูกค้าใหม่ได้โดยไม่มีชื่อเจ้าเดิม คู่มือ หน้าความพร้อม และ Powered by"]:::done
  t08["08 ตรวจทั้งระบบว่าไม่มีชื่อเจ้าเดิมหลงเหลือ และกันไม่ให้กลับมา"]:::done
  t01 --> t02
  t01 --> t03
  t01 --> t04
  t01 --> t05
  t01 --> t06
  t01 --> t07
  t02 --> t08
  t03 --> t08
  t04 --> t08
  t05 --> t08
  t06 --> t08
  t07 --> t08
  classDef done fill:#d3f0dd,stroke:#168447
  classDef doing fill:#fff1d6,stroke:#f5821f
  classDef todo fill:#fff,stroke:#49378a
```
