import Setting from './people-setting.model.js';
import { isRealDate, today } from '../../shared/utils/date.util.js';

export const DEFAULTS = {
  tanggal_acuan: null,
  batas_segera: 30,
  batas_perhatian: 60,
  masa_percobaan: 3,
  batas_pkwt: 5,
  usia_pensiun: 'jp',
  peringatan_sertifikat: 60,
};

const bad = (message) => ({ status: 400, message });

const int = (key, min, max) => (v) => {
  const n = Number(v);
  if (v === null || v === '' || !Number.isInteger(n) || n < min || n > max) {
    throw bad(`${key} must be a whole number between ${min} and ${max}`);
  }
  return n;
};

const RULES = {
  tanggal_acuan: (v) => {
    if (v === null || v === '') return null;
    if (typeof v !== 'string' || !isRealDate(v)) throw bad('tanggal_acuan must be a valid date (YYYY-MM-DD) or null');
    return v;
  },
  batas_segera: int('batas_segera', 1, 120),
  batas_perhatian: int('batas_perhatian', 2, 180),
  masa_percobaan: int('masa_percobaan', 1, 6),
  batas_pkwt: (v) => {
    const n = Number(v);
    if (![4, 5].includes(n)) throw bad('batas_pkwt must be 4 or 5');
    return n;
  },
  usia_pensiun: (v) => {
    if (v === 'jp') return 'jp';
    const n = Number(v);
    if (![55, 56, 57, 58, 60].includes(n)) throw bad("usia_pensiun must be 'jp' or one of: 55, 56, 57, 58, 60");
    return n;
  },
  peringatan_sertifikat: int('peringatan_sertifikat', 7, 180),
};

export const resolveReferenceDate = (settings) => settings.tanggal_acuan ?? today();

class PeopleSettingService {
  async get(companyId) {
    const settings = { ...DEFAULTS };
    const stored = await Setting.get(companyId);
    for (const [key, value] of Object.entries(stored)) {
      if (Object.hasOwn(DEFAULTS, key)) settings[key] = value;
    }
    return settings;
  }

  async getAll(companyId) {
    const settings = await this.get(companyId);
    return { settings, tanggal_acuan_efektif: resolveReferenceDate(settings) };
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
    if (next.batas_perhatian <= next.batas_segera) throw bad('batas_perhatian must be greater than batas_segera');

    await Setting.save(companyId, clean);
    return { settings: next, tanggal_acuan_efektif: resolveReferenceDate(next) };
  }
}

export default new PeopleSettingService();