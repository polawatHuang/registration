import { get, send } from './api.js';
import { busy, h, icon, toast } from './ui.js';
import { failed, initAdmin, skeleton } from './admin.js';

const main = await initAdmin('site');
// ช่อง: [key, ชื่อ, ความยาวสูงสุด, คำอธิบาย, { area }] ความยาวตรงกับ utils/siteSchemas.js (เซิร์ฟเวอร์ตรวจซ้ำ)
const PAGES = {
  home: { label: 'หน้าแรก', view: '/', seo: true, sections: [
    { key: 'hero', label: 'แบนเนอร์', fields: [['title', 'หัวข้อ', 120, 'ว่าง = ใช้หัวข้อจากหน้าแบรนด์ และแสดงชื่อเว็บแบบเดิม'], ['text', 'ข้อความรอง', 300, 'ขึ้นบรรทัดใหม่ได้', { area: true }], ['button', 'ข้อความปุ่มสมัคร', 40, 'ว่าง = "สมัครเข้ารับการอบรม" ปุ่มพาไปหน้าฟอร์มสมัครเสมอ']] },
    { key: 'path', label: 'การ์ดแนะนำ', fields: [['title', 'หัวข้อ', 120, 'ไม่มีหัวข้อและไม่มีการ์ด หมวดนี้จะไม่แสดง'], ['intro', 'คำนำ', 2000, 'ขึ้นบรรทัดใหม่ได้', { area: true }], ['subtitle', 'หัวข้อย่อยเหนือการ์ด', 120, '']],
      list: { key: 'cards', label: 'การ์ด', max: 6, fields: [['title', 'หัวข้อการ์ด', 120, ''], ['text', 'ข้อความ', 600, '', { area: true }]] } },
    { key: 'sessions', label: 'รุ่นที่เปิดรับสมัคร', fields: [['title', 'หัวข้อ', 120, 'ว่าง = "รุ่นที่เปิดรับสมัคร" รายชื่อรุ่นดึงจากรุ่นที่เปิดรับในระบบ'], ['fee', 'ข้อความค่าอบรม', 200, 'เช่น อัตราค่าอบรมและวิธีชำระ', { area: true }]] },
  ] },
  footer: { label: 'ท้ายเว็บ', view: '/', sections: [
    { key: 'footer', label: 'ชื่อและที่อยู่หน่วยงาน', fields: [['org', 'ชื่อหน่วยงาน', 200, 'แสดงท้ายทุกหน้าของผู้สมัคร'], ['address', 'ที่อยู่', 600, 'ขึ้นบรรทัดใหม่ได้ (LINE และอีเมลใช้ช่องทางติดต่อในหน้าตั้งค่าระบบ)', { area: true }]] },
  ] },
};
let current = PAGES[location.hash.slice(1)] ? location.hash.slice(1) : 'home';

/** ช่องกรอก 1 ช่อง ผูกค่ากับ obj[key] ตรง ๆ และลงทะเบียนที่แสดงข้อผิดพลาดตาม path ของเซิร์ฟเวอร์ */
function input(obj, [key, label, max, hint, opt = {}], path, errs) {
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
  const add = h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { items.push(Object.fromEntries(spec.fields.map(([k]) => [k, '']))); paint(); wrap.lastElementChild?.querySelector('input,textarea')?.focus(); } }, icon('plus-lg'), `เพิ่ม${spec.label}`);
  const move = (i, to) => { [items[i], items[to]] = [items[to], items[i]]; paint(); };
  function paint() {
    for (const k of Object.keys(errs)) if (k.startsWith(`${base}.`)) delete errs[k];
    wrap.replaceChildren(...items.map((it, i) => {
      const btn = (ic, label, fn, off) => h('button', { class: 'btn btn-sm', type: 'button', title: label, 'aria-label': `${label} ${spec.label}ที่ ${i + 1}`, disabled: off, onclick: fn }, icon(ic));
      return h('div', { class: 'fld wide', style: { padding: '12px', border: '1px solid var(--lilac-4)', 'border-radius': '14px' } },
        h('span', {}, `${spec.label}ที่ ${i + 1}`), h('div', { class: 'fgrid' }, spec.fields.map((f) => input(it, f, `${base}.${i}.${f[0]}`, errs))),
        h('div', { class: 'bar-actions' }, btn('arrow-up', 'เลื่อนขึ้น', () => move(i, i - 1), i === 0), btn('arrow-down', 'เลื่อนลง', () => move(i, i + 1), i === items.length - 1), btn('trash3', 'ลบ', () => { items.splice(i, 1); paint(); })));
    }));
    if (!items.length) wrap.append(h('p', { class: 'muted' }, `ยังไม่มี${spec.label}`));
    add.disabled = items.length >= spec.max;
    add.title = add.disabled ? `ได้ไม่เกิน ${spec.max} รายการ` : '';
  }
  paint();
  errs[base] = h('span', { class: 'e', role: 'alert' });
  return [h('h3', { style: { margin: '14px 0 8px' } }, `${spec.label} (ไม่เกิน ${spec.max})`), wrap, errs[base], h('div', { class: 'bar-actions', style: { 'margin-top': '10px' } }, add)];
}

function sectionView(sec, data, errs) {
  const s = data.sections[sec.key];
  const show = h('input', { type: 'checkbox', checked: s.visible, onchange: (e) => { s.visible = e.target.checked; } });
  return h('section', { class: 'box', style: { 'margin-top': '16px' } },
    h('div', { class: 'bar-actions', style: { 'justify-content': 'space-between', 'margin-bottom': '10px' } }, h('h2', {}, sec.label), h('label', { class: 'chk' }, show, 'แสดงหมวดนี้')),
    h('div', { class: 'fgrid' }, sec.fields.map((f) => input(s, f, `sections.${sec.key}.${f[0]}`, errs))),
    ...(sec.list ? listView(s[sec.list.key], sec.list, `sections.${sec.key}.${sec.list.key}`, errs) : []));
}

function view(d) {
  const page = PAGES[current];
  const data = structuredClone(d.content);
  const errs = {};
  const save = h('button', { class: 'btn btn-green', type: 'submit' }, icon('check2'), 'บันทึก');
  const tabs = h('div', { class: 'tabs', role: 'tablist' }, Object.entries(PAGES).map(([k, p]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(k === current), onclick: () => { if (k !== current) { current = k; history.replaceState(null, '', `#${k}`); load(); } } }, p.label)));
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
  try { render(await get(`/admin/site/pages/${current}`)); } catch (err) { main.replaceChildren(failed(err, load)); }
}
load();
