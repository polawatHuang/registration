/** คำนวณชุดสีธีมจากสีหลัก 2 สี และตรวจ contrast ตาม WCAG 2.x */
export const HEX = /^#[0-9a-f]{6}$/;
export const LEGACY = { primary: '#49378a', secondary: '#168447' };
// ค่าเดิมใน base.css ใช้เมื่อสีหลักเป็นค่าเดิม เพื่อให้ลูกค้าเจ้าเดิมเห็นเหมือนเดิมทุกพิกเซล
const LEGACY_SHADES = {
  primary: { purple: '#49378a', 'purple-2': '#6a4fc0', 'purple-deep': '#2c1f63', lilac: '#f4f0fc', 'lilac-2': '#e4d9f9', 'lilac-3': '#cdbcf2', 'lilac-4': '#efeaf8', 'lilac-5': '#eee8f8' },
  secondary: { green: '#168447', 'green-2': '#35a66a', 'green-deep': '#0d5c30', 'green-3': '#0f7a3c', 'green-4': '#2f9a48', 'green-5': '#0c6133', 'green-6': '#2b7d29', 'green-7': '#33862d', 'green-8': '#1c7a37' },
};

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export function hexToHsl(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b); const min = Math.min(r, g, b); const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
export function hslToHex([h, s, l]) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return `#${[0, 8, 4].map((n) => Math.round(clamp(f(n)) * 255).toString(16).padStart(2, '0')).join('')}`;
}
const shift = (hex, dl, ds = 0) => { const [h, s, l] = hexToHsl(hex); return hslToHex([h, clamp(s + ds), clamp(l + dl)]); };
const tint = (hex, l, s) => { const [h, s0] = hexToHsl(hex); return hslToHex([h, Math.min(s0, s), l]); };

/** ความสว่างสัมพัทธ์ตามนิยามของ WCAG */
export function luminance(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** สีย่อยทั้งหมดที่ CSS ใช้ ค่าคงที่ในชื่อตัวแปรยังเป็น purple/green เพื่อไม่ต้องแก้ CSS ทั้งระบบ */
export function themeShades(primary, secondary) {
  const p = primary === LEGACY.primary ? LEGACY_SHADES.primary : {
    purple: primary, 'purple-2': shift(primary, 0.12, 0.05), 'purple-deep': shift(primary, -0.14),
    lilac: tint(primary, 0.97, 0.6), 'lilac-2': tint(primary, 0.92, 0.6), 'lilac-3': tint(primary, 0.84, 0.6), 'lilac-4': tint(primary, 0.95, 0.45), 'lilac-5': tint(primary, 0.94, 0.45),
  };
  const g = secondary === LEGACY.secondary ? LEGACY_SHADES.secondary : { green: secondary, 'green-2': shift(secondary, 0.12), 'green-deep': shift(secondary, -0.12), 'green-3': shift(secondary, -0.04), 'green-4': shift(secondary, 0.06), 'green-5': shift(secondary, -0.08), 'green-6': secondary, 'green-7': shift(secondary, 0.03), 'green-8': shift(secondary, -0.04) };
  return { ...p, ...g };
}

/** ปุ่มและแถบหัวใช้ตัวอักษรสีขาวบนสีหลักและสีรอง จึงต้องได้อย่างน้อย 4.5:1 (WCAG AA ตัวอักษรปกติ) */
export function colorProblems(primary, secondary) {
  const out = [];
  for (const [field, hex] of [['colorPrimary', primary], ['colorSecondary', secondary]]) {
    const ratio = contrast(hex, '#ffffff');
    if (ratio < 4.5) out.push({ field, message: `สีนี้อ่อนเกินไป ตัวอักษรสีขาวบนสีนี้อ่านยาก (contrast ${ratio.toFixed(1)}:1 ต้องได้อย่างน้อย 4.5:1) เลือกสีที่เข้มกว่านี้` });
  }
  return out;
}

export const themeCss = (shades) => `:root{${Object.entries(shades).map(([k, v]) => `--${k}:${v}`).join(';')}}\n`;

const LEGACY_HEX = { '168447': 'green', '49378a': 'purple', '6a4fc0': 'purple-2', '2c1f63': 'purple-deep', f4f0fc: 'lilac' };
/** แทนสีธีมเดิมในอีเมลและ Flex ด้วยสีของแบรนด์ (คงตัวพิมพ์เล็ก/ใหญ่ตามต้นฉบับ) ระบบเดิมจึงได้ข้อความเหมือนเดิมทุกตัวอักษร */
export function recolor(text, shades) {
  return text.replace(/#(168447|49378a|6a4fc0|2c1f63|f4f0fc)\b/gi, (m, hex) => {
    const v = shades[LEGACY_HEX[hex.toLowerCase()]];
    return /[A-F]/.test(m) ? v.toUpperCase() : v;
  });
}
/** recolor สำหรับ object (Flex) */
export const recolorJson = (obj, shades) => JSON.parse(recolor(JSON.stringify(obj), shades));
