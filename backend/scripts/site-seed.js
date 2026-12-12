// ใส่เนื้อหาและภาพเว็บไซต์โครงการของมูลนิธิ ใช้เฉพาะเครื่องของมูลนิธิที่ db:migrate ไม่ได้ใส่ให้ (brand_legacy = 0)
// ห้ามรันบนเครื่องของลูกค้ารายอื่น: เนื้อหาเป็นของมูลนิธิ
import { pool } from '../src/config/db.js';
import { seedSiteContent } from '../src/utils/migrator.js';

try {
  const done = await seedSiteContent();
  console.log(done ? 'ใส่เนื้อหาเว็บไซต์โครงการแล้ว เปิดหน้าแรกเพื่อตรวจ' : 'เคยใส่เนื้อหาไปแล้ว ไม่ได้เปลี่ยนอะไร (แก้เนื้อหาที่ Admin > เนื้อหาเว็บ)');
} catch (err) {
  console.error(`site:seed หยุด: ${err.message}`);
  console.error('ไม่มีข้อมูลถูกเปลี่ยน รัน db:migrate ให้ผ่านก่อนแล้วลองใหม่');
  process.exitCode = 1;
} finally {
  await pool.end();
}
