# FLOW — สถานะงาน

> สร้างอัตโนมัติด้วย `npm run tickets:flow` อย่าแก้ไฟล์นี้เอง

## white-label-branding · เสร็จ 1/8

**Can start now:** 02 อีเมล LINE ใบประกาศ และ AI ใช้ชื่อเว็บ ชื่อหลักสูตร และชื่อผู้ช่วย AI จากแบรนด์ · 03 อัปโหลดโลโก้ ไอคอน และภาพแชร์ลิงก์ แล้วใช้ทุกช่องทาง · 04 เลือกสีหลัก 2 สี พร้อมตรวจ contrast แล้วทั้งเว็บเปลี่ยนสี · 05 สวิตช์ปิดภาพประกอบธีมเกษตร · 06 แก้ข้อความหน้าแรก คำอธิบายสำหรับ Google และคำถามที่พบบ่อย · 07 ติดตั้งให้ลูกค้าใหม่ได้โดยไม่มีชื่อเจ้าเดิม คู่มือ หน้าความพร้อม และ Powered by

| # | งาน | สถานะ | ต้องเสร็จก่อน | ไฟล์ |
|---|---|---|---|---|
| 01 | Super Admin ตั้งชื่อเว็บและชื่อหน่วยงาน แล้วหน้าเว็บทุกหน้าเปลี่ยนตาม | ✓ done | — | [01-brand-name-on-web.md](white-label-branding/issues/01-brand-name-on-web.md) |
| 02 | อีเมล LINE ใบประกาศ และ AI ใช้ชื่อเว็บ ชื่อหลักสูตร และชื่อผู้ช่วย AI จากแบรนด์ | ○ todo | 01 | [02-brand-in-email-line-pdf-ai.md](white-label-branding/issues/02-brand-in-email-line-pdf-ai.md) |
| 03 | อัปโหลดโลโก้ ไอคอน และภาพแชร์ลิงก์ แล้วใช้ทุกช่องทาง | ○ todo | 01 | [03-logo-icon-share-image.md](white-label-branding/issues/03-logo-icon-share-image.md) |
| 04 | เลือกสีหลัก 2 สี พร้อมตรวจ contrast แล้วทั้งเว็บเปลี่ยนสี | ○ todo | 01 | [04-theme-colors.md](white-label-branding/issues/04-theme-colors.md) |
| 05 | สวิตช์ปิดภาพประกอบธีมเกษตร | ○ todo | 01 | [05-agri-art-toggle.md](white-label-branding/issues/05-agri-art-toggle.md) |
| 06 | แก้ข้อความหน้าแรก คำอธิบายสำหรับ Google และคำถามที่พบบ่อย | ○ todo | 01 | [06-homepage-text-faq.md](white-label-branding/issues/06-homepage-text-faq.md) |
| 07 | ติดตั้งให้ลูกค้าใหม่ได้โดยไม่มีชื่อเจ้าเดิม คู่มือ หน้าความพร้อม และ Powered by | ○ todo | 01 | [07-new-customer-setup.md](white-label-branding/issues/07-new-customer-setup.md) |
| 08 | ตรวจทั้งระบบว่าไม่มีชื่อเจ้าเดิมหลงเหลือ และกันไม่ให้กลับมา | ○ todo | 02, 03, 04, 05, 06, 07 | [08-no-leftover-brand-check.md](white-label-branding/issues/08-no-leftover-brand-check.md) |

```mermaid
flowchart LR
  t01["01 Super Admin ตั้งชื่อเว็บและชื่อหน่วยงาน แล้วหน้าเว็บทุกหน้าเปลี่ยนตาม"]:::done
  t02["02 อีเมล LINE ใบประกาศ และ AI ใช้ชื่อเว็บ ชื่อหลักสูตร และชื่อผู้ช่วย AI จากแบรนด์"]:::todo
  t03["03 อัปโหลดโลโก้ ไอคอน และภาพแชร์ลิงก์ แล้วใช้ทุกช่องทาง"]:::todo
  t04["04 เลือกสีหลัก 2 สี พร้อมตรวจ contrast แล้วทั้งเว็บเปลี่ยนสี"]:::todo
  t05["05 สวิตช์ปิดภาพประกอบธีมเกษตร"]:::todo
  t06["06 แก้ข้อความหน้าแรก คำอธิบายสำหรับ Google และคำถามที่พบบ่อย"]:::todo
  t07["07 ติดตั้งให้ลูกค้าใหม่ได้โดยไม่มีชื่อเจ้าเดิม คู่มือ หน้าความพร้อม และ Powered by"]:::todo
  t08["08 ตรวจทั้งระบบว่าไม่มีชื่อเจ้าเดิมหลงเหลือ และกันไม่ให้กลับมา"]:::todo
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
