import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { getAttendanceSettings, updateAttendanceSettings } from '@/api/attendance-setting.api';
import PageHead from '@/components/attendance/PageHead';
import PageState from '@/components/attendance/PageState';
import { FIELDS, fieldError, ScheduleCard, HolidayCard } from '@/components/attendance-setting/SettingCards';

const errMsg = (err) => err?.response?.data?.message || err?.message || 'Gagal memuat pengaturan';

const KEY_MAP = {
  jm: 'jam_masuk',
  jp: 'jam_pulang',
  tol: 'toleransi_menit',
  ist: 'istirahat_jam',
  otMin: 'lembur_min_menit',
  bLate: 'batas_terlambat',
  bBrad: 'batas_bradford',
  bPct: 'batas_persen_hadir',
  bLupa: 'batas_lupa_absen',
};

const fromServer = (res) => {
  const raw = res.data?.data ?? res.data;
  const s = raw?.settings ?? raw;
  const out = Object.fromEntries(Object.entries(KEY_MAP).map(([short, long]) => [short, s[long]]));
  out.holidays = s.hari_libur ?? [];
  return out;
};

const toServer = (changes) =>
  Object.fromEntries(
    Object.entries(changes).map(([key, value]) => [key === 'holidays' ? 'hari_libur' : KEY_MAP[key], value])
  );

const toForm = (s) => ({ ...Object.fromEntries(FIELDS.map((f) => [f.key, String(s[f.key])])), holidays: s.holidays ?? [] });

export default function AttendanceSetting() {
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    setError(null);
    getAttendanceSettings()
      .then((res) => {
        if (!alive) return;
        const s = fromServer(res);
        setSaved(s);
        setForm(toForm(s));
      })
      .catch((err) => { if (alive) setError(errMsg(err)); });
    return () => { alive = false; };
  }, [reloadKey]);

  const errors = useMemo(() => {
    if (!form) return {};
    const out = {};
    for (const f of FIELDS) {
      const e = fieldError(f, form[f.key]);
      if (e) out[f.key] = e;
    }
    if (!out.jm && !out.jp && form.jp <= form.jm) out.jp = 'Harus lebih lambat dari jam masuk';
    return out;
  }, [form]);

  const changes = useMemo(() => {
    if (!form || !saved) return {};
    const out = {};
    for (const f of FIELDS) {
      const value = f.type === 'time' ? form[f.key] : Number(form[f.key]);
      if (value !== saved[f.key]) out[f.key] = value;
    }
    if (JSON.stringify(form.holidays) !== JSON.stringify(saved.holidays ?? [])) out.holidays = form.holidays;
    return out;
  }, [form, saved]);

  const dirty = Object.keys(changes).length > 0;
  const invalid = Object.keys(errors).length > 0;

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const addHoliday = (date) =>
    setForm((f) => (f.holidays.includes(date) ? f : { ...f, holidays: [...f.holidays, date].sort() }));
  const removeHoliday = (date) => setForm((f) => ({ ...f, holidays: f.holidays.filter((h) => h !== date) }));

  const save = async () => {
    setBusy(true);
    try {
      const res = await updateAttendanceSettings(toServer(changes));
      const s = fromServer(res);
      setSaved(s);
      setForm(toForm(s));
      toast('Pengaturan disimpan');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  if (error || !form) {
    return (
      <div>
        <PageHead code="M3-08" title="Pengaturan kehadiran" />
        <PageState error={error} retry={() => setReloadKey((k) => k + 1)} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHead code="M3-08" title="Pengaturan kehadiran" sub="Semua rekap dan dashboard mengikuti nilai di sini" />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <ScheduleCard form={form} errors={errors} onChange={setField} />
        <HolidayCard holidays={form.holidays} onAdd={addHoliday} onRemove={removeHoliday} />
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="outline" disabled={!dirty || busy} onClick={() => setForm(toForm(saved))}>Batalkan perubahan</Button>
        <Button disabled={!dirty || invalid || busy} onClick={save}>{busy ? 'Menyimpan…' : 'Simpan pengaturan'}</Button>
      </div>
    </div>
  );
}