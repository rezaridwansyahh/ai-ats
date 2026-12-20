import Model from './attendance-import.model.js';
import { parseSheet } from '../employee-import/employee-import.service.js';
import { isRealDate } from '../../shared/utils/date.util.js';
import ExcelJS from 'exceljs';

const MAX_ROWS = 20000;
const DOUBLE_SCAN_SECONDS = 120; // scans closer than this are the same finger press
const NOON = 12 * 3600;          // a lone scan before noon counts as "masuk", after as "pulang"

const bad = (message) => ({ status: 400, message });

const MESIN_FIELDS = [
  { key: 'pin', label: 'PIN mesin' },
  { key: 'nama', label: 'Nama (hanya untuk cek)' },
  { key: 'waktu', label: 'Tanggal & jam scan' },
  { key: 'mesin', label: 'Lokasi mesin' },
];
const MESIN_ALIASES = {
  pin: ['acno', 'pin', 'id', 'userid', 'empid', 'idmesin', 'badge'],
  nama: ['nama', 'name', 'employeename', 'namakaryawan'],
  waktu: ['waktu', 'time', 'datetime', 'tanggaljam', 'scantime', 'checktime', 'tanggal', 'date'],
  mesin: ['mesin', 'machine', 'device', 'terminal', 'lokasi'],
};
const REKAP_FIELDS = [
  { key: 'nik', label: 'NIK Internal' },
  { key: 'nama', label: 'Nama (hanya untuk cek)' },
  { key: 'tgl', label: 'Tanggal' },
  { key: 'status', label: 'Status kehadiran' },
  { key: 'jam_masuk', label: 'Jam masuk' },
  { key: 'jam_pulang', label: 'Jam pulang' },
  { key: 'ket', label: 'Keterangan' },
];
const REKAP_ALIASES = {
  nik: ['nikinternal', 'nik', 'nip'],
  nama: ['nama', 'namalengkap', 'namakaryawan'],
  tgl: ['tanggal', 'tgl', 'date'],
  status: ['status', 'statuskehadiran', 'kehadiran'],
  jam_masuk: ['jammasuk', 'masuk', 'checkin', 'clockin'],
  jam_pulang: ['jampulang', 'pulang', 'checkout', 'clockout'],
  ket: ['keterangan', 'catatan', 'ket', 'note'],
};

const TEMPLATE_STATUS = ['Hadir', 'Dinas Luar', 'WFH', 'Cuti', 'Sakit', 'Izin', 'Alpa'];
const TEMPLATE_COLUMNS = [
  { header: 'Tanggal', key: 'tgl', width: 14, wajib: 'Ya', isi: 'Format YYYY-MM-DD, mis. 2026-11-01. Untuk shift malam, isi tanggal shift dimulai.' },
  { header: 'NIK Internal', key: 'nik', width: 14, wajib: 'Ya', isi: 'Harus sama dengan NIK di data karyawan.' },
  { header: 'Nama', key: 'nama', width: 26, wajib: 'Tidak', isi: 'Hanya untuk memudahkan membaca. Tidak dipakai saat impor.' },
  { header: 'Status', key: 'status', width: 14, wajib: 'Ya', isi: 'Hadir, Dinas Luar, WFH, Cuti, Sakit, Izin, atau Alpa.' },
  { header: 'Jam Masuk', key: 'jam_masuk', width: 12, wajib: 'Tidak', isi: 'Format JJ:MM, mis. 08:05. Kosongkan bila tidak ada.' },
  { header: 'Jam Pulang', key: 'jam_pulang', width: 12, wajib: 'Tidak', isi: 'Format JJ:MM, mis. 17:10. Shift malam: isi jam pulang esok hari (mis. 06:00).' },
  { header: 'Keterangan', key: 'ket', width: 36, wajib: 'Tidak', isi: 'Catatan singkat. Untuk sakit cukup "Dengan surat dokter", tanpa diagnosis.' },
];

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const lookup = (aliases) => {
  const out = {};
  for (const [field, names] of Object.entries(aliases)) names.forEach((n) => { out[n] = field; });
  return out;
};
const MODES = {
  mesin: { fields: MESIN_FIELDS, aliases: MESIN_ALIASES, lookup: lookup(MESIN_ALIASES), required: ['pin', 'waktu'] },
  rekap: { fields: REKAP_FIELDS, aliases: REKAP_ALIASES, lookup: lookup(REKAP_ALIASES), required: ['nik', 'tgl', 'status'] },
};

function detectMode(headers) {
  const n = headers.map(norm);
  const has = (names) => n.some((h) => names.includes(h));
  return has(REKAP_ALIASES.nik) && has(REKAP_ALIASES.status) && !has(MESIN_ALIASES.pin) ? 'rekap' : 'mesin';
}

const STATUS = { hadir: 'Hadir', dinasluar: 'Dinas Luar', dl: 'Dinas Luar', wfh: 'WFH', cuti: 'Cuti', sakit: 'Sakit', izin: 'Izin', alpa: 'Alpa', alpha: 'Alpa' };

const normPin = (raw) => String(raw).trim().replace(/^0+(?=\d)/, ''); // "01033" and "1033" are the same PIN
const toTime = (sec) => [Math.floor(sec / 3600), Math.floor((sec % 3600) / 60), sec % 60]
  .map((n) => String(n).padStart(2, '0')).join(':');

function parseDateTime(raw) {
  let m, tgl, h, mi, s = 0;
  if ((m = raw.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?/))) {
    tgl = `${m[1]}-${m[2]}-${m[3]}`;
    [h, mi, s] = [+m[4], +m[5], +(m[6] ?? 0)];
  } else if ((m = raw.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i))) {
    tgl = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    [h, mi, s] = [+m[4], +m[5], +(m[6] ?? 0)];
    if (m[7]) h = (h % 12) + (m[7].toUpperCase() === 'PM' ? 12 : 0);
  } else if (/^\d{5}(\.\d+)?$/.test(raw) && +raw > 20000 && +raw < 60000) {
    const iso = new Date(Date.UTC(1899, 11, 30) + Math.round(+raw * 86400000)).toISOString();
    tgl = iso.slice(0, 10);
    [h, mi, s] = [+iso.slice(11, 13), +iso.slice(14, 16), +iso.slice(17, 19)];
  } else return null;
  if (!isRealDate(tgl) || h > 23 || mi > 59 || s > 59) return null;
  return { tgl, sec: h * 3600 + mi * 60 + s };
}

function parseDay(raw) {
  let m, tgl = null;
  if ((m = raw.match(/^(\d{4})-(\d{2})-(\d{2})/))) tgl = `${m[1]}-${m[2]}-${m[3]}`;
  else if ((m = raw.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/))) tgl = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  else if (/^\d{5}(\.\d+)?$/.test(raw) && +raw > 20000 && +raw < 60000) tgl = new Date(Date.UTC(1899, 11, 30) + Math.floor(+raw) * 86400000).toISOString().slice(0, 10);
  return tgl && isRealDate(tgl) ? tgl : null;
}

function parseClock(raw) {
  let m;
  if ((m = raw.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i))) {
    let h = +m[1];
    const mi = +m[2], s = +(m[3] ?? 0);
    if (m[4]) h = (h % 12) + (m[4].toUpperCase() === 'PM' ? 12 : 0);
    return h <= 23 && mi <= 59 && s <= 59 ? h * 3600 + mi * 60 + s : null;
  }
  if (/^0?\.\d+$/.test(raw)) return Math.round(+raw * 86400) % 86400;
  return null;
}

const tokens = (s) => String(s).toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
function candidates(nama, employees) {
  const t = tokens(nama);
  if (!t.length) return [];
  return employees
    .filter((e) => {
      const et = tokens(e.nama);
      let i = 0;
      return t.every((x) => {
        while (i < et.length && !et[i].startsWith(x)) i++;
        return i++ < et.length;
      });
    })
    .slice(0, 5)
    .map((e) => ({ nik: e.nik, nama: e.nama }));
}

const parseJson = (raw, name, fallback) => {
  if (raw == null || raw === '') return fallback;
  try { return JSON.parse(raw); } catch { throw bad(`${name} must be valid JSON`); }
};

function checkMapping(mapping) {
  if (!mapping || typeof mapping !== 'object' || Array.isArray(mapping)) throw bad('mapping is required');
  const values = Object.values(mapping).filter(Boolean);
  const mode = values.includes('pin') ? 'mesin' : values.includes('nik') ? 'rekap' : null;
  if (!mode) throw bad('A column must be mapped to pin (mesin absensi) or nik (rekap harian)');

  const { fields, required } = MODES[mode];
  const keys = fields.map((f) => f.key);
  const used = new Set();
  for (const f of values) {
    if (!keys.includes(f)) throw bad(`Unknown field "${f}" in mapping`);
    if (used.has(f)) throw bad(`Field "${f}" is mapped to more than one column`);
    used.add(f);
  }
  for (const key of required) if (!used.has(key)) throw bad(`A column must be mapped to ${key}`);
  return mode;
}

function parseScans(rows, mapping) {
  const col = {};
  for (const [h, f] of Object.entries(mapping)) if (f) col[f] = h;

  const scans = [], invalid = [];
  for (const row of rows) {
    const pin = normPin(row.cells[col.pin] ?? '');
    const raw = (row.cells[col.waktu] ?? '').trim();
    const when = parseDateTime(raw);
    if (!pin) invalid.push({ row: row.row, message: 'PIN kosong' });
    else if (!when) invalid.push({ row: row.row, message: `Waktu "${raw}" tidak dikenali` });
    else scans.push({ pin, nama: col.nama ? (row.cells[col.nama] ?? '').trim() : '', ...when });
  }
  const dates = scans.map((s) => s.tgl).sort();
  return { scans, invalid, from: dates[0], to: dates[dates.length - 1] };
}

function parseRekap(rows, mapping) {
  const col = {};
  for (const [h, f] of Object.entries(mapping)) if (f) col[f] = h;
  const cell = (row, f) => (col[f] ? (row.cells[col[f]] ?? '').trim() : '');

  const days = [], invalid = [], seen = new Set();
  for (const row of rows) {
    const nik = cell(row, 'nik').replace(/\s+/g, '').toUpperCase();
    const rawTgl = cell(row, 'tgl'), rawStatus = cell(row, 'status');
    const tgl = parseDay(rawTgl);
    const status = STATUS[norm(rawStatus)];
    const rawIn = cell(row, 'jam_masuk'), rawOut = cell(row, 'jam_pulang');
    const secIn = rawIn ? parseClock(rawIn) : null, secOut = rawOut ? parseClock(rawOut) : null;

    if (!nik) invalid.push({ row: row.row, message: 'NIK kosong' });
    else if (!tgl) invalid.push({ row: row.row, message: `Tanggal "${rawTgl}" tidak dikenali` });
    else if (!status) invalid.push({ row: row.row, message: `Status "${rawStatus}" tidak dikenali` });
    else if ((rawIn && secIn == null) || (rawOut && secOut == null)) invalid.push({ row: row.row, message: 'Jam masuk/pulang tidak dikenali' });
    else if (seen.has(`${nik}|${tgl}`)) invalid.push({ row: row.row, message: `Baris ganda untuk ${nik} pada ${tgl}, baris ini dilewati` });
    else {
      seen.add(`${nik}|${tgl}`);
      days.push({
        nik, tgl, status,
        jam_masuk: secIn == null ? null : toTime(secIn),
        jam_pulang: secOut == null ? null : toTime(secOut),
        ket: cell(row, 'ket') || null,
      });
    }
  }
  const dates = days.map((d) => d.tgl).sort();
  return { days, invalid, from: dates[0], to: dates[dates.length - 1] };
}

function buildPlan({ parsed, employees, pinMap, existing, decisions }) {
  const byNik = new Map(employees.map((e) => [e.nik, e]));
  const issues = [];

  const pins = new Map();
  for (const s of parsed.scans) {
    const p = pins.get(s.pin) ?? { pin: s.pin, nama: s.nama, scans: 0 };
    p.scans += 1;
    pins.set(s.pin, p);
  }
  const nikOf = new Map(), newPins = [];
  for (const p of pins.values()) {
    if (pinMap.has(p.pin)) { nikOf.set(p.pin, pinMap.get(p.pin)); continue; }
    const choice = decisions.pins[p.pin] ?? null;
    if (choice && choice !== 'skip') {
      if (!byNik.has(choice)) throw bad(`NIK ${choice} tidak ditemukan`);
      nikOf.set(p.pin, choice);
      newPins.push({ pin: p.pin, nik: choice });
    }
    issues.push({ kind: 'unknown_pin', pin: p.pin, nama: p.nama, scans: p.scans, decision: choice, candidates: candidates(p.nama, employees) });
  }

  const groups = new Map();
  for (const s of parsed.scans) {
    const nik = nikOf.get(s.pin);
    if (!nik) continue; // unknown PIN with no decision: its scans are left out
    const key = `${nik}|${s.tgl}`;
    if (!groups.has(key)) groups.set(key, { nik, tgl: s.tgl, secs: [] });
    groups.get(key).secs.push(s.sec);
  }

  const items = [], flagged = [];
  const counts = { insert: 0, update: 0, unchanged: 0, skip: 0, flagged: 0 };
  let doubles = 0;
  for (const [key, g] of groups) {
    const kept = [];
    for (const sec of g.secs.sort((a, b) => a - b)) {
      if (kept.length && sec - kept[kept.length - 1] < DOUBLE_SCAN_SECONDS) doubles += 1;
      else kept.push(sec);
    }
    const single = kept.length === 1;
    const jam_masuk = single && kept[0] >= NOON ? null : toTime(kept[0]);
    const jam_pulang = single ? (kept[0] >= NOON ? toTime(kept[0]) : null) : toTime(kept[kept.length - 1]);
    const nama = byNik.get(g.nik).nama;

    const item = { nik: g.nik, nama, tgl: g.tgl, jam_masuk, jam_pulang, action: 'insert' };
    const old = existing.get(key);
    if (old) {
      item.old = old;
      if (old.source !== 'mesin') {
        const overwrite = decisions.conflicts[key] === 'overwrite';
        issues.push({ kind: 'conflict', key, nik: g.nik, nama, tgl: g.tgl, existing_status: old.status, existing_source: old.source, decision: overwrite ? 'overwrite' : 'keep' });
        item.action = overwrite ? 'update' : 'skip';
      } else {
        const same = old.status === 'Hadir' && old.jam_masuk === jam_masuk && old.jam_pulang === jam_pulang;
        item.action = same ? 'unchanged' : 'update';
      }
    }
    counts[item.action] += 1;
    if (single && (item.action === 'insert' || item.action === 'update')) {
      counts.flagged += 1;
      flagged.push({ nik: g.nik, nama, tgl: g.tgl });
    }
    items.push(item);
  }

  if (parsed.invalid.length) issues.push({ kind: 'invalid_rows', count: parsed.invalid.length, examples: parsed.invalid.slice(0, 5) });
  if (doubles) issues.push({ kind: 'double_scan', count: doubles });
  if (flagged.length) issues.push({ kind: 'single_scan', count: flagged.length, examples: flagged.slice(0, 5) });

  return { items, issues, counts, newPins, scans: parsed.scans.length, days: counts.insert + counts.update + counts.unchanged };
}

function buildRekapPlan({ parsed, employees, existing, decisions }) {
  const byNik = new Map(employees.map((e) => [e.nik.toUpperCase(), e]));
  const issues = [], items = [], flagged = [];
  const unknown = new Map();
  const counts = { insert: 0, update: 0, unchanged: 0, skip: 0, flagged: 0 };

  for (const d of parsed.days) {
    const emp = byNik.get(d.nik);
    if (!emp) { unknown.set(d.nik, (unknown.get(d.nik) ?? 0) + 1); continue; } // NIK not in the database: row left out

    const key = `${emp.nik}|${d.tgl}`;
    const item = { nik: emp.nik, nama: emp.nama, tgl: d.tgl, status: d.status, jam_masuk: d.jam_masuk, jam_pulang: d.jam_pulang, ket: d.ket, action: 'insert' };
    const old = existing.get(key);
    if (old) {
      item.old = old;
      if (old.source === 'pwa' || old.source === 'pengajuan') {
        const overwrite = decisions.conflicts[key] === 'overwrite';
        issues.push({ kind: 'conflict', key, nik: emp.nik, nama: emp.nama, tgl: d.tgl, existing_status: old.status, existing_source: old.source, decision: overwrite ? 'overwrite' : 'keep' });
        item.action = overwrite ? 'update' : 'skip';
      } else {
        const same = old.status === d.status && old.jam_masuk === d.jam_masuk && old.jam_pulang === d.jam_pulang && (old.ket ?? null) === d.ket;
        item.action = same ? 'unchanged' : 'update';
      }
    }
    counts[item.action] += 1;
    if (d.status === 'Hadir' && (!d.jam_masuk || !d.jam_pulang) && (item.action === 'insert' || item.action === 'update')) {
      counts.flagged += 1;
      flagged.push({ nik: emp.nik, nama: emp.nama, tgl: d.tgl });
    }
    items.push(item);
  }

  if (parsed.invalid.length) issues.push({ kind: 'invalid_rows', count: parsed.invalid.length, examples: parsed.invalid.slice(0, 5) });
  if (unknown.size) issues.push({ kind: 'unknown_nik', count: unknown.size, examples: [...unknown].slice(0, 5).map(([nik, rows]) => ({ nik, rows })) });
  if (flagged.length) issues.push({ kind: 'single_scan', count: flagged.length, examples: flagged.slice(0, 5) });

  return { items, issues, counts, newPins: [], scans: parsed.days.length, days: counts.insert + counts.update + counts.unchanged };
}

async function prepare(file, body) {
  if (!file) throw bad('file is required');
  const mapping = parseJson(body?.mapping, 'mapping', null);
  const mode = checkMapping(mapping);

  const raw = parseJson(body?.decisions, 'decisions', {}) ?? {};
  const decisions = { pins: {}, conflicts: {} };
  for (const [pin, v] of Object.entries(raw.pins ?? {})) {
    if (typeof v === 'string' && v.trim()) decisions.pins[normPin(pin)] = v.trim().toLowerCase() === 'skip' ? 'skip' : v.trim().toUpperCase();
  }
  for (const [key, v] of Object.entries(raw.conflicts ?? {})) {
    if (v === 'overwrite') decisions.conflicts[key] = v;
  }

  const { rows } = await parseSheet(file, MAX_ROWS);
  let parsed;
  if (mode === 'rekap') {
    parsed = parseRekap(rows, mapping);
    if (!parsed.days.length) throw bad('Tidak ada baris yang bisa dibaca. Periksa pemetaan kolom NIK, tanggal, dan status.');
  } else {
    parsed = parseScans(rows, mapping);
    if (!parsed.scans.length) throw bad('Tidak ada scan yang bisa dibaca. Periksa pemetaan kolom PIN dan waktu.');
  }
  return { mode, parsed, mapping, decisions, totalRows: rows.length };
}

async function loadExisting(db, companyId, parsed) {
  const days = await Model.getDays(db, companyId, parsed.from, parsed.to);
  return new Map(days.map((d) => [`${d.nik}|${d.tgl}`, d]));
}

const planFor = (mode, input) => (mode === 'rekap' ? buildRekapPlan(input) : buildPlan(input));

class AttendanceImportService {
  async template() {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Data Absensi', { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = TEMPLATE_COLUMNS.map(({ header, key, width }) => ({ header, key, width }));
    const head = ws.getRow(1);
    head.font = { bold: true };
    head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD8F0E4' } };
    ws.getColumn('tgl').numFmt = 'yyyy-mm-dd';
    ws.getColumn('jam_masuk').numFmt = 'hh:mm';
    ws.getColumn('jam_pulang').numFmt = 'hh:mm';

    const status = ws.getColumn('status').letter;
    ws.dataValidations.add(`${status}2:${status}${MAX_ROWS + 1}`, {
      type: 'list',
      allowBlank: true,
      formulae: [`"${TEMPLATE_STATUS.join(',')}"`],
    });

    const guide = wb.addWorksheet('Panduan');
    guide.columns = [{ width: 18 }, { width: 10 }, { width: 90 }];
    guide.addRow(['Template Impor Rekap Kehadiran People Hub']).font = { bold: true, size: 14 };
    guide.addRow([]);
    [
      '1. Satu baris per karyawan per hari. Isi sheet "Data Absensi" mulai baris 2 dan jangan ubah judul kolom di baris 1.',
      '2. Karyawan harus sudah ada di data karyawan. Baris dengan NIK yang tidak dikenal dilewati dan dilaporkan.',
      '3. Cuti, Sakit, Izin, Alpa, dan Dinas Luar boleh tanpa jam. Untuk Hadir, jam masuk atau jam pulang yang kosong ditandai "lupa absen".',
      '4. Shift malam: Tanggal = tanggal shift dimulai, Jam Pulang = jam keluar esok harinya. Tanggal tidak perlu diubah.',
      '5. Mengimpor ulang file yang sama tidak mengubah data. Baris yang berbeda memperbarui data lama. Data yang diisi karyawan (PWA) atau disetujui atasan tidak ditimpa tanpa persetujuan.',
      '6. Maksimal ' + MAX_ROWS + ' baris per file. Kolom tambahan di luar tabel di bawah diabaikan.',
      '7. File ekspor langsung dari mesin absensi (PIN + waktu scan) tidak memakai template ini. Unggah apa adanya.',
    ].forEach((t) => guide.addRow([t]));
    guide.addRow([]);
    guide.addRow(['Kolom', 'Wajib', 'Isi']).font = { bold: true };
    for (const c of TEMPLATE_COLUMNS) guide.addRow([c.header, c.wajib, c.isi]);

    return {
      buffer: Buffer.from(await wb.xlsx.writeBuffer()),
      filename: 'Template_Rekap_Kehadiran_People_Hub.xlsx',
    };
  }

  async preview(file, companyId) {
    if (!file) throw bad('file is required');
    const { headers, rows } = await parseSheet(file, MAX_ROWS);

    const mode = detectMode(headers);
    const { fields, lookup: template } = MODES[mode];

    const key = [...headers].sort().join('|');
    const saved = (await Model.getSavedMappings(companyId)).find((m) => Object.keys(m).sort().join('|') === key) ?? null;

    const mapping = headers.map((h) => {
      if (saved) return { header: h, field: saved[h] ?? null, confidence: 1, source: 'saved' };
      const field = template[norm(h)] ?? null;
      return { header: h, field, confidence: field ? 1 : 0, source: field ? 'template' : null };
    });
    const taken = new Set();
    for (const m of mapping) {
      if (m.field && taken.has(m.field)) Object.assign(m, { field: null, confidence: 0, source: null });
      else if (m.field) taken.add(m.field);
    }

    return {
      mode,
      file_name: file.originalname,
      total_rows: rows.length,
      fields,
      mapping,
      sample_rows: rows.slice(0, 5),
      saved_mapping: !!saved,
    };
  }

  async validate(file, body, companyId) {
    const { mode, parsed, decisions, totalRows } = await prepare(file, body);
    const employees = await Model.getEmployees(companyId);
    const pinMap = await Model.getPinMap(companyId);
    const existing = await loadExisting(undefined, companyId, parsed);
    const plan = planFor(mode, { parsed, employees, pinMap, existing, decisions });

    return {
      mode,
      total_rows: totalRows,
      period: { from: parsed.from, to: parsed.to },
      scans: plan.scans,
      days: plan.days,
      counts: plan.counts,
      issues: plan.issues,
    };
  }

  async commit(file, body, companyId) {
    const { mode, parsed, mapping, decisions } = await prepare(file, body);

    return await Model.transaction(async (db) => {
      const employees = await Model.getEmployees(companyId, db);
      const pinMap = await Model.getPinMap(companyId, db);
      const existing = await loadExisting(db, companyId, parsed);
      const plan = planFor(mode, { parsed, employees, pinMap, existing, decisions });

      const writes = plan.items.filter((i) => i.action === 'insert' || i.action === 'update');
      const undo = writes.map((i) => (i.old
        ? {
            op: 'update', nik: i.nik, tgl: i.tgl,
            old: { status: i.old.status, jam_masuk: i.old.jam_masuk, jam_pulang: i.old.jam_pulang, ket: i.old.ket, source: i.old.source, import_id: i.old.import_id },
          }
        : { op: 'insert', nik: i.nik, tgl: i.tgl }));

      const importId = await Model.createImport(db, companyId, file.originalname, mapping, undo);
      for (const p of plan.newPins) await Model.savePin(db, companyId, p.pin, p.nik);
      for (const i of writes) await (mode === 'rekap' ? Model.upsertRekapDay(db, companyId, i, importId) : Model.upsertDay(db, companyId, i, importId));

      return { import_id: importId, mode, scans: plan.scans, days: plan.days, ...plan.counts };
    });
  }

  async undo(id, companyId) {
    if (!Number.isInteger(Number(id))) throw bad('Invalid import id');
    const imp = await Model.getImport(id, companyId);
    if (!imp) throw { status: 404, message: 'Import not found' };
    if (imp.undone_at) throw bad('Impor ini sudah dibatalkan');
    if (imp.expired) throw bad('Batas pembatalan 24 jam sudah lewat');

    return await Model.transaction(async (db) => {
      let removed = 0, restored = 0, skipped = 0;
      for (const u of imp.undo) {
        const n = u.op === 'insert'
          ? await Model.deleteDay(db, companyId, u.nik, u.tgl, imp.id)
          : await Model.restoreDay(db, companyId, u.nik, u.tgl, imp.id, u.old);
        if (!n) skipped += 1;
        else if (u.op === 'insert') removed += 1;
        else restored += 1;
      }
      await Model.markUndone(db, imp.id);
      return { import_id: imp.id, removed, restored, skipped };
    });
  }
}

export default new AttendanceImportService();