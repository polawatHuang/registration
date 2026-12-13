// ใช้: npm run admin:reset-password -- <username>  (Plesk: Run Node.js commands พิมพ์ run admin:reset-password -- ชื่อผู้ใช้)
// ระบบสุ่มรหัสชั่วคราวและแสดงครั้งเดียว ไม่ต้องพิมพ์รหัสลงคำสั่ง (npm จดคำสั่งลงไฟล์ log)
import { pool } from '../src/config/db.js';
import { resetAdminPassword } from '../src/services/adminUserService.js';

const [username] = process.argv.slice(2);
try {
  if (!username) throw new Error('ต้องระบุชื่อผู้ใช้ เช่น run admin:reset-password -- admin');
  const { password, status } = await resetAdminPassword(username, { ip: 'cli' });
  console.log(`รหัสผ่านชั่วคราว: ${password}`);
  console.log(`เข้าสู่ระบบที่ /admin/login.html ด้วยชื่อ ${username} แล้วเปลี่ยนรหัสที่เมนูผู้ใช้ทันที (บัญชีนี้ถูกออกจากระบบทุกเครื่องแล้ว)`);
  if (status !== 'active') console.log('บัญชีนี้ถูกปิดใช้งานอยู่ ให้ Super Admin คนอื่นเปิดใช้งานก่อน หรือสร้างบัญชีใหม่ด้วย admin:create');
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
