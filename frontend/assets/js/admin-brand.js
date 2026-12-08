import { get, send } from './api.js';
import { busy, h, icon, toast } from './ui.js';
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
  const save = h('button', { class: 'btn btn-green', type: 'submit' }, icon('check2'), 'บันทึก');
  const form = h('form', { class: 'box', novalidate: true, onsubmit: (e) => { e.preventDefault(); busy(save, async () => {
    for (const x of Object.values(errs)) x.textContent = '';
    try {
      const next = await send('PUT', '/admin/brand', Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value])));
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
function render(d) { main.replaceChildren(view(d)); }
async function load() {
  main.replaceChildren(...skeleton(3));
  try { render(await get('/admin/brand')); } catch (err) { main.replaceChildren(failed(err, load)); }
}
load();
