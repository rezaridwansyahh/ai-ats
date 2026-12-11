export const DEFAULTS = {
  ref: '', // kosong = pakai hari ini
  b1: '30',
  b2: '60',
  prob: '3',
  pkwtMax: '5',
  pensiun: 'jp',
  certWarn: '60',
};

export const toForm = (s) => ({
  ref: s.tanggal_acuan ?? '',
  b1: String(s.batas_segera),
  b2: String(s.batas_perhatian),
  prob: String(s.masa_percobaan),
  pkwtMax: String(s.batas_pkwt),
  pensiun: String(s.usia_pensiun),
  certWarn: String(s.peringatan_sertifikat),
});

export const toPayload = (f) => ({
  tanggal_acuan: f.ref || null,
  batas_segera: Number(f.b1),
  batas_perhatian: Number(f.b2),
  masa_percobaan: Number(f.prob),
  batas_pkwt: Number(f.pkwtMax),
  usia_pensiun: f.pensiun === 'jp' ? 'jp' : Number(f.pensiun),
  peringatan_sertifikat: Number(f.certWarn),
});

export function fromApi(res) {
  const body = res.data;
  const r = body?.settings?.settings ? body.settings : body;
  return { settings: r.settings, efektif: r.tanggal_acuan_efektif };
}

export function validate(f) {
  const err = {};
  const rng = (k, lo, hi) => {
    const v = Number(f[k]);
    if (f[k] === '' || !Number.isInteger(v) || v < lo || v > hi) err[k] = `Isi angka ${lo}–${hi}`;
  };
  rng('b1', 1, 120);
  rng('b2', 2, 180);
  rng('prob', 1, 6);
  rng('certWarn', 7, 180);
  if (!err.b1 && !err.b2 && Number(f.b2) <= Number(f.b1)) err.b2 = 'Harus lebih besar dari batas 1';
  return err;
}

export const inputCls =
  'h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring';