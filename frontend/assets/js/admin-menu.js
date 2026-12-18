/**
 * รายชื่อเมนู Admin ไฟล์เดียวที่หน้าเว็บและผู้ช่วย Admin (เซิร์ฟเวอร์) ใช้ร่วมกัน เพิ่มเมนูแล้วผู้ช่วยรู้ทันที
 * ไฟล์นี้ต้องเป็นข้อมูลล้วน ห้าม import อะไรที่ใช้ได้เฉพาะในเบราว์เซอร์
 */
/** หมวด → [หน้า, ไอคอน, ชื่อ, สิทธิ์, คำค้นอื่น, hash] เรียงตามความถี่ที่ใช้ */
export const GROUPS = [
  ['', [['dashboard', 'grid-1x2-fill', 'ภาพรวม', 'applicants.view', 'หน้าแรก สรุป กราฟ dashboard']]],
  ['รับสมัครและอบรม', [
    ['applications', 'people-fill', 'ผู้สมัคร', 'applicants.view', 'ใบสมัคร ตรวจเอกสาร อนุมัติ export excel'],
    ['attendance', 'qr-code-scan', 'เช็กชื่อ', 'attendance.manage', 'สแกน qr เช็กอิน เช็คอิน เช็กเอาต์ ประกาศผล'],
    ['certificates', 'award-fill', 'ใบประกาศ', 'certificates.manage', 'ใบประกาศนียบัตร certificate pdf ออกใบ'],
    ['catalog', 'ui-checks', 'หลักสูตรและรุ่น', 'catalog.manage', 'ตัวเลือกฟอร์ม มหาวิทยาลัย รุ่นอบรม ระยะเวลาเปิดร้าน ข้อ 1 ข้อ 2 ข้อ 11'],
  ]],
  ['พูดคุยกับผู้สมัคร', [
    ['chat', 'chat-dots-fill', 'แชต', 'chat.reply', 'ข้อความ ตอบลูกค้า แชท เปิดปิด ai'],
    ['notifications', 'bell-fill', 'แจ้งเตือน', 'notifications.manage', 'ส่งข้อความ ส่งกลุ่ม เตือนอบรม template ผู้รับ'],
    ['line', 'line', 'LINE OA', 'notifications.manage', 'rich menu liff เมนูไลน์ ข้อความต้อนรับ'],
  ]],
  ['ผู้ช่วย AI', [
    ['ai-knowledge', 'robot', 'คลังความรู้ AI', 'ai.manage', 'faq ถามตอบ อัปโหลดไฟล์ ทดสอบ'],
    ['ai-knowledge', 'lightning-charge-fill', 'เครดิต AI', 'ai.manage', 'minimax เครดิตหมด เติมเงิน ยอด token', 'credit'],
  ]],
  ['ดูแลระบบ', [
    ['settings', 'gear-fill', 'ตั้งค่าระบบ', 'settings.manage', 'ความพร้อม สำรองข้อมูล backup'],
    ['site', 'window-stack', 'เนื้อหาเว็บ', 'site.manage', 'หน้าแรก แบนเนอร์ การ์ด ค่าอบรม ท้ายเว็บ ที่อยู่ seo google เว็บไซต์โครงการ'],
    ['brand', 'palette-fill', 'แบรนด์', 'branding.manage', 'ชื่อเว็บ โลโก้ สี หน่วยงาน white label'],
    ['users', 'person-badge-fill', 'ผู้ใช้และสิทธิ์', 'users.manage', 'เจ้าหน้าที่ รหัสผ่าน admin role'],
    ['retention', 'trash3-fill', 'ลบข้อมูล (PDPA)', 'retention.manage', 'คำขอลบ ระยะเวลาเก็บ'],
    ['audit-logs', 'shield-lock-fill', 'บันทึกการใช้งาน', 'audit.view', 'audit log ประวัติ'],
  ]],
];
/** ทางลัดไปแท็บย่อย พบได้จากการค้นหา */
export const SHORTCUTS = [
  ['settings', 'key-fill', 'API key: LINE, MiniMax, อีเมล', 'integrations.manage', 'smtp ไลน์ channel secret token liff', 'api'], ['settings', 'megaphone-fill', 'ช่องทางติดต่อและวิธีชำระเงิน', 'settings.manage', 'โทรศัพท์ ประกาศหน้าเว็บ', 'site'],
  ['settings', 'file-earmark-text-fill', 'กฎหมาย/PDPA', 'settings.manage', 'ประกาศความเป็นส่วนตัว นโยบาย', 'legal'], ['settings', 'clipboard2-check-fill', 'ความพร้อมและสำรองข้อมูล', 'settings.manage', 'ระบบ backup', 'system'],
  ['ai-knowledge', 'graph-up', 'รายงานและค่าใช้จ่าย AI', 'ai.manage', 'คำถามที่ตอบไม่ได้', 'report'], ['ai-knowledge', 'sliders', 'ตั้งค่า AI', 'ai.manage', 'max tokens temperature', 'settings'], ['ai-knowledge', 'chat-square-text', 'ทดสอบถาม AI', 'ai.manage', '', 'test'],
];
export const MENU = GROUPS.flatMap(([, items]) => items);
