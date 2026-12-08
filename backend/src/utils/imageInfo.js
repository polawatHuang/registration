/**
 * อ่านชนิดและขนาดภาพจาก header ของไฟล์เอง ไม่เชื่อนามสกุลหรือ mime ที่เบราว์เซอร์ส่งมา
 * และไม่ต้องใช้ไลบรารี native (Plesk อาจติดตั้ง sharp ไม่ได้)
 * รองรับ PNG, JPEG, WebP เท่านั้น ไม่รับ SVG เพราะมีสคริปต์ฝังได้
 */
function png(b) {
  if (b.length < 24 || !b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) || b.toString('latin1', 12, 16) !== 'IHDR') return null;
  return { mime: 'image/png', ext: 'png', width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}
function jpeg(b) {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  // ไล่ marker หา SOF (C0–CF ยกเว้น C4 C8 CC) ซึ่งเก็บขนาดภาพ
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m === 0xff) { i += 1; continue; }
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    if (m === 0xd9 || m === 0xda) return null;
    const len = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { mime: 'image/jpeg', ext: 'jpg', width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
    i += 2 + len;
  }
  return null;
}
function webp(b) {
  if (b.length < 30 || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP') return null;
  const chunk = b.toString('latin1', 12, 16);
  const out = (width, height) => ({ mime: 'image/webp', ext: 'webp', width, height });
  if (chunk === 'VP8 ') return out(b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff);
  if (chunk === 'VP8L') { const v = b.readUInt32LE(21); return out((v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1); }
  if (chunk === 'VP8X') return out(b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1);
  return null;
}
export function imageInfo(buffer) {
  if (!Buffer.isBuffer(buffer)) return null;
  const info = png(buffer) ?? jpeg(buffer) ?? webp(buffer);
  return info && info.width > 0 && info.height > 0 ? info : null;
}
