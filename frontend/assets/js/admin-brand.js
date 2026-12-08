import { get, send, upload } from './api.js';
import { busy, confirmDialog, h, icon, toast } from './ui.js';
import { failed, initAdmin, skeleton } from './admin.js';

const main = await initAdmin('brand');
const FIELDS = [
  ['name', 'ชื่อเว็บ (สั้น)', 40, 'แสดงที่หัวเว็บ แท็บเบราว์เซอร์ และผลค้นหา Google'],
  ['fullName', 'ชื่อเต็มหรือคำโปรย', 120, 'แสดงใต้ชื่อเว็บในหน้าแรก'],
  ['org', 'ชื่อหน่วยงานท้ายเว็บ', 200, 'เว้นว่างได้ ถ้าว่างจะใช้ชื่อเจ้าของลิขสิทธิ์จากหน้ากฎหมาย/PDPA'],
  ['courseName', 'ชื่อหลักสูตร', 150, 'ใช้ในตัวอย่างใบประกาศ และให้ผู้ช่วย AI รู้ว่าตอบเรื่องหลักสูตรอะไร'],
  ['aiName', 'ชื่อผู้ช่วย AI', 20, 'ชื่อผู้ส่งข้อความ AI ใน LINE (ไม่เกิน 20 ตัวตามข้อจำกัดของ LINE)'],
];
// ช่องหน้าแรก: area = กล่องหลายบรรทัด, count = แสดงตัวนับ (Google ตัดคำอธิบายที่ยาวเกินราว 160 ตัว)
const HOME = [
  ['heroTitle', 'หัวข้อใหญ่ของหน้าแรก', 120, 'ใช้เป็นชื่อหน้าในแท็บเบราว์เซอร์ ผลค้นหา Google และตอนแชร์ลิงก์'],
  ['heroText', 'คำอธิบายใต้หัวข้อ', 300, 'แสดงใต้ชื่อเว็บในหน้าแรก เว้นว่างได้ ขึ้นบรรทัดใหม่ได้', { area: true }],
  ['seoDescription', 'คำอธิบายสำหรับ Google', 160, 'ข้อความใต้ชื่อเว็บในผลค้นหาและตอนแชร์ลิงก์', { count: true }],
];
const FAQ_MAX = 20;

// ---------- คำถามที่พบบ่อย ----------
function faqView(d, errs) {
  let items = (d.values.faq ?? []).map((f) => ({ ...f }));
  const list = h('div', { style: { display: 'grid', gap: '12px' } });
  const add = h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { items.push({ q: '', a: '' }); paint(); list.lastElementChild?.querySelector('input')?.focus(); } }, icon('plus-lg'), 'เพิ่มคำถาม');
  const move = (i, to) => { [items[i], items[to]] = [items[to], items[i]]; paint(); };
  function paint() {
    for (const k of Object.keys(errs)) if (k.startsWith('faq.')) delete errs[k];
    list.replaceChildren(...items.map((f, i) => {
      errs[`faq.${i}.q`] = h('span', { class: 'e', role: 'alert' }); errs[`faq.${i}.a`] = h('span', { class: 'e', role: 'alert' });
      const q = h('input', { class: 'input', value: f.q, maxlength: 200, 'aria-label': `คำถามข้อ ${i + 1}`, oninput: (e) => { f.q = e.target.value; } });
      const a = h('textarea', { class: 'input', rows: 3, maxlength: 1000, 'aria-label': `คำตอบข้อ ${i + 1}`, oninput: (e) => { f.a = e.target.value; } });
      a.value = f.a;
      const btn = (ic, label, fn, off) => h('button', { class: 'btn btn-sm', type: 'button', title: label, 'aria-label': `${label} ข้อ ${i + 1}`, disabled: off, onclick: fn }, icon(ic));
      return h('div', { class: 'fld wide', style: { padding: '12px', border: '1px solid var(--lilac-4)', 'border-radius': '14px' } },
        h('span', {}, `ข้อ ${i + 1}`), q, errs[`faq.${i}.q`], a, errs[`faq.${i}.a`],
        h('div', { class: 'bar-actions' }, btn('arrow-up', 'เลื่อนขึ้น', () => move(i, i - 1), i === 0), btn('arrow-down', 'เลื่อนลง', () => move(i, i + 1), i === items.length - 1), btn('trash3', 'ลบ', () => { items.splice(i, 1); paint(); })));
    }));
    if (!items.length) list.append(h('p', { class: 'muted' }, 'ยังไม่มีคำถาม หน้าแรกจะซ่อนส่วนคำถามที่พบบ่อย'));
    add.disabled = items.length >= FAQ_MAX;
  }
  paint();
  errs.faq = h('span', { class: 'e', role: 'alert' });
  return { value: () => items.map((f) => ({ q: f.q.trim(), a: f.a.trim() })),
    el: [h('h2', { style: { 'margin-top': '20px' } }, 'คำถามที่พบบ่อย'), h('p', { class: 'muted', style: { 'margin-bottom': '12px' } }, `แสดงในหน้าแรกตามลำดับนี้ และส่งให้ Google เป็นข้อมูล FAQ ได้ไม่เกิน ${FAQ_MAX} ข้อ`), list, errs.faq, h('div', { class: 'bar-actions', style: { 'margin-top': '10px' } }, add)] };
}

// ---------- สี ----------
// สูตรเดียวกับเซิร์ฟเวอร์ (utils/color.js) เพื่อเตือนทันทีก่อนกดบันทึก เซิร์ฟเวอร์ตรวจซ้ำอีกครั้ง
const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (hex) => 1.05 / (lum(hex) + 0.05);
function colorsView(d, inputs, errs) {
  const preview = h('div', { class: 'brand-preview', style: { display: 'grid', gap: '8px', padding: '12px', 'border-radius': '14px', background: '#f7f5fc' } });
  const paint = () => {
    const [p, g] = [inputs.colorPrimary.value, inputs.colorSecondary.value];
    preview.replaceChildren(
      h('div', { style: { background: p, color: '#fff', padding: '10px 14px', 'border-radius': '10px', 'font-weight': '700' } }, 'แถบเมนูและหัวข้อ'),
      h('div', { style: { display: 'flex', gap: '8px', 'flex-wrap': 'wrap' } }, h('span', { class: 'btn btn-sm', style: { background: g, color: '#fff', 'box-shadow': 'none' } }, 'ปุ่มหลัก'), h('span', { class: 'btn btn-sm', style: { color: p } }, 'ปุ่มรอง')),
      h('a', { href: '#', onclick: (e) => e.preventDefault(), style: { color: g } }, 'ตัวอย่างลิงก์'));
    for (const [k, v] of [['colorPrimary', p], ['colorSecondary', g]]) errs[k].textContent = ratio(v) < 4.5 ? `สีนี้อ่อนเกินไป ตัวอักษรสีขาวอ่านยาก (${ratio(v).toFixed(1)}:1 ต้องได้ 4.5:1) เลือกสีที่เข้มกว่านี้` : '';
  };
  const row = (k, label) => {
    inputs[k] = h('input', { type: 'color', name: k, value: d.values[k], oninput: paint, style: { width: '64px', height: '44px', padding: '2px', border: '0', background: 'none' } });
    errs[k] = h('span', { class: 'e', role: 'alert' });
    const reset = h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { inputs[k].value = d.defaults[k]; paint(); } }, icon('arrow-counterclockwise'), 'คืนค่าเดิม');
    return h('label', { class: 'fld' }, h('span', {}, label), h('div', { class: 'bar-actions' }, inputs[k], reset), errs[k]);
  };
  const rows = [row('colorPrimary', 'สีหลัก (เมนู หัวข้อ)'), row('colorSecondary', 'สีรอง (ปุ่มหลัก ลิงก์)')];
  paint();
  return [h('h2', { style: { 'margin-top': '20px' } }, 'สี'), h('p', { class: 'muted', style: { 'margin-bottom': '12px' } }, 'ระบบคำนวณสีอ่อนและสีเข้มให้เอง สีแจ้งสถานะ (ผ่าน เตือน ผิดพลาด) ไม่เปลี่ยน'), h('div', { class: 'fgrid two' }, rows), preview];
}

function view(d) {
  const inputs = {}; const errs = {};
  const field = ([k, label, max, hint, opt = {}]) => {
    inputs[k] = h(opt.area ? 'textarea' : 'input', { class: 'input', name: k, maxlength: max, autocomplete: 'off', ...(opt.area ? { rows: 3 } : {}) });
    inputs[k].value = d.values[k] ?? '';
    const count = opt.count && h('span', {});
    const recount = () => { if (count) count.textContent = ` · ${inputs[k].value.length}/${max} ตัว`; };
    inputs[k].addEventListener('input', recount); recount();
    errs[k] = h('span', { class: 'e', role: 'alert' });
    // คืนค่าเดิมแค่ใส่ค่าตั้งต้นลงช่อง ให้ผู้ดูแลเห็นก่อนกดบันทึก
    const reset = h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { inputs[k].value = d.defaults[k]; recount(); inputs[k].focus(); } }, icon('arrow-counterclockwise'), 'คืนค่าเดิม');
    return h('label', { class: 'fld wide' }, h('span', {}, label), inputs[k], h('small', { class: 'muted' }, hint, count, d.defaults[k] ? ` · ค่าเดิม: ${d.defaults[k]}` : ''), errs[k], h('div', {}, reset));
  };
  const rows = FIELDS.map(field);
  const homeRows = HOME.map(field);
  const faq = faqView(d, errs);
  const leaf = h('input', { type: 'checkbox', checked: d.values.logoBuiltin === 'leaf' });
  rows.push(h('label', { class: 'chk wide' }, leaf, 'แสดงใบไม้ต่อท้ายชื่อเว็บเมื่อยังไม่มีโลโก้'));
  // แยกจากใบไม้ของโลโก้ ลูกค้าที่อบรมเรื่องอื่นปิดภาพทุ่งนาและคำว่าเมล็ด/ต้นกล้าได้โดยไม่กระทบโลโก้
  const agriArt = h('input', { type: 'checkbox', checked: d.values.agriArt === '1' });
  rows.push(h('label', { class: 'chk wide' }, agriArt, h('span', {}, 'ใช้ภาพประกอบธีมเกษตร', h('small', { class: 'muted', style: { display: 'block' } }, 'ภาพทุ่งนา ต้นกล้า ใบไม้ปลิว และข้อความอย่าง "ต้นกล้าโตขึ้นอีกขั้น" ปิดแล้วหน้าเว็บใช้พื้นหลังเรียบตามสีธีม'))));
  const colorInputs = {};
  const colors = colorsView(d, colorInputs, errs);
  const save = h('button', { class: 'btn btn-green', type: 'submit' }, icon('check2'), 'บันทึก');
  const form = h('form', { class: 'box', novalidate: true, onsubmit: (e) => { e.preventDefault(); busy(save, async () => {
    for (const x of Object.values(errs)) x.textContent = '';
    try {
      const next = await send('PUT', '/admin/brand', { ...Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value])), logoBuiltin: leaf.checked ? 'leaf' : '', agriArt: agriArt.checked ? '1' : '', faq: faq.value(), colorPrimary: colorInputs.colorPrimary.value, colorSecondary: colorInputs.colorSecondary.value });
      // สีมาจากไฟล์ theme.css และ class no-agri มาจากเซิร์ฟเวอร์ โหลดหน้าใหม่เพื่อให้หน้า Admin ใช้ค่าใหม่ด้วย
      if (next.values.colorPrimary !== d.values.colorPrimary || next.values.colorSecondary !== d.values.colorSecondary || next.values.agriArt !== d.values.agriArt) { location.reload(); return; }
      toast('บันทึกแล้ว หน้าเว็บใช้ชื่อใหม่ทันที');
      render(next);
    } catch (err) {
      for (const x of err.errors ?? []) (errs[x.field] ?? errs[x.field.split('.')[0]])?.replaceChildren(x.message);
      toast(err.errors?.length ? 'แก้ช่องที่มีข้อความสีแดง แล้วกดบันทึกอีกครั้ง' : err.message, 'error');
    }
  }); } },
  h('h2', {}, 'ชื่อที่แสดง'), h('p', { class: 'muted', style: { 'margin-bottom': '12px' } }, 'ใช้ทุกหน้าของเว็บ หน้า Admin อีเมล ข้อความ LINE ใบประกาศ และผู้ช่วย AI บันทึกแล้วเห็นผลทันที'),
  h('p', { class: 'legal-warn', style: { 'margin-bottom': '12px' } }, icon('info-circle-fill'), h('span', {}, 'เปลี่ยนชื่อเว็บแล้ว ให้ไปที่ LINE OA แล้วกดเผยแพร่ Rich Menu ใหม่ เพื่อให้ชื่อเมนูใน LINE ตรงกัน')),
  h('div', { class: 'fgrid' }, rows), ...colors,
  h('h2', { style: { 'margin-top': '20px' } }, 'หน้าแรก'), h('div', { class: 'fgrid' }, homeRows), ...faq.el, h('div', { class: 'bar-actions', style: { margin: '16px 0 0' } }, save));
  return form;
}
// ---------- ภาพ ----------
// ย่อในเบราว์เซอร์ก่อนส่ง เซิร์ฟเวอร์ไม่ต้องมีไลบรารีย่อภาพ และ from-image หมุนภาพจากมือถือให้ถูกด้าน
async function bitmap(file) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('รับเฉพาะภาพ PNG, JPG หรือ WebP');
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('เปิดภาพนี้ไม่ได้ ลองบันทึกเป็น PNG หรือ JPG ใหม่'); }
}
const toBlob = (c, type, q) => new Promise((ok) => { c.toBlob(ok, type, q); });
function draw(img, w, h, mode) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  // cover: ตัดขอบให้เต็มกรอบ (ไอคอน ภาพแชร์), อื่น ๆ วาดเต็มขนาดที่คำนวณไว้แล้ว
  if (mode === 'cover') { const s = Math.max(w / img.width, h / img.height); g.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s); } else g.drawImage(img, 0, 0, w, h);
  return c;
}
async function prepare(kind, file) {
  const img = await bitmap(file);
  if (kind === 'logo') {
    const s = Math.min(1, 800 / img.width, 400 / img.height);
    return [['logo', await toBlob(draw(img, Math.round(img.width * s), Math.round(img.height * s)), 'image/png')]];
  }
  if (kind === 'share') return [['share', await toBlob(draw(img, 1200, 630, 'cover'), 'image/jpeg', 0.86)]];
  return Promise.all([32, 180, 192, 512].map(async (n) => [`icon-${n}`, await toBlob(draw(img, n, n, 'cover'), 'image/png')]));
}
const IMAGES = [
  ['logo', 'โลโก้', 'แสดงที่หัวเว็บ หัว Admin อีเมล และข้อความต้อนรับใน LINE ถ้าไม่มี ระบบแสดงชื่อเว็บเป็นตัวอักษร (ภาพจะถูกย่อไม่เกิน 800×400)'],
  ['icon', 'ไอคอน', 'ภาพสี่เหลี่ยมจัตุรัส ใช้เป็นไอคอนแท็บเบราว์เซอร์และไอคอนบนหน้าจอมือถือ ระบบย่อเป็น 32, 180, 192 และ 512 px ให้'],
  ['share', 'ภาพแชร์ลิงก์', 'แสดงเมื่อแชร์ลิงก์ใน LINE หรือ Facebook ระบบตัดเป็น 1200×630'],
];
function imagesView(d) {
  const has = (k) => d.assets.some((a) => a.kind === k || a.kind.startsWith(`${k}-`));
  const src = { logo: d.images.logoUrl, icon: d.images.icon192, share: d.images.shareUrl };
  return h('section', { class: 'box', style: { 'margin-top': '16px' } }, h('h2', {}, 'ภาพ'),
    h('div', { class: 'fgrid' }, IMAGES.map(([k, label, hint]) => {
      const input = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', class: 'sr', id: `f-${k}` });
      const pick = h('label', { class: 'btn btn-sm btn-green', for: `f-${k}` }, icon('upload'), has(k) ? 'เปลี่ยนภาพ' : 'อัปโหลด');
      input.onchange = () => { const file = input.files[0]; input.value = ''; if (file) busy(pick, async () => {
        try {
          let next;
          for (const [kind, blob] of await prepare(k, file)) { const fd = new FormData(); fd.append('file', blob, `${kind}.${blob.type.split('/')[1]}`); next = await upload(`/admin/brand/assets/${kind}`, fd); }
          toast('บันทึกภาพแล้ว'); render(next);
        } catch (err) { toast(err.message, 'error'); }
      }); };
      const del = has(k) && h('button', { class: 'btn btn-sm', type: 'button', onclick: async (e) => {
        if (!(await confirmDialog({ title: `ลบ${label}?`, text: 'ระบบจะกลับไปใช้ค่าตั้งต้น', confirm: 'ลบ', danger: true }))) return;
        busy(e.currentTarget, async () => { try { render(await send('DELETE', `/admin/brand/assets/${k}`)); toast('ลบภาพแล้ว'); } catch (err) { toast(err.message, 'error'); } });
      } }, icon('trash3'), 'ลบ');
      const preview = src[k] ? h('img', { src: src[k], alt: label, style: { 'max-height': '72px', 'max-width': '100%', 'object-fit': 'contain', background: '#f4f0fc', 'border-radius': '8px', padding: '6px' } }) : h('p', { class: 'muted' }, 'ยังไม่มี ใช้ชื่อเว็บเป็นตัวอักษร');
      return h('div', { class: 'fld wide' }, h('span', {}, label, has(k) ? '' : ' (ค่าตั้งต้น)'), preview, h('small', { class: 'muted' }, hint), h('div', { class: 'bar-actions' }, input, pick, del));
    })));
}
function render(d) { main.replaceChildren(view(d), imagesView(d)); }
async function load() {
  main.replaceChildren(...skeleton(3));
  try { render(await get('/admin/brand')); } catch (err) { main.replaceChildren(failed(err, load)); }
}
load();
