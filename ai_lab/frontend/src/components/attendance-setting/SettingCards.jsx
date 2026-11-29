import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { fmtDate } from '@/components/dashboard/dashboardMetrics.js';

export const FIELDS = [
  { key: 'jm', label: 'Jam masuk standar', type: 'time' },
  { key: 'jp', label: 'Jam pulang standar', type: 'time' },
  { key: 'tol', label: 'Toleransi terlambat', suffix: 'menit', min: 0, max: 120, int: true },
  { key: 'ist', label: 'Istirahat', suffix: 'jam', min: 0, max: 4, step: 0.5 },
  { key: 'otMin', label: 'Lembur minimal', suffix: 'menit', min: 0, max: 240, int: true },
  { key: 'bLate', label: 'Batas: kali terlambat', min: 1, max: 31, int: true },
  { key: 'bBrad', label: 'Batas: Bradford Factor', min: 1, max: 1000 },
  { key: 'bPct', label: 'Batas: % kehadiran', suffix: '%', min: 1, max: 100 },
  { key: 'bLupa', label: 'Batas: lupa absen', min: 1, max: 31, int: true },
];

export function fieldError(f, value) {
  if (f.type === 'time') return /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? null : 'Isi jam yang valid';
  const n = Number(value);
  if (value === '' || !Number.isFinite(n) || (f.int && !Number.isInteger(n)) || n < f.min || n > f.max) {
    return `${f.int ? 'Bilangan bulat ' : ''}${f.min}–${f.max}`;
  }
  return null;
}

const CATEGORY = [
  ['Hadir', 'Hadir'], ['Dinas Luar', 'Hadir'], ['WFH', 'Hadir'],
  ['Cuti', 'Terencana'],
  ['Sakit', 'Tidak terencana'], ['Izin', 'Tidak terencana'], ['Alpa', 'Tidak terencana'],
];
const CAT_TONE = {
  'Hadir': 'border-emerald-200 bg-emerald-50 text-emerald-800',
  'Terencana': 'border-sky-200 bg-sky-50 text-sky-800',
  'Tidak terencana': 'border-amber-200 bg-amber-50 text-amber-800',
};
const inputCls = 'h-9 w-28 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function ScheduleCard({ form, errors, onChange }) {
  return (
    <Card className="gap-0 py-0 shadow-none">
      <CardContent className="p-4">
        <h3 className="mb-3 text-sm font-semibold">Jadwal &amp; batas</h3>
        <div className="grid grid-cols-[190px_1fr] items-center gap-x-3 gap-y-2.5 text-sm">
          {FIELDS.map((f) => (
            <div key={f.key} className="contents">
              <label htmlFor={`set-${f.key}`}>{f.label}</label>
              <div>
                <div className="flex items-center gap-2">
                  <input
                    id={`set-${f.key}`}
                    type={f.type ?? 'number'}
                    step={f.step}
                    value={form[f.key]}
                    onChange={(e) => onChange(f.key, e.target.value)}
                    className={`${inputCls} ${errors[f.key] ? 'border-destructive' : ''}`}
                  />
                  {f.suffix && <span className="text-xs text-muted-foreground">{f.suffix}</span>}
                </div>
                {errors[f.key] && <p className="mt-0.5 text-xs text-destructive">{errors[f.key]}</p>}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Satu jadwal (Senin–Jumat). Shift &amp; kerja Sabtu: ditunda. Lembur di sini hanya jam di luar jadwal; belum
          persetujuan lembur maupun upah lembur.
        </p>
      </CardContent>
    </Card>
  );
}

export function HolidayCard({ holidays, onAdd, onRemove }) {
  const [date, setDate] = useState('');

  return (
    <Card className="gap-0 py-0 shadow-none">
      <CardContent className="p-4">
        <h3 className="mb-2 text-sm font-semibold">Status &amp; kategori</h3>
        <table className="w-full text-sm">
          <tbody>
            {CATEGORY.map(([status, cat]) => (
              <tr key={status} className="border-b border-border/60 last:border-0">
                <td className="py-1.5">{status}</td>
                <td className="py-1.5">
                  <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-medium ${CAT_TONE[cat]}`}>{cat}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <h3 className="mb-2 mt-5 text-sm font-semibold">Hari libur</h3>
        <p className="mb-2 text-xs text-muted-foreground">Hari libur tidak dihitung sebagai hari kerja di rekap dan dashboard.</p>
        <div className="mb-2 flex items-center gap-2">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${inputCls} w-40`} />
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            disabled={!date}
            onClick={() => { onAdd(date); setDate(''); }}
          >
            Tambah
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {holidays.map((h) => (
            <span key={h} className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 text-xs">
              {fmtDate(h)}
              <button type="button" aria-label={`Hapus ${h}`} className="text-muted-foreground hover:text-destructive" onClick={() => onRemove(h)}>×</button>
            </span>
          ))}
          {!holidays.length && <span className="text-xs text-muted-foreground">Belum ada hari libur.</span>}
        </div>
      </CardContent>
    </Card>
  );
}