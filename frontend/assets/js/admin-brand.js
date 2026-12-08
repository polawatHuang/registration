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

function view(d) {
  const inputs = {}; const errs = {};
  const rows = FIELDS.map(([k, label, max, hint]) => {
    inputs[k] = h('input', { class: 'input', name: k, value: d.values[k] ?? '', maxlength: max, autocomplete: 'off' });
    errs[k] = h('span', { class: 'e', role: 'alert' });
    // คืนค่าเดิมแค่ใส่ค่าตั้งต้นลงช่อง ให้ผู้ดูแลเห็นก่อนกดบันทึก
    const reset = h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { inputs[k].value = d.defaults[k]; inputs[k].focus(); } }, icon('arrow-counterclockwise'), 'คืนค่าเดิม');
    return h('label', { class: 'fld wide' }, h('span', {}, label), inputs[k], h('small', { class: 'muted' }, hint, d.defaults[k] ? ` · ค่าเดิม: ${d.defaults[k]}` : ''), errs[k], h('div', {}, reset));
  });
  const leaf = h('input', { type: 'checkbox', checked: d.values.logoBuiltin === 'leaf' });
  rows.push(h('label', { class: 'chk wide' }, leaf, 'แสดงใบไม้ต่อท้ายชื่อเว็บเมื่อยังไม่มีโลโก้'));
  const save = h('button', { class: 'btn btn-green', type: 'submit' }, icon('check2'), 'บันทึก');
  const form = h('form', { class: 'box', novalidate: true, onsubmit: (e) => { e.preventDefault(); busy(save, async () => {
    for (const x of Object.values(errs)) x.textContent = '';
    try {
      const next = await send('PUT', '/admin/brand', { ...Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value])), logoBuiltin: leaf.checked ? 'leaf' : '' });
      toast('บันทึกแล้ว หน้าเว็บใช้ชื่อใหม่ทันที');
      render(next);
    } catch (err) {
      for (const x of err.errors ?? []) errs[x.field]?.replaceChildren(x.message);
      toast(err.errors?.length ? 'แก้ช่องที่มีข้อความสีแดง แล้วกดบันทึกอีกครั้ง' : err.message, 'error');
    }
  }); } },
  h('h2', {}, 'ชื่อที่แสดง'), h('p', { class: 'muted', style: { 'margin-bottom': '12px' } }, 'ใช้ทุกหน้าของเว็บ หน้า Admin อีเมล ข้อความ LINE ใบประกาศ และผู้ช่วย AI บันทึกแล้วเห็นผลทันที'),
  h('p', { class: 'legal-warn', style: { 'margin-bottom': '12px' } }, icon('info-circle-fill'), h('span', {}, 'เปลี่ยนชื่อเว็บแล้ว ให้ไปที่ LINE OA แล้วกดเผยแพร่ Rich Menu ใหม่ เพื่อให้ชื่อเมนูใน LINE ตรงกัน')),
  h('div', { class: 'fgrid' }, rows), h('div', { class: 'bar-actions', style: { margin: '16px 0 0' } }, save));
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
