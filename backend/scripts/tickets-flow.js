/**
 * อ่าน ticket ทุกใบใน docs/changes/<เรื่อง>/issues/*.md แล้วเขียน docs/changes/FLOW.md
 * บอกสถานะ ลำดับก่อนหลัง และใบที่เริ่มได้ทันที เพื่อไม่ต้องจำสถานะงานเอง
 * ใช้: npm run tickets:flow
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const STATUSES = ['todo', 'doing', 'done'];
const MARK = { todo: '○', doing: '◐', done: '✓' };

/** frontmatter แบบง่ายที่ /to-tickets เขียน: title, status, depends: [01, 02] */
export function parseTicket(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const meta = {};
  for (const line of (m?.[1] ?? '').split(/\r?\n/)) {
    const kv = line.match(/^(\w+):\s*(.*?)\s*(#.*)?$/);
    if (kv) meta[kv[1]] = kv[2].replace(/^["']|["']$/g, '');
  }
  const depends = (meta.depends ?? '').replace(/[[\]]/g, '').split(',').map((d) => d.trim()).filter(Boolean).map((d) => d.padStart(2, '0'));
  return { title: meta.title ?? '', status: meta.status ?? 'todo', depends };
}

export async function collect(changesDir) {
  const changes = [];
  const dirs = await fs.readdir(changesDir, { withFileTypes: true }).catch(() => []);
  for (const d of dirs.filter((x) => x.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
    const issuesDir = path.join(changesDir, d.name, 'issues');
    const files = (await fs.readdir(issuesDir).catch(() => [])).filter((f) => /^\d+-.*\.md$/.test(f)).sort();
    if (!files.length) continue;
    const tickets = await Promise.all(files.map(async (f) => ({ id: f.match(/^(\d+)/)[1].padStart(2, '0'), file: `${d.name}/issues/${f}`, ...parseTicket(await fs.readFile(path.join(issuesDir, f), 'utf8')) })));
    changes.push({ name: d.name, tickets });
  }
  return changes;
}

/** ใบที่ยังไม่เสร็จ และทุกใบที่ต้องทำก่อนเสร็จแล้ว */
export function canStart(tickets) {
  const done = new Set(tickets.filter((t) => t.status === 'done').map((t) => t.id));
  return tickets.filter((t) => t.status !== 'done' && t.depends.every((d) => done.has(d)));
}

export function problems(tickets) {
  const ids = new Set(tickets.map((t) => t.id));
  const out = [];
  for (const t of tickets) {
    if (!STATUSES.includes(t.status)) out.push(`${t.id}: status "${t.status}" ต้องเป็น ${STATUSES.join(' | ')}`);
    for (const d of t.depends) if (!ids.has(d)) out.push(`${t.id}: depends ใบ ${d} ที่ไม่มีอยู่`);
  }
  return out;
}

export function render(changes) {
  const lines = ['# FLOW — สถานะงาน', '', '> สร้างอัตโนมัติด้วย `npm run tickets:flow` อย่าแก้ไฟล์นี้เอง', ''];
  if (!changes.length) lines.push('ยังไม่มี ticket เริ่มด้วย `/grilling` → `/to-spec` → `/to-tickets`', '');
  for (const c of changes) {
    const done = c.tickets.filter((t) => t.status === 'done').length;
    const ready = canStart(c.tickets);
    lines.push(`## ${c.name} · เสร็จ ${done}/${c.tickets.length}`, '');
    lines.push(`**Can start now:** ${ready.length ? ready.map((t) => `${t.id} ${t.title}`).join(' · ') : done === c.tickets.length ? 'เสร็จครบแล้ว' : '— (รอใบที่กำลังทำ)'}`, '');
    lines.push('| # | งาน | สถานะ | ต้องเสร็จก่อน | ไฟล์ |', '|---|---|---|---|---|');
    for (const t of c.tickets) lines.push(`| ${t.id} | ${t.title} | ${MARK[t.status] ?? '?'} ${t.status} | ${t.depends.join(', ') || '—'} | [${path.basename(t.file)}](${t.file}) |`);
    lines.push('', '```mermaid', 'flowchart LR');
    for (const t of c.tickets) lines.push(`  t${t.id}["${t.id} ${t.title.replace(/"/g, "'")}"]:::${t.status}`);
    for (const t of c.tickets) for (const d of t.depends) lines.push(`  t${d} --> t${t.id}`);
    lines.push('  classDef done fill:#d3f0dd,stroke:#168447', '  classDef doing fill:#fff1d6,stroke:#f5821f', '  classDef todo fill:#fff,stroke:#49378a', '```', '');
    const p = problems(c.tickets);
    if (p.length) lines.push('**ต้องแก้ ticket:**', ...p.map((x) => `- ${x}`), '');
  }
  return lines.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const changesDir = path.resolve(process.argv[2] ?? 'docs/changes');
  const changes = await collect(changesDir);
  await fs.mkdir(changesDir, { recursive: true });
  await fs.writeFile(path.join(changesDir, 'FLOW.md'), render(changes));
  for (const c of changes) {
    const ready = canStart(c.tickets);
    console.log(`${c.name}: เสร็จ ${c.tickets.filter((t) => t.status === 'done').length}/${c.tickets.length} · เริ่มได้: ${ready.map((t) => t.id).join(', ') || '—'}`);
    for (const x of problems(c.tickets)) console.warn(`  ⚠ ${x}`);
  }
  if (!changes.length) console.log('ยังไม่มี ticket');
  console.log(`เขียน ${path.relative(process.cwd(), path.join(changesDir, 'FLOW.md'))}`);
}
