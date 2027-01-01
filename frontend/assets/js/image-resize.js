/**
 * ย่อภาพในเบราว์เซอร์ของ Admin ก่อนอัปโหลด เซิร์ฟเวอร์จึงไม่ต้องมีไลบรารีย่อภาพ (Plesk อาจติดตั้ง sharp ไม่ได้)
 * ได้ WebP คุณภาพ 0.75 เบราว์เซอร์ที่สร้าง WebP ไม่ได้ (คืน PNG มาแทน) ใช้ JPEG เพื่อไม่ให้ไฟล์ใหญ่เกิน
 */
export const IMAGE_WIDTH = { banner: 1600, mobile: 1080, card: 800, logo: 400, figure: 1200 };

const toBlob = (c, type, q) => new Promise((ok) => { c.toBlob(ok, type, q); });

export async function resizeImage(file, kind) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('รับเฉพาะภาพ PNG, JPG หรือ WebP');
  let img;
  // from-image หมุนภาพจากมือถือให้ถูกด้านตามข้อมูล EXIF
  try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('เปิดภาพนี้ไม่ได้ ลองบันทึกเป็น PNG หรือ JPG ใหม่'); }
  const s = Math.min(1, IMAGE_WIDTH[kind] / img.width);
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, c.width, c.height);
  img.close?.();
  const webp = await toBlob(c, 'image/webp', 0.75);
  return webp?.type === 'image/webp' ? webp : toBlob(c, 'image/jpeg', 0.8);
}
