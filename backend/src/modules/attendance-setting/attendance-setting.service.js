import Setting from './attendance-setting.model.js';
import { isRealDate } from '../../shared/utils/date.util.js';

export const DEFAULTS = {
  jam_masuk: '08:00', jam_pulang: '17:00', toleransi_menit: 10, istirahat_jam: 1, lembur_min_menit: 30,
  batas_terlambat: 4, batas_bradford: 20, batas_persen_hadir: 90, batas_lupa_absen: 2, hari_libur: [],
  hak_cuti_tahunan: 12, cuti_bersama: 0,
};

const bad = (message) => ({ status: 400, message });

const mins = (t) => {
  const [h, m] = String(t).split(':').map(Number);
  return h * 60 + m;
};
const time = (v, d) => (/^\d{1,2}:\d{2}/.test(String(v)) ? v : d);
const num = (v, d) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : d);

const int = (key, min, max) => (v) => {
  const n = Number(v);
  if (v === null || v === '' || !Number.isInteger(n) || n < min || n > max) {
    throw bad(`${key} must be a whole number between ${min} and ${max}`);
  }
  return n;
};

const clock = (key) => (v) => {
  if (typeof v !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) {
    throw bad(`${key} must be a time in HH:MM format (00:00 - 23:59)`);
  }
  return v;
};

const RULES = {
  jam_masuk: clock('jam_masuk'),
  jam_pulang: clock('jam_pulang'),
  toleransi_menit: int('toleransi_menit', 0, 120),
  istirahat_jam: (v) => {
    const n = Number(v);
    if (v === null || v === '' || !Number.isFinite(n) || n < 0 || n > 4) throw bad('istirahat_jam must be a number between 0 and 4');
    return n;
  },
  lembur_min_menit: int('lembur_min_menit', 0, 240),
  batas_terlambat: int('batas_terlambat', 1, 31),
  batas_bradford: int('batas_bradford', 1, 1000),
  batas_persen_hadir: int('batas_persen_hadir', 1, 100),
  batas_lupa_absen: int('batas_lupa_absen', 1, 31),
  hak_cuti_tahunan: int('hak_cuti_tahunan', 0, 60),
  cuti_bersama: int('cuti_bersama', 0, 30),
  hari_libur: (v) => {
    if (!Array.isArray(v)) throw bad('hari_libur must be a list of dates (YYYY-MM-DD)');
    if (v.length > 366) throw bad('hari_libur cannot have more than 366 dates');
    for (const d of v) {
      if (typeof d !== 'string' || !isRealDate(d)) throw bad(`hari_libur has an invalid date: ${d}`);
    }
    return [...new Set(v)].sort();
  },
};

class AttendanceSettingService {
  async get(companyId) {
    const settings = { ...DEFAULTS };
    for (const [key, value] of Object.entries(await Setting.get(companyId))) {
      if (Object.hasOwn(DEFAULTS, key)) settings[key] = value;
    }
    return settings;
  }

  async resolve(companyId) {
    const s = await this.get(companyId);
    return {
      jm: mins(time(s.jam_masuk, DEFAULTS.jam_masuk)),
      jp: mins(time(s.jam_pulang, DEFAULTS.jam_pulang)),
      tol: num(s.toleransi_menit, DEFAULTS.toleransi_menit),
      ist: num(s.istirahat_jam, DEFAULTS.istirahat_jam),
      otMin: num(s.lembur_min_menit, DEFAULTS.lembur_min_menit),
      bLate: num(s.batas_terlambat, DEFAULTS.batas_terlambat),
      bBrad: num(s.batas_bradford, DEFAULTS.batas_bradford),
      bPct: num(s.batas_persen_hadir, DEFAULTS.batas_persen_hadir),
      bLupa: num(s.batas_lupa_absen, DEFAULTS.batas_lupa_absen),
      holidays: new Set((Array.isArray(s.hari_libur) ? s.hari_libur : []).filter(isRealDate)),
    };
  }

  async getAll(companyId) {
    return { settings: await this.get(companyId) };
  }

  async update(companyId, body) {
    const entries = Object.entries(body ?? {});
    if (entries.length === 0) throw bad('No settings to update');

    const clean = {};
    for (const [key, value] of entries) {
      if (!Object.hasOwn(RULES, key)) throw bad(`Unknown setting: ${key}`);
      clean[key] = RULES[key](value);
    }

    const next = { ...(await this.get(companyId)), ...clean };
    if (mins(next.jam_pulang) <= mins(next.jam_masuk)) throw bad('jam_pulang must be later than jam_masuk');

    await Setting.save(companyId, clean);
    return { settings: next };
  }
}

export default new AttendanceSettingService();