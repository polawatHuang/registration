import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { startStack } from './helpers.js';

const A = '/api/v1/admin';
let s;
before(async () => { s = await startStack(); });
after(() => s?.stop());

let n = 0;
const pdf = (size = 200) => { const b = Buffer.alloc(size, 0x20); b.write('%PDF-1.7\n', 0, 'latin1'); b.write(`%${++n}`, 12, 'latin1'); return b; };
const send = (c, buf, title, name = 'file.pdf') => { const fd = new FormData(); fd.append('file', new Blob([buf]), name); if (title !== undefined) fd.append('title', title); return c.request('POST', `${A}/site/documents`, { form: fd }); };
const get = async (p) => { const r = await fetch(s.base + p); return { status: r.status, headers: r.headers, text: await r.text() }; };
const audits = async (action) => (await s.query('SELECT entity_id FROM admin_audit_logs WHERE action = :action', { action })).length;

describe('เอกสารดาวน์โหลด', () => {
  test('ยังไม่มีไฟล์: ไม่มีแถบดาวน์โหลด และหน้าเอกสารได้ 404', async () => {
    assert.doesNotMatch((await get('/')).text, /downloads\.html/);
    assert.equal((await get('/downloads.html')).status, 404);
  });

  test('สิทธิ์และการตรวจไฟล์: PDF เท่านั้น ไม่เกิน 10 MB ชื่อไม่เกิน 120 ตัว', async () => {
    assert.equal((await send(await s.adminClient('training_staff'), pdf(), 'คู่มือ')).status, 403);
    const admin = await s.adminClient('admin');
    const bad = await send(admin, Buffer.from('<html>not a pdf</html>'), 'ปลอม', 'x.pdf');
    assert.equal(bad.status, 400);
    assert.match(bad.body.message, /PDF/);
    const big = await send(admin, Buffer.concat([pdf(), Buffer.alloc(10 * 1024 * 1024)]), 'ใหญ่');
    assert.equal(big.status, 413);
    assert.match(big.body.message, /10 MB/);
    const long = await send(admin, pdf(), 'ก'.repeat(121));
    assert.equal(long.status, 400);
    assert.equal(long.body.meta.errors[0].field, 'title');
    assert.equal((await admin.get(`${A}/site/documents`)).body.data.length, 0);
  });

  test('อัปโหลด แสดงในหน้าเอกสารตามลำดับ ดาวน์โหลดได้ชื่อภาษาไทย แก้ชื่อ เลื่อนลำดับ ลบ และเขียน Audit', async () => {
    const admin = await s.adminClient('admin');
    const first = pdf(1500);
    const a = await send(admin, first, 'คู่มือผู้เข้าอบรม "รุ่น 1" <b>');
    assert.equal(a.status, 201, JSON.stringify(a.body));
    const b = await send(admin, pdf(), '', 'ตารางอบรม.pdf');
    assert.equal(b.body.data.title, 'ตารางอบรม', 'ไม่กรอกชื่อ ใช้ชื่อไฟล์');
    let list = (await admin.get(`${A}/site/documents`)).body.data;
    assert.deepEqual(list.map((d) => d.title), ['คู่มือผู้เข้าอบรม "รุ่น 1" <b>', 'ตารางอบรม']);
    assert.equal(list[0].sizeBytes, 1500);

    const home = (await get('/')).text;
    const bar = home.match(/<div class="dl-bar">[\s\S]*?<\/div>/)[0];
    assert.match(bar, /<a class="dl-btn" href="\/downloads\.html" aria-label="ดาวน์โหลดเอกสารการอบรม">/);
    // ข้อความในแถบไม่ซ้ำกัน: จอกว้างแสดงคำอธิบาย + ปุ่ม "ดาวน์โหลด" จอแคบซ่อนคำอธิบายแล้วปุ่มเป็นข้อความเต็ม
    assert.equal((bar.match(/ดาวน์โหลดเอกสารการอบรม/g) ?? []).length, 1, 'ข้อความเต็มอยู่ที่ aria-label ที่เดียว');
    assert.match(bar, /<span class="dl-label" aria-hidden="true">เอกสารประกอบการอบรมพร้อมให้ดาวน์โหลดแล้ว<\/span>/);
    assert.match(bar, /<\/i> ดาวน์โหลด<span class="dl-more"> เอกสารการอบรม<\/span><\/a>/);
    const page = await get('/downloads.html');
    assert.equal(page.status, 200);
    assert.ok(page.text.indexOf('คู่มือผู้เข้าอบรม &#34;รุ่น 1&#34; &#60;b&#62;') < page.text.indexOf('ตารางอบรม'));
    assert.match(page.text, new RegExp(`<a href="/site/docs/${list[0].id}" download>`));
    assert.match(page.text, /1\.5 KB/);
    assert.match(page.text, /ห้ามใส่|PDF/);

    const r = await fetch(`${s.base}/site/docs/${list[0].id}`);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type'), 'application/pdf');
    const cd = r.headers.get('content-disposition');
    assert.match(cd, /^attachment; filename="[\x20-\x7e]+\.pdf"; filename\*=UTF-8''/);
    assert.equal(decodeURIComponent(cd.split("UTF-8''")[1]), 'คู่มือผู้เข้าอบรม _รุ่น 1_ _b_.pdf');
    assert.ok(Buffer.from(await r.arrayBuffer()).equals(first));

    assert.equal((await admin.request('PATCH', `${A}/site/documents/${list[1].id}`, { json: { title: 'ตารางอบรม 2570' } })).status, 200);
    assert.equal((await admin.put(`${A}/site/documents/order`, { ids: [list[1].id, list[0].id] })).status, 200);
    list = (await admin.get(`${A}/site/documents`)).body.data;
    assert.deepEqual(list.map((d) => d.title), ['ตารางอบรม 2570', 'คู่มือผู้เข้าอบรม "รุ่น 1" <b>']);
    // ลำดับต้องมีครบทุกไฟล์ ไม่ซ้ำ
    assert.equal((await admin.put(`${A}/site/documents/order`, { ids: [list[0].id] })).status, 400);

    const gone = list[1].id;
    assert.equal((await admin.request('DELETE', `${A}/site/documents/${gone}`)).status, 200);
    assert.equal((await fetch(`${s.base}/site/docs/${gone}`)).status, 404);
    assert.equal((await fetch(`${s.base}/site/docs/abc`)).status, 404);
    assert.equal((await admin.request('DELETE', `${A}/site/documents/${gone}`)).status, 404);
    assert.deepEqual([await audits('site.document.create'), await audits('site.document.update'), await audits('site.document.delete')], [2, 2, 1]);
  });

  test('ได้สูงสุด 10 ไฟล์ ลบหมดแล้วแถบหายและหน้าเอกสารได้ 404', async () => {
    const admin = await s.adminClient('admin');
    let list = (await admin.get(`${A}/site/documents`)).body.data;
    for (let i = list.length; i < 10; i += 1) assert.equal((await send(admin, pdf(), `ไฟล์ ${i}`)).status, 201);
    const over = await send(admin, pdf(), 'ไฟล์ที่ 11');
    assert.equal(over.status, 400);
    assert.match(over.body.message, /10 ไฟล์/);
    list = (await admin.get(`${A}/site/documents`)).body.data;
    for (const d of list) await admin.request('DELETE', `${A}/site/documents/${d.id}`);
    assert.doesNotMatch((await get('/')).text, /dl-bar/);
    assert.equal((await get('/downloads.html')).status, 404);
  });
});
