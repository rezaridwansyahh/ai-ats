import Reminder from './reminder.model.js';
import Employee from '../employee/employee.model.js';
import aiService from '../../shared/services/ai.service.js';
import { referenceDate } from '../employee/employee.service.js';
import { daysBetween, addMonths } from '../../shared/utils/date.util.js';

const SEGERA = 30;
const PERHATIAN = 60;
const MASA_PERCOBAAN = 3;
import settingService, { resolveReferenceDate } from '../setting/setting.service.js';
import aiService from '../../shared/services/ai.service.js';
import { daysBetween, addMonths } from '../../shared/utils/date.util.js';

const RESPON_HARI = 7; // how long a supervisor has to answer in the draft
const JENIS = ['kontrak', 'percobaan'];

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const bad = (message) => ({ status: 400, message });

const fmtDate = (d) => {
  const [y, m, day] = d.split('-').map(Number);
  return `${day} ${BULAN[m - 1]} ${y}`;
};
const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

const level = (left) => (left < 0 ? 'Lewat' : left <= SEGERA ? 'Segera' : left <= PERHATIAN ? 'Perhatian' : null);

function dueDate(e, jenis) {
  if (e.aktif !== 'Aktif') return null;
  if (jenis === 'kontrak') return e.akhir_kontrak || null;
  return e.status === 'PKWTT' && e.tgl_masuk ? addMonths(e.tgl_masuk, MASA_PERCOBAAN) : null;
}

function reminderFor(e, jenis, ref) {
  const due = dueDate(e, jenis);
  if (!due) return null;
  const left = daysBetween(ref, due);
  if (jenis === 'kontrak') {
    const lv = level(left);
const level = (left, cfg) => (left < 0 ? 'Lewat' : left <= cfg.batas_segera ? 'Segera' : left <= cfg.batas_perhatian ? 'Perhatian' : null);

function dueDate(e, jenis, cfg) {
  if (e.aktif !== 'Aktif') return null;
  if (jenis === 'kontrak') return e.akhir_kontrak || null;
  return e.status === 'PKWTT' && e.tgl_masuk ? addMonths(e.tgl_masuk, cfg.masa_percobaan) : null;
}

function reminderFor(e, jenis, ref, cfg) {
  const due = dueDate(e, jenis, cfg);
  if (!due) return null;
  const left = daysBetween(ref, due);
  if (jenis === 'kontrak') {
    const lv = level(left, cfg);
    return lv ? { due_date: due, sisa_hari: left, level: lv } : null;
  }
  return left >= 0 ? { due_date: due, sisa_hari: left } : null; 
}

class ReminderService {
  async getAll() {
    const ref = referenceDate();
    const cfg = await settingService.get();
    const ref = resolveReferenceDate(cfg);
    const [employees, reviews] = await Promise.all([Reminder.getActiveEmployees(), Reminder.getReviews()]);
    const done = new Set(reviews.map((r) => `${r.employee_id}|${r.jenis}|${r.due_date}`));

    const build = (jenis) =>
      employees
        .flatMap((e) => {
          const r = reminderFor(e, jenis, ref);
          const r = reminderFor(e, jenis, ref, cfg);
          if (!r) return [];
          return [{
            employee_id: e.id,
            nik: e.nik,
            nama: e.nama,
            jabatan: e.jabatan,
            divisi: e.divisi,
            status: e.status,
            atasan_nik: e.atasan,
            atasan_nama: e.atasan_nama,
            atasan_jabatan: e.atasan_jabatan,
            ...r,
            reviewed: done.has(`${e.id}|${jenis}|${r.due_date}`),
          }];
        })
        .sort((a, b) => a.sisa_hari - b.sisa_hari);

    return {
      tanggal_acuan: ref,
      batas: { segera: SEGERA, perhatian: PERHATIAN, masa_percobaan_bulan: MASA_PERCOBAAN },
      batas: { segera: cfg.batas_segera, perhatian: cfg.batas_perhatian, masa_percobaan_bulan: cfg.masa_percobaan },
      kontrak: build('kontrak'),
      percobaan: build('percobaan'),
    };
  }

  async markReviewed(body) {
    const id = Number(body?.employee_id);
    if (!Number.isInteger(id) || id < 1) throw bad('employee_id is required');
    if (!JENIS.includes(body?.jenis)) throw bad(`jenis must be one of: ${JENIS.join(', ')}`);

    const employee = await Employee.getById(id);
    if (!employee) throw { status: 404, message: 'Employee not found' };

    const r = reminderFor(employee, body.jenis, referenceDate());
    const cfg = await settingService.get();
    const r = reminderFor(employee, body.jenis, resolveReferenceDate(cfg), cfg);
    if (!r) throw bad('This employee has no active reminder of that type');

    return await Reminder.markReviewed(employee.id, body.jenis, r.due_date);
  }

  async summarizeForSupervisors() {
    const { tanggal_acuan, kontrak } = await this.getAll();

    const byBoss = new Map();
    for (const k of kontrak) {
      const key = k.atasan_nik ?? '';
      if (!byBoss.has(key)) {
        byBoss.set(key, {
          atasan_nik: k.atasan_nik,
          atasan_nama: k.atasan_nama,
          atasan_jabatan: k.atasan_jabatan,
          karyawan: [],
          message: null,
        });
      }
      byBoss.get(key).karyawan.push(k);
    }
    const drafts = [...byBoss.values()];

    const ready = drafts.filter((d) => d.atasan_nama);
    if (ready.length) {
      const batas = fmtDate(addDays(tanggal_acuan, RESPON_HARI));
      const messages = await aiService.draftSupervisorReminders(
        ready.map((d) => ({
          atasan: { nama: d.atasan_nama, jabatan: d.atasan_jabatan },
          karyawan: d.karyawan.map((k) => ({
            nama: k.nama,
            jabatan: k.jabatan,
            status: k.status,
            berakhir: fmtDate(k.due_date),
            kondisi: k.level === 'Lewat' ? 'sudah lewat' : 'belum lewat',
          })),
        })),
        batas
      );
      ready.forEach((d, i) => { d.message = messages[i]; });
    }

    return { tanggal_acuan, drafts };
  }
}

export default new ReminderService();