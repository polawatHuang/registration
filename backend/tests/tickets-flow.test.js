import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { canStart, collect, parseTicket, problems, render } from '../scripts/tickets-flow.js';

const ticket = (title, status, depends) => `---\ntitle: ${title}\nstatus: ${status}   # todo | doing | done\ndepends: [${depends}]\n---\n\n## เป้าหมาย\n`;

test('อ่าน frontmatter ของ ticket และเติม 0 หน้าเลข depends', () => {
  assert.deepEqual(parseTicket(ticket('ห้ามจองซ้อน', 'doing', '1, 02')), { title: 'ห้ามจองซ้อน', status: 'doing', depends: ['01', '02'] });
  assert.deepEqual(parseTicket('ไม่มี frontmatter'), { title: '', status: 'todo', depends: [] });
});

test('ใบที่เริ่มได้ คือใบที่ยังไม่เสร็จและใบก่อนหน้าเสร็จครบ', () => {
  const t = [
    { id: '01', status: 'done', depends: [] }, { id: '02', status: 'todo', depends: ['01'] },
    { id: '03', status: 'todo', depends: ['01', '02'] }, { id: '04', status: 'doing', depends: [] },
  ];
  assert.deepEqual(canStart(t).map((x) => x.id), ['02', '04']);
});

test('ฟ้องสถานะผิดและ depends ที่ไม่มีอยู่', () => {
  assert.deepEqual(problems([{ id: '01', status: 'wip', depends: ['09'] }]), ['01: status "wip" ต้องเป็น todo | doing | done', '01: depends ใบ 09 ที่ไม่มีอยู่']);
});

test('รวบรวมจากโฟลเดอร์และเขียน FLOW พร้อม Can start now', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'flow-'));
  try {
    const issues = path.join(dir, 'room-booking', 'issues');
    await fs.mkdir(issues, { recursive: true });
    await fs.writeFile(path.join(issues, '01-add-rooms.md'), ticket('admin เพิ่มห้อง', 'done', ''));
    await fs.writeFile(path.join(issues, '02-book.md'), ticket('จองห้อง', 'todo', '01'));
    await fs.writeFile(path.join(issues, 'notes.txt'), 'ไม่ใช่ ticket');
    const changes = await collect(dir);
    assert.equal(changes[0].tickets.length, 2);
    const md = render(changes);
    assert.match(md, /## room-booking · เสร็จ 1\/2/);
    assert.match(md, /\*\*Can start now:\*\* 02 จองห้อง/);
    assert.match(md, /t01 --> t02/);
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});

test('ไม่มี ticket ก็ไม่ล้ม', async () => {
  assert.deepEqual(await collect(path.join(os.tmpdir(), 'ไม่มีโฟลเดอร์นี้')), []);
  assert.match(render([]), /ยังไม่มี ticket/);
});
