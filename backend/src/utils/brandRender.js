/**
 * แทนที่ token แบรนด์ในไฟล์หน้าเว็บ ไม่แตะฐานข้อมูล จึงใช้ในการทดสอบหน้าเว็บได้ตรง ๆ
 * token: {{brand.name}} {{brand.fullName}} {{brand.org}} {{app.url}} …
 * {{html.mark}} คือ markup ที่ประกอบจากค่าที่ escape แล้วเท่านั้น (โลโก้ หรือชื่อ + ใบไม้)
 * {{ld.faq}} คือรายการ FAQPage ใน JSON-LD (มีจุลภาคนำหน้า) ว่างเมื่อไม่มีคำถาม
 */
const TOKEN = /\{\{(brand|app|html|ld)\.(\w+)\}\}/g;
const LD = /(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g;
export const BRAND_TYPES = { '.html': 'html', '.xml': 'xml', '.txt': 'text', '.webmanifest': 'json' };

const html = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// ค่าใน JSON-LD ต้องไม่ปิดแท็ก <script> ได้ จึงแปลง < > & เป็น \u เสมอ
const json = (v) => JSON.stringify(String(v)).slice(1, -1).replace(/[<>&]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

/** โลโก้ที่อัปโหลด หรือชื่อเว็บเป็นตัวอักษร (ระบบเดิมมีใบไม้ต่อท้าย) ไม่มีภาพแตกเมื่อไม่มีโลโก้ */
export function brandMark(brand) {
  if (brand.logoUrl) return `<img class="brand-logo" src="${html(brand.logoUrl)}" alt="${html(brand.name)}">`;
  return `${html(brand.name)}${brand.leaf ? ' <img src="/assets/images/leaf.svg" alt="">' : ''}`;
}

/** ภาพโลโก้หน่วยงานร่วมของลูกค้าเจ้าเดิม แสดงเฉพาะระบบเดิมที่ยังไม่อัปโหลดโลโก้ ระบบอื่นไม่เห็นชื่อหน่วยงานของเจ้าเดิม */
const partners = (brand) => (brand.legacy && !brand.logoUrl ? '<img class="logos" src="/assets/images/logos-temp.png" width="212" height="72" alt="กรมวิชาการเกษตร และ CO-OP Cyber Brain Foundation 2013">' : '');

// ภาพและข้อความธีมเกษตรตัดออกตั้งแต่เซิร์ฟเวอร์ เบราว์เซอร์จึงไม่โหลดภาพแล้วซ่อนทีหลัง
const AGRI = /<!-- agri -->([\s\S]*?)(?:<!-- else -->([\s\S]*?))?<!-- \/agri -->/g;
const agriBlocks = (text, on) => text.replace(AGRI, (_m, yes, no = '') => (on ? yes : no));

/** ข้อความใต้หัวข้อ ซ่อนทั้งบรรทัดเมื่อว่าง เพื่อไม่ให้เหลือกรอบเปล่า */
const heroText = (brand) => (brand.heroText ? `<p class="course">${html(brand.heroText)}</p>` : '');
/** คำถามที่พบบ่อยใช้ details/summary ทำงานได้แม้ JavaScript ยังไม่โหลด และ Google อ่านเนื้อหาได้ */
const faq = (brand) => (brand.faq?.length
  ? `<section aria-labelledby="faqTitle"><h2 id="faqTitle">คำถามที่พบบ่อย</h2>${brand.faq.map((f) => `<details class="faq"><summary>${html(f.q)}</summary><p>${html(f.a)}</p></details>`).join('')}</section>`
  : '');
// Google ไม่ยอมรับ FAQPage ที่ไม่มีคำถาม จึงตัดทั้งรายการออก
const ldFaq = (brand, appUrl) => (brand.faq?.length
  ? `,${JSON.stringify({ '@type': 'FAQPage', '@id': `${appUrl}/#faq`, mainEntity: brand.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }).replace(/[<>&]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)}`
  : '');

export function renderBrand(text, type, brand, appUrl) {
  if (type === 'html') text = agriBlocks(text, Boolean(brand.agriArt));
  const value = (scope, key) => (scope === 'app' ? (key === 'url' ? appUrl : undefined) : scope === 'brand' ? brand[key] : undefined);
  const fill = (s, esc) => s.replace(TOKEN, (m, scope, key) => {
    if (scope === 'html' && type === 'html' && key === 'mark') return brandMark(brand);
    if (scope === 'html' && type === 'html' && key === 'partners') return partners(brand);
    if (scope === 'html' && type === 'html' && key === 'heroText') return heroText(brand);
    if (scope === 'html' && type === 'html' && key === 'faq') return faq(brand);
    if (scope === 'ld' && esc === json && key === 'faq') return ldFaq(brand, appUrl);
    if (scope === 'html' || scope === 'ld') return m;
    const v = value(scope, key);
    return v === undefined ? m : esc(v);
  });
  if (type === 'json') return fill(text, json);
  if (type !== 'html') return fill(text, html);
  return fill(text.replace(LD, (_m, open, body, close) => open + fill(body, json) + close), html);
}
