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

/**
 * เมนูบนของผู้สมัคร ทุกหน้าใช้ชุดเดียวกัน เซิร์ฟเวอร์แทรกให้เพื่อให้แก้ที่เดียวและเห็นเมนูได้แม้ JavaScript ยังไม่โหลด
 * หน้าเนื้อหาอื่นของเว็บไซต์โครงการจะเพิ่มเข้ามาเมื่อมีเนื้อหา (ชุดติดตั้งใหม่จึงไม่มีลิงก์ไปหน้าว่าง)
 */
export const SITE_MENU = [{ path: '/', label: 'หน้าแรก' }];
const siteHeader = (brand, current) => `<header class="site-head"><a class="mini" href="/" aria-label="หน้าแรก ${html(brand.name)}">${brandMark(brand)}</a>`
  + `<nav class="site-nav" id="siteNav" aria-label="เมนูหลัก">${SITE_MENU.map((m) => `<a href="${m.path}"${m.path === current ? ' aria-current="page"' : ''}>${html(m.label)}</a>`).join('')}</nav>`
  + '<div class="head-actions"><a class="btn btn-login" id="loginBtn" href="/me.html"><i class="bi bi-box-arrow-in-right" aria-hidden="true"></i> เข้าสู่ระบบ</a>'
  + '<button type="button" class="menu-toggle" aria-expanded="false" aria-controls="siteNav"><i class="bi bi-list" aria-hidden="true"></i><span class="sr">เมนู</span></button></div></header>';
// ช่องติดต่อและบรรทัดลิขสิทธิ์มาจากหน้าตั้งค่า/ข้อกฎหมายซึ่งเปลี่ยนได้โดยไม่เปลี่ยนแบรนด์ จึงให้ shell.js เติม ไม่เก็บในแคชหน้า
const siteFooter = () => '<footer class="foot" id="foot"><nav aria-label="ติดต่อ" id="footContact"></nav>'
  + '<nav aria-label="ลิงก์ด่วน"><a href="/apply.html">สมัครอบรม</a><a href="/tracking.html">ติดตามสถานะ</a><a href="/me.html">พื้นที่ของฉัน</a></nav>'
  + '<nav aria-label="ข้อกฎหมาย"><a href="/privacy.html">ประกาศความเป็นส่วนตัว</a><a href="/policy.html">เงื่อนไขการใช้งานและนโยบายเว็บไซต์</a><a href="/policy.html#cookies">คุกกี้</a><a href="/policy.html#copyright">ลิขสิทธิ์</a></nav>'
  + '<p class="copy-line" id="copyLine"></p></footer>';

/** path ของหน้าที่กำลังเติม ใช้ทำเครื่องหมายเมนูหน้าปัจจุบัน */
export const pagePath = (file) => `/${file.replace(/\\/g, '/').replace(/(^|\/)index\.html$/, '$1')}`;

export function renderBrand(text, type, brand, appUrl, { path = '' } = {}) {
  if (type === 'html') text = agriBlocks(text, Boolean(brand.agriArt));
  const value = (scope, key) => (scope === 'app' ? (key === 'url' ? appUrl : undefined) : scope === 'brand' ? brand[key] : undefined);
  const fill = (s, esc) => s.replace(TOKEN, (m, scope, key) => {
    if (scope === 'html' && type === 'html' && key === 'mark') return brandMark(brand);
    if (scope === 'html' && type === 'html' && key === 'partners') return partners(brand);
    if (scope === 'html' && type === 'html' && key === 'heroText') return heroText(brand);
    if (scope === 'html' && type === 'html' && key === 'faq') return faq(brand);
    if (scope === 'html' && type === 'html' && key === 'siteHeader') return siteHeader(brand, path);
    if (scope === 'html' && type === 'html' && key === 'siteFooter') return siteFooter();
    if (scope === 'ld' && esc === json && key === 'faq') return ldFaq(brand, appUrl);
    if (scope === 'html' || scope === 'ld') return m;
    const v = value(scope, key);
    return v === undefined ? m : esc(v);
  });
  if (type === 'json') return fill(text, json);
  if (type !== 'html') return fill(text, html);
  return fill(text.replace(LD, (_m, open, body, close) => open + fill(body, json) + close), html);
}
