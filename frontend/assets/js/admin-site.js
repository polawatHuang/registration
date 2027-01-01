import { get, send, upload } from './api.js';
import { resizeImage } from './image-resize.js';
import { busy, confirmDialog, h, icon, num, toast } from './ui.js';
import { failed, initAdmin, skeleton } from './admin.js';

const main = await initAdmin('site');
// ช่อง: [key, ชื่อ, ความยาวสูงสุด, คำอธิบาย, { area }] ความยาวตรงกับ utils/siteSchemas.js (เซิร์ฟเวอร์ตรวจซ้ำ)
const TITLE = ['title', 'หัวข้อ', 120, ''];
const TEXT = ['text', 'ข้อความ', 2000, 'ขึ้นบรรทัดใหม่ได้', { area: true }];
const PAGES = {
  home: { label: 'หน้าแรก', view: '/', seo: true, sections: [
    { key: 'hero', label: 'แบนเนอร์', fields: [['title', 'หัวข้อ', 120, 'ว่าง = ใช้หัวข้อจากหน้าแบรนด์ และแสดงชื่อเว็บแบบเดิม'], ['text', 'ข้อความรอง', 300, 'ขึ้นบรรทัดใหม่ได้', { area: true }], ['button', 'ข้อความปุ่มสมัคร', 40, 'ว่าง = "สมัครเข้ารับการอบรม" ปุ่มพาไปหน้าฟอร์มสมัครเสมอ']],
      list: { key: 'images', label: 'ภาพแบนเนอร์', max: 6, image: 'banner', mobile: true, hint: 'สลับภาพทุก 6 วินาที ภาพถูกย่อกว้างไม่เกิน 1600px ให้อัตโนมัติ หัวข้อและปุ่มแสดงใต้ภาพ' } },
    { key: 'path', label: 'การ์ดแนะนำ', fields: [['title', 'หัวข้อ', 120, 'ไม่มีหัวข้อและไม่มีการ์ด หมวดนี้จะไม่แสดง'], ['intro', 'คำนำ', 2000, 'ขึ้นบรรทัดใหม่ได้', { area: true }], ['subtitle', 'หัวข้อย่อยเหนือการ์ด', 120, ''], ['partnersTitle', 'หัวข้อหน่วยงานและมหาวิทยาลัยเครือข่าย', 120, 'แสดงต่อท้ายการ์ดก่อนโลโก้'], ['foundationText', 'ข้อความความร่วมมือ', 2000, 'ขึ้นบรรทัดใหม่ได้ แสดงใต้หัวข้อหน่วยงานและมหาวิทยาลัย', { area: true }]],
      list: { key: 'logos', label: 'โลโก้หน่วยงานเครือข่าย', max: 11, image: 'logo', hint: 'แสดงเรียงตามลำดับใต้ข้อความความร่วมมือ' },
      lists: [{ key: 'cards', label: 'การ์ด', max: 6, fields: [['image', 'ภาพการ์ด', 0, 'ไม่บังคับ ย่อกว้างไม่เกิน 800px ให้อัตโนมัติ', { image: 'card' }], ['title', 'หัวข้อการ์ด', 120, ''], ['text', 'ข้อความ', 600, '', { area: true }]] }] },
    { key: 'schedule', label: 'กำหนดการอบรม', fields: [['title', 'หัวข้อ', 120, 'ว่าง = "กำหนดการอบรม" ไม่มีภาพโปสเตอร์ หมวดนี้จะไม่แสดง'], ['text', 'ข้อความใต้หัวข้อ', 2000, 'แสดงกึ่งกลางใต้หัวข้อ', { area: true }]],
      list: { key: 'images', label: 'โปสเตอร์กำหนดการ', max: 2, image: 'figure', hint: 'แสดงตามลำดับรายการ กดภาพเพื่อเปิดดูขนาดเต็ม โปสเตอร์ไม่สร้างรุ่น รุ่นต้องสร้างที่หน้ารุ่น' } },
  ] },
  about: { label: 'รู้จักมูลนิธิ', view: '/about.html', seo: true, sections: [
    { key: 'cover', label: 'ภาพปก', fields: [['image', 'ภาพปกเต็มความกว้าง', 0, 'ไม่บังคับ แสดงบนสุดของหน้า หัวข้อ "รู้จักมูลนิธิ" วางทางซ้ายของภาพ ใช้ภาพแนวนอนที่ด้านซ้ายโล่ง ย่อกว้างไม่เกิน 1600px ให้อัตโนมัติ', { image: 'banner' }]] },
    { key: 'intro', label: 'แนะนำ', fields: [['name', 'ชื่อ (หัวข้อหมวด)', 120, ''], ['nameEn', 'ชื่อภาษาอังกฤษ', 120, ''], ['motto', 'คำขวัญ', 200, ''], ['image', 'ภาพ/โลโก้', 0, 'ไม่บังคับ', { image: 'figure' }], ['text', 'ข้อความ', 2000, '', { area: true }]] },
    { key: 'vision', label: 'วิสัยทัศน์', fields: [TITLE, TEXT] },
    { key: 'mission', label: 'พันธกิจ', fields: [TITLE], list: { key: 'items', label: 'พันธกิจ', max: 10, fields: [['title', 'หัวข้อ', 120, ''], ['text', 'ข้อความ', 600, '', { area: true }]] } },
    { key: 'goal', label: 'เป้าหมาย', fields: [TITLE, TEXT] },
  ] },
  course: { label: 'หลักสูตรอบรม', view: '/course.html', seo: true, sections: [
    { key: 'cover', label: 'ภาพปก', fields: [['image', 'ภาพปกเต็มความกว้าง', 0, 'ไม่บังคับ แสดงใต้เมนูและวางหัวข้อหน้าไว้บนภาพ ใช้ภาพแนวนอน', { image: 'banner' }]] },
    { key: 'intro', label: 'แนะนำหลักสูตร', fields: [TITLE, ['tagline', 'คำโปรย', 300, '', { area: true }], ['org', 'จัดโดย', 200, 'เช่น "จัดโดย …" แสดงใต้คำโปรย'], TEXT] },
    { key: 'why', label: 'ทำไมต้องอบรม', fields: [TITLE, ['subtitle', 'หัวรอง', 200, '']], list: { key: 'items', label: 'เหตุผล', max: 6, fields: [['title', 'หัวข้อ', 120, 'แสดงตัวหนา'], ['text', 'คำอธิบาย', 600, 'ขึ้นบรรทัดใหม่ได้', { area: true }]] } },
    { key: 'highlights', label: 'จุดเด่น', fields: [TITLE], list: { key: 'items', label: 'จุดเด่น', max: 10, fields: [['title', 'หัวข้อ', 120, 'ไม่บังคับ แสดงตัวหนานำหน้าข้อความ'], ['text', 'ข้อความ', 600, '', { area: true }]] } },
    { key: 'goal', label: 'เป้าหมาย', fields: [TITLE, TEXT, ['motto', 'คำขวัญ', 200, '']] },
    { key: 'format', label: 'รูปแบบการอบรม', fields: [TITLE, ['image', 'ภาพประกอบรวม', 0, 'ไม่บังคับ แสดงเหนือการ์ด', { image: 'figure' }], TEXT],
      list: { key: 'cards', label: 'การ์ดรูปแบบ', max: 4, hint: 'จอกว้างเรียงคู่ จอแคบเรียงลง', fields: [['image', 'ภาพ', 0, 'ไม่บังคับ', { image: 'figure' }], ['title', 'หัวข้อ', 120, ''], ['text', 'คำอธิบาย', 600, '', { area: true }]] } },
    { key: 'structure', label: 'โครงสร้างเนื้อหา', fields: [TITLE], list: { key: 'items', label: 'รายการ', max: 6, fields: [['title', 'หัวข้อ', 120, 'แสดงตัวหนา'], ['text', 'คำอธิบาย', 600, 'ขึ้นบรรทัดใหม่ได้', { area: true }]] } },
    { key: 'topics', label: 'เนื้อหาหลักสูตร', fields: [['title', 'หัวข้อ (ใช้เป็นชื่อตารางด้วย)', 120, ''], ['image', 'ภาพประกอบ', 0, 'ไม่บังคับ ตารางด้านล่างเป็นข้อมูลหลักที่ Google และโปรแกรมอ่านหน้าจออ่านได้', { image: 'figure' }]],
      list: { key: 'rows', label: 'แถว', max: 30, hint: 'แถวรวมจำนวนบทคำนวณให้อัตโนมัติ', fields: [['topic', 'หัวข้ออบรม', 200, ''], ['speaker', 'วิทยากร', 200, 'ชื่อและตำแหน่ง'], ['hours', 'จำนวนบท', 99, '0–99 ทศนิยม 1 ตำแหน่ง', { number: true }]] } },
    { key: 'access', label: 'การเข้าถึงหลักสูตร', fields: [TITLE, TEXT, ['stepsTitle', 'หัวข้อขั้นตอน', 120, 'แสดงเหนือรายการขั้นตอนเข้าเรียน']],
      list: { key: 'steps', label: 'ขั้นตอนเข้าเรียน', max: 10, fields: [['title', 'หัวข้อ', 120, 'แสดงตัวหนา'], ['text', 'คำอธิบาย', 600, 'ขึ้นบรรทัดใหม่ได้', { area: true }]] }, lists: [{ key: 'images', label: 'ภาพ', max: 4, image: 'figure' }] },
  ] },
  steps: { label: 'ขั้นตอนการอบรม', view: '/steps.html', seo: true, sections: [
    { key: 'cover', label: 'ภาพปก', fields: [['image', 'ภาพปกเต็มความกว้าง', 0, 'ไม่บังคับ แสดงใต้เมนูและวางหัวข้อหน้าไว้บนภาพ ใช้ภาพแนวนอน', { image: 'banner' }]] },
    { key: 'steps', label: 'ขั้นตอน', fields: [TITLE, ['image', 'ภาพรวม (อินโฟกราฟิก)', 0, 'ไม่บังคับ', { image: 'figure' }]], list: { key: 'items', label: 'ขั้นตอน', max: 15, fields: [['title', 'หัวข้อ', 120, ''], ['text', 'คำอธิบาย', 600, 'ขึ้นบรรทัดใหม่ได้', { area: true }], ['note', 'หมายเหตุ', 300, 'ไม่บังคับ แสดงเป็นแถบเหลืองใต้คำอธิบาย', { area: true }]] } },
    { key: 'faq', label: 'คำถามที่พบบ่อย', fields: [['title', 'หัวข้อ', 120, 'ว่าง = "คำถามที่พบบ่อย" แสดงท้ายหน้านี้และส่งให้ Google (ถ้าหน้านี้ไม่แสดง คำถามจะอยู่ในหน้าแรก)']],
      list: { key: 'items', label: 'คำถาม', max: 20, fields: [['q', 'คำถาม', 200, ''], ['a', 'คำตอบ', 1000, '', { area: true }]] } },
  ] },
  network: { label: 'เครือข่ายการจัดอบรม', view: '/network.html', seo: true, sections: [
    { key: 'intro', label: 'แนะนำ', fields: [TITLE, TEXT, ['image', 'ภาพปกเต็มความกว้าง', 0, 'ไม่บังคับ แสดงใต้เมนูและวางหัวข้อไว้บนภาพ', { image: 'banner' }]] },
    { key: 'expertise', label: 'ความร่วมมือทางวิชาการ', fields: [TITLE, ['tagline', 'คำโปรย', 300, '', { area: true }], TEXT, ['partnersTitle', 'หัวข้อบทบาทพันธมิตร', 120, 'แสดงเหนือการ์ดบทบาท'], ['image', 'ภาพประกอบ', 0, 'ไม่บังคับ', { image: 'figure' }]],
      list: { key: 'logos', label: 'โลโก้เครือข่าย', max: 10, fields: [['logo', 'โลโก้', 0, 'ต้องมีคำอธิบายภาพ', { image: 'logo' }], ['name', 'ชื่อหน่วยงาน', 200, '']] },
      lists: [{ key: 'partners', label: 'หน่วยงาน', max: 10, fields: [['logo', 'โลโก้', 0, 'ไม่บังคับ', { image: 'logo' }], ['name', 'ชื่อหน่วยงาน', 200, ''], ['role', 'บทบาท', 120, ''], ['text', 'ข้อความ', 600, '', { area: true }]] }] },
    { key: 'together', label: 'ร่วมคิด ร่วมพัฒนา', fields: [TITLE, TEXT] },
    { key: 'posters', label: 'โปสเตอร์ตารางรุ่น', fields: [TITLE], list: { key: 'images', label: 'โปสเตอร์', max: 4, image: 'figure' } },
  ] },
  footer: { label: 'ท้ายเว็บ', view: '/', sections: [
    { key: 'footer', label: 'หน่วยงานและข้อมูลเดิม', fields: [['org', 'ชื่อหน่วยงาน', 200, 'แสดงท้ายทุกหน้าของผู้สมัคร'], ['address', 'ที่อยู่', 600, 'ขึ้นบรรทัดใหม่ได้ (LINE และอีเมลใช้ช่องทางติดต่อในหน้าตั้งค่าระบบ)', { area: true }], ['coordinator', 'ผู้ประสานงาน (ข้อมูลเดิม)', 120, 'เก็บค่าเดิมไว้ แต่ไม่แสดงบนหน้าเว็บ']] },
  ] },
};
// แท็บเอกสารดาวน์โหลดไม่ใช่หน้าเนื้อหา (ไฟล์แยกตาราง มี API ของตัวเอง) แต่อยู่ในหน้าเดียวกันให้หาเจอง่าย
const TABS = { ...Object.fromEntries(Object.entries(PAGES).map(([k, p]) => [k, p.label])), docs: 'เอกสารดาวน์โหลด' };
let current = TABS[location.hash.slice(1)] ? location.hash.slice(1) : 'home';
const tabBar = () => h('div', { class: 'tabs', role: 'tablist' }, Object.entries(TABS).map(([k, label]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(k === current), onclick: () => { if (k !== current) { current = k; history.replaceState(null, '', `#${k}`); load(); } } }, label)));

// ---------- เอกสารดาวน์โหลด ----------
const MAX_DOCS = 10;
const kb = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${num(Math.max(1, Math.round(n / 1024)))} KB`);
function docsView(list) {
  const done = (msg) => (next) => { toast(msg); renderDocs(next); };
  const fail = (err) => toast(err.message, 'error');
  const title = h('input', { class: 'input', maxlength: 120, placeholder: 'ว่าง = ใช้ชื่อไฟล์', autocomplete: 'off' });
  const pick = h('label', { class: 'btn btn-green' }, icon('upload'), 'เลือกไฟล์ PDF และอัปโหลด');
  const file = h('input', { type: 'file', accept: 'application/pdf,.pdf', class: 'sr', disabled: list.length >= MAX_DOCS });
  pick.prepend(file);
  pick.classList.toggle('is-disabled', list.length >= MAX_DOCS);
  file.onchange = () => { const f = file.files[0]; file.value = ''; if (!f) return; busy(pick, async () => {
    if (f.size > 10 * 1048576) { toast('ไฟล์ใหญ่เกิน 10 MB กรุณาลดขนาดไฟล์แล้วลองใหม่', 'error'); return; }
    const fd = new FormData(); fd.append('title', title.value.trim()); fd.append('file', f, f.name);
    try { await upload('/admin/site/documents', fd); toast('อัปโหลดเอกสารแล้ว'); renderDocs(await get('/admin/site/documents')); } catch (err) { fail(err); }
  }); };
  const order = (ids, btn) => busy(btn, () => send('PUT', '/admin/site/documents/order', { ids }).then(done('บันทึกลำดับแล้ว'), fail));
  const rows = list.map((d, i) => {
    const name = h('input', { class: 'input', maxlength: 120, value: d.title, 'aria-label': `ชื่อที่แสดงของไฟล์ที่ ${i + 1}` });
    const btn = (ic, label, fn, off) => h('button', { class: 'btn btn-sm', type: 'button', title: label, 'aria-label': `${label} ${d.title}`, disabled: off, onclick: fn }, icon(ic));
    const swap = (to) => (e) => { const ids = list.map((x) => x.id); [ids[i], ids[to]] = [ids[to], ids[i]]; order(ids, e.currentTarget); };
    return h('div', { class: 'fld wide', style: { padding: '12px', border: '1px solid var(--lilac-4)', 'border-radius': '14px' } },
      h('span', {}, `ไฟล์ที่ ${i + 1} · ${kb(d.sizeBytes)} · `, h('a', { href: `/site/docs/${d.id}` }, 'ดาวน์โหลด')), name,
      h('div', { class: 'bar-actions' },
        h('button', { class: 'btn btn-sm btn-green', type: 'button', onclick: (e) => busy(e.currentTarget, () => send('PATCH', `/admin/site/documents/${d.id}`, { title: name.value.trim() }).then(done('บันทึกชื่อแล้ว'), fail)) }, icon('check2'), 'บันทึกชื่อ'),
        btn('arrow-up', 'เลื่อนขึ้น', swap(i - 1), i === 0), btn('arrow-down', 'เลื่อนลง', swap(i + 1), i === list.length - 1),
        btn('trash3', 'ลบ', async (e) => {
          const b = e.currentTarget;
          if (await confirmDialog({ title: `ลบ "${d.title}"?`, text: 'ลิงก์ดาวน์โหลดเดิมจะใช้ไม่ได้', confirm: 'ลบ', danger: true })) busy(b, () => send('DELETE', `/admin/site/documents/${d.id}`).then(done('ลบเอกสารแล้ว'), fail));
        })));
  });
  return h('div', {}, tabBar(),
    h('section', { class: 'box' },
      h('p', { class: 'legal-warn', role: 'note' }, icon('exclamation-triangle-fill'), h('span', {}, 'ไฟล์นี้ทุกคนโหลดได้ ห้ามใส่ข้อมูลส่วนบุคคลของผู้สมัคร')),
      h('p', { class: 'muted', style: { margin: '10px 0' } }, `รับเฉพาะ PDF ไฟล์ละไม่เกิน 10 MB ได้สูงสุด ${MAX_DOCS} ไฟล์ (ตอนนี้ ${list.length}) เมื่อมีไฟล์ ทุกหน้ามีแถบ "ดาวน์โหลดเอกสารการอบรม" ด้านบน`),
      h('div', { class: 'fgrid' }, h('label', { class: 'fld wide' }, h('span', {}, 'ชื่อที่แสดง'), title, h('small', { class: 'muted' }, 'ไม่เกิน 120 ตัวอักษร ผู้ใช้ได้ไฟล์ชื่อนี้'))),
      h('div', { class: 'bar-actions', style: { 'margin-top': '10px' } }, pick, list.length ? h('a', { class: 'btn btn-sm', href: '/downloads.html', target: '_blank', rel: 'noopener' }, icon('box-arrow-up-right'), 'ดูหน้านี้') : '')),
    h('section', { class: 'box', style: { 'margin-top': '16px' } }, h('h2', {}, 'ไฟล์ตามลำดับที่แสดง'), list.length ? h('div', { style: { display: 'grid', gap: '12px' } }, rows) : h('p', { class: 'muted' }, 'ยังไม่มีเอกสาร')));
}
function renderDocs(list) { main.replaceChildren(docsView(list)); }

/** ย่อภาพในเบราว์เซอร์แล้วอัปโหลด คืน { file } ที่ใช้ใส่ในเนื้อหา */
async function sendImage(f, kind) {
  const blob = await resizeImage(f, kind);
  const fd = new FormData();
  fd.append('file', blob, `image.${blob.type.split('/')[1]}`);
  return upload('/admin/site/assets', fd);
}
const filePicker = (onFile) => {
  const el = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', class: 'sr' });
  el.onchange = () => { const f = el.files[0]; el.value = ''; if (f) onFile(f); };
  return el;
};

/** ช่องภาพ: ตัวอย่างภาพ ปุ่มอัปโหลด/เปลี่ยน และคำอธิบายภาพ (บังคับ) ภาพในรายการแบนเนอร์ลบด้วยปุ่มของรายการ */
function imageField(obj, [key, label, , hint, opt], path, errs) {
  const box = h('div', { class: 'fld wide' });
  function paint() {
    const im = obj[key];
    const pick = h('label', { class: 'btn btn-sm btn-green' }, icon('upload'), im ? 'เปลี่ยนภาพ' : 'อัปโหลดภาพ');
    pick.prepend(filePicker((f) => busy(pick, async () => {
      try { const r = await sendImage(f, opt.image); obj[key] = { file: r.file, alt: obj[key]?.alt ?? '' }; paint(); } catch (err) { toast(err.message, 'error'); }
    })));
    errs[`${path}.file`] = h('span', { class: 'e', role: 'alert' });
    const del = im && !opt.required && h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { obj[key] = null; paint(); } }, icon('trash3'), 'เอาภาพออก');
    box.replaceChildren(h('span', {}, label),
      im ? h('img', { src: `/site/${im.file}`, alt: '', style: { 'max-height': '120px', 'max-width': '100%', 'object-fit': 'contain', 'border-radius': '10px', background: 'var(--lilac)' } }) : h('p', { class: 'muted' }, 'ยังไม่มีภาพ'),
      hint ? h('small', { class: 'muted' }, hint) : '', errs[`${path}.file`],
      h('div', { class: 'bar-actions' }, pick, del || ''),
      im ? input(im, ['alt', 'คำอธิบายภาพ', 200, 'บอกว่าภาพแสดงอะไร สำหรับผู้ใช้โปรแกรมอ่านหน้าจอและ Google (ต้องกรอก)'], `${path}.alt`, errs) : '');
  }
  paint();
  return box;
}

/** ภาพแนวตั้งของสไลด์สำหรับจอไม่เกิน 600px ไม่บังคับ ใช้คำอธิบายภาพเดียวกับภาพหลัก */
function mobileField(item) {
  const box = h('div', { class: 'fld wide' });
  function paint() {
    const m = item.mobile;
    const pick = h('label', { class: 'btn btn-sm btn-green' }, icon('phone'), m ? 'เปลี่ยนภาพมือถือ' : 'อัปโหลดภาพมือถือ');
    pick.prepend(filePicker((f) => busy(pick, async () => {
      try { item.mobile = { file: (await sendImage(f, 'mobile')).file }; paint(); } catch (err) { toast(err.message, 'error'); }
    })));
    const del = m && h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { item.mobile = null; paint(); } }, icon('trash3'), 'เอาภาพมือถือออก');
    box.replaceChildren(h('span', {}, 'ภาพสำหรับมือถือ'),
      m ? h('img', { src: `/site/${m.file}`, alt: '', style: { 'max-height': '160px', 'max-width': '100%', 'object-fit': 'contain', 'border-radius': '10px', background: 'var(--lilac)' } }) : h('p', { class: 'muted' }, 'ยังไม่มีภาพมือถือ'),
      h('small', { class: 'muted' }, 'ไม่บังคับ ภาพแนวตั้ง เช่น 1080×1920 แสดงแทนภาพหลักบนจอกว้างไม่เกิน 600px ไม่มีภาพนี้ มือถือแสดงภาพหลักเต็มใบ'),
      h('div', { class: 'bar-actions' }, pick, del || ''));
  }
  paint();
  return box;
}

/** ช่องกรอก 1 ช่อง ผูกค่ากับ obj[key] ตรง ๆ และลงทะเบียนที่แสดงข้อผิดพลาดตาม path ของเซิร์ฟเวอร์ */
function input(obj, [key, label, max, hint, opt = {}], path, errs) {
  if (opt.image) return imageField(obj, [key, label, max, hint, opt], path, errs);
  if (opt.number) {
    const el = h('input', { class: 'input', type: 'number', min: 0, max, step: 0.1, inputmode: 'decimal', oninput: (e) => { obj[key] = e.target.value === '' ? 0 : Number(e.target.value); } });
    el.value = obj[key] ?? 0;
    errs[path] = h('span', { class: 'e', role: 'alert' });
    return h('label', { class: 'fld' }, h('span', {}, label), el, h('small', { class: 'muted' }, hint), errs[path]);
  }
  const el = h(opt.area ? 'textarea' : 'input', { class: 'input', maxlength: max, autocomplete: 'off', ...(opt.area ? { rows: 3 } : {}), oninput: (e) => { obj[key] = e.target.value; recount(); } });
  el.value = obj[key] ?? '';
  const count = h('span', {});
  const recount = () => { count.textContent = ` · ${el.value.length}/${max}`; };
  recount();
  errs[path] = h('span', { class: 'e', role: 'alert' });
  return h('label', { class: 'fld wide' }, h('span', {}, label), el, h('small', { class: 'muted' }, hint, count), errs[path]);
}

/** รายการย่อย: เพิ่ม ลบ เลื่อนขึ้น/ลงด้วยปุ่ม (ไม่ใช้ลากวาง ใช้ได้กับคีย์บอร์ดและมือถือ) */
function listView(items, spec, base, errs) {
  const wrap = h('div', { style: { display: 'grid', gap: '12px' } });
  // รายการภาพ (แบนเนอร์): กดเพิ่มแล้วเลือกไฟล์ทันที รายการอื่นเพิ่มแถวว่าง
  const add = spec.image
    ? h('label', { class: 'btn btn-sm' }, icon('plus-lg'), `เพิ่ม${spec.label}`)
    : h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { items.push(Object.fromEntries(spec.fields.map(([k, , , , o]) => [k, o?.image ? null : o?.number ? 0 : '']))); paint(); wrap.lastElementChild?.querySelector('input,textarea')?.focus(); } }, icon('plus-lg'), `เพิ่ม${spec.label}`);
  const picker = spec.image && filePicker((f) => busy(add, async () => {
    try { const r = await sendImage(f, spec.image); items.push({ file: r.file, alt: '' }); paint(); wrap.lastElementChild?.querySelector('input.input')?.focus(); } catch (err) { toast(err.message, 'error'); }
  }));
  if (picker) add.prepend(picker);
  const move = (i, to) => { [items[i], items[to]] = [items[to], items[i]]; paint(); };
  function paint() {
    for (const k of Object.keys(errs)) if (k.startsWith(`${base}.`)) delete errs[k];
    wrap.replaceChildren(...items.map((it, i) => {
      const btn = (ic, label, fn, off) => h('button', { class: 'btn btn-sm', type: 'button', title: label, 'aria-label': `${label} ${spec.label}ที่ ${i + 1}`, disabled: off, onclick: fn }, icon(ic));
      return h('div', { class: 'fld wide', style: { padding: '12px', border: '1px solid var(--lilac-4)', 'border-radius': '14px' } },
        h('span', {}, `${spec.label}ที่ ${i + 1}`), h('div', { class: 'fgrid' }, spec.image ? [imageField(items, [i, 'ภาพ', 0, '', { image: spec.image, required: true }], `${base}.${i}`, errs), spec.mobile && items[i] ? mobileField(items[i]) : ''] : spec.fields.map((f) => input(it, f, `${base}.${i}.${f[0]}`, errs))),
        h('div', { class: 'bar-actions' }, btn('arrow-up', 'เลื่อนขึ้น', () => move(i, i - 1), i === 0), btn('arrow-down', 'เลื่อนลง', () => move(i, i + 1), i === items.length - 1), btn('trash3', 'ลบ', () => { items.splice(i, 1); paint(); })));
    }));
    if (!items.length) wrap.append(h('p', { class: 'muted' }, `ยังไม่มี${spec.label}`));
    const full = items.length >= spec.max;
    // label ปิดด้วย disabled ไม่ได้ จึงปิดที่ช่องเลือกไฟล์และทำให้ดูเป็นปุ่มที่กดไม่ได้
    if (picker) { picker.disabled = full; add.classList.toggle('is-disabled', full); add.setAttribute('aria-disabled', String(full)); } else add.disabled = full;
    add.title = full ? `ได้ไม่เกิน ${spec.max} รายการ` : '';
  }
  paint();
  errs[base] = h('span', { class: 'e', role: 'alert' });
  return [h('h3', { style: { margin: '14px 0 8px' } }, `${spec.label} (ไม่เกิน ${spec.max})`), spec.hint ? h('p', { class: 'muted' }, spec.hint) : '', wrap, errs[base], h('div', { class: 'bar-actions', style: { 'margin-top': '10px' } }, add)];
}

function sectionView(sec, data, errs) {
  const s = data.sections[sec.key];
  const show = h('input', { type: 'checkbox', checked: s.visible, onchange: (e) => { s.visible = e.target.checked; } });
  return h('section', { class: 'box', style: { 'margin-top': '16px' } },
    h('div', { class: 'bar-actions', style: { 'justify-content': 'space-between', 'margin-bottom': '10px' } }, h('h2', {}, sec.label), h('label', { class: 'chk' }, show, 'แสดงหมวดนี้')),
    h('div', { class: 'fgrid' }, sec.fields.map((f) => input(s, f, `sections.${sec.key}.${f[0]}`, errs))),
    // หมวดหนึ่งมีได้หลายรายการ (เช่น การเข้าถึงหลักสูตร: ขั้นตอน + ภาพ) list คือรายการแรก lists คือรายการเพิ่ม
    ...[sec.list, ...(sec.lists ?? [])].filter(Boolean).flatMap((l) => listView(s[l.key], l, `sections.${sec.key}.${l.key}`, errs)));
}

function view(d) {
  const page = PAGES[current];
  const data = structuredClone(d.content);
  const errs = {};
  const save = h('button', { class: 'btn btn-green', type: 'submit' }, icon('check2'), 'บันทึก');
  const tabs = tabBar();
  const seo = page.seo && h('section', { class: 'box', style: { 'margin-top': '16px' } }, h('h2', {}, 'คำอธิบายสำหรับ Google'), h('div', { class: 'fgrid' }, input(data, ['seo', 'คำอธิบาย', 160, 'แสดงใต้ชื่อเว็บในผลค้นหาและตอนแชร์ลิงก์ ว่าง = ใช้คำอธิบายจากหน้าแบรนด์'], 'seo', errs)));
  return h('form', { novalidate: true, onsubmit: (e) => { e.preventDefault(); busy(save, async () => {
    for (const x of Object.values(errs)) x.textContent = '';
    try {
      const next = await send('PUT', `/admin/site/pages/${current}`, { revision: d.revision, content: data });
      toast('บันทึกแล้ว หน้าเว็บเปลี่ยนภายใน 10 วินาที');
      render(next);
    } catch (err) {
      // path จากเซิร์ฟเวอร์ขึ้นต้นด้วย content. ตัดออกให้ตรงกับที่ลงทะเบียนไว้
      for (const x of err.errors ?? []) { const p = x.field.replace(/^content\./, ''); (errs[p] ?? errs[p.split('.').slice(0, 3).join('.')])?.replaceChildren(x.message); }
      toast(err.errors?.length ? 'แก้ช่องที่มีข้อความสีแดง แล้วกดบันทึกอีกครั้ง' : err.message, 'error');
    }
  }); } },
  tabs,
  h('section', { class: 'box' }, h('p', { class: 'muted' }, 'หมวดและลำดับในหน้าเป็นแบบตายตัว แก้ข้อความ ซ่อน/แสดงหมวด และจัดรายการย่อยได้ ข้อความทุกช่องแสดงเป็นตัวอักษรธรรมดา'),
    h('div', { class: 'bar-actions', style: { 'margin-top': '10px' } }, h('a', { class: 'btn btn-sm', href: page.view, target: '_blank', rel: 'noopener' }, icon('box-arrow-up-right'), 'ดูหน้านี้'))),
  ...page.sections.map((sec) => sectionView(sec, data, errs)), seo,
  h('div', { class: 'bar-actions', style: { margin: '16px 0 0', position: 'sticky', bottom: '12px' } }, save));
}
function render(d) { main.replaceChildren(view(d)); }
async function load() {
  main.replaceChildren(...skeleton(3));
  try {
    if (current === 'docs') renderDocs(await get('/admin/site/documents'));
    else render(await get(`/admin/site/pages/${current}`));
  } catch (err) { main.replaceChildren(failed(err, load)); }
}
load();
