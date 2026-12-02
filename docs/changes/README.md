# docs/changes — งานแต่ละเรื่อง

หนึ่งโฟลเดอร์ต่อหนึ่งเรื่อง สร้างด้วย `/to-spec` และ `/to-tickets` (ดู `AGENTS.md`)

```
docs/changes/
├── FLOW.md                  ← สถานะรวม สร้างด้วย npm run tickets:flow อย่าแก้เอง
└── <ชื่อเรื่อง>/
    ├── spec.md              ← ปัญหา ทางแก้ user story การตัดสินใจ สิ่งที่ไม่ทำ
    └── issues/
        ├── 01-<slug>.md     ← ticket ใบละไฟล์
        └── 02-<slug>.md
```

หัว ticket:
```yaml
---
title: admin เพิ่มห้องประชุม
status: todo        # todo | doing | done
depends: [01]       # ใบที่ต้องเสร็จก่อน
---
```

ดูว่าใบไหนเริ่มได้: `npm run tickets:flow` แล้วเปิด `FLOW.md` ตรง "Can start now"
