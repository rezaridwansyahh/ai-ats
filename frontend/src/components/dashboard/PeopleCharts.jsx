import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { fmt1, pct } from '@/components/dashboard/dashboardMetrics.js';
import { rowKey } from '@/components/karyawan/karyawanUtils.js';

const MALE = '#0D9276';
const FEMALE = '#C2741A';

export function KpiCard({ label, value, sub, onClick }) {
  const clickable = typeof onClick === 'function';
  return (
    <Card
      className={`gap-0 py-0 shadow-none ${clickable ? 'cursor-pointer transition-colors hover:border-primary' : ''}`}
      onClick={onClick}
    >
      <CardContent className="px-3.5 py-3">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="font-display text-[26px] font-bold leading-tight">{value}</p>
        {sub && <p className="text-[11px] text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

export function BarCard({ title, items, total, onPick }) {
  const max = Math.max(1, ...items.map((i) => i.n));
  return (
    <Card className="gap-0 py-0 shadow-none">
      <CardContent className="p-4">
        <h3 className="mb-3 text-sm font-semibold">{title}</h3>
        <div className="space-y-1">
          {items.map((i) => (
            <button
              key={i.label}
              type="button"
              title={`${i.label}: ${i.n} orang (${pct(i.n, total)})`}
              onClick={() => onPick?.({ title: `${title}: ${i.label}`, list: i.list })}
              className="grid w-full grid-cols-[110px_minmax(0,1fr)_32px] items-center gap-2 rounded px-1 py-0.5 text-left text-xs hover:bg-muted/60"
            >
              <span className="truncate">{i.label}</span>
              <span className="h-3 rounded bg-muted">
                <span className="block h-full rounded bg-primary" style={{ width: `${(100 * i.n) / max}%` }} />
              </span>
              <span className="text-right tabular-nums">{i.n}</span>
            </button>
          ))}
          {!items.length && <p className="text-xs text-muted-foreground">Belum ada data.</p>}
        </div>
      </CardContent>
    </Card>
  );
}

export function GenderCard({ gender, perLevel, total, onPick }) {
  const L = gender.male.length;
  const P = gender.female.length;
  return (
    <Card className="gap-0 py-0 shadow-none">
      <CardContent className="p-4">
        <h3 className="mb-3 text-sm font-semibold">Jenis kelamin</h3>
        <div className="flex h-3.5 overflow-hidden rounded bg-muted" title={`Laki-laki ${L} · Perempuan ${P}`}>
          <span style={{ width: `${total ? (100 * L) / total : 0}%`, background: MALE }} />
          <span style={{ width: `${total ? (100 * P) / total : 0}%`, background: FEMALE }} />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          <button type="button" className="flex items-center gap-1.5 hover:underline" onClick={() => onPick({ title: 'Jenis kelamin: Laki-laki', list: gender.male })}>
            <i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: MALE }} />Laki-laki {L} ({pct(L, total)})
          </button>
          <button type="button" className="flex items-center gap-1.5 hover:underline" onClick={() => onPick({ title: 'Jenis kelamin: Perempuan', list: gender.female })}>
            <i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: FEMALE }} />Perempuan {P} ({pct(P, total)})
          </button>
        </div>

        <h3 className="mb-2 mt-5 text-sm font-semibold">Perempuan per level jabatan</h3>
        <div className="space-y-1">
          {perLevel.map((r) => (
            <button
              key={r.level}
              type="button"
              title={`${r.level}: ${r.n} orang · Laki-laki ${r.n - r.P} · Perempuan ${r.P}`}
              onClick={() => onPick({ title: `Level: ${r.level}`, list: r.list })}
              className="grid w-full grid-cols-[110px_minmax(0,1fr)_40px] items-center gap-2 rounded px-1 py-0.5 text-left text-xs hover:bg-muted/60"
            >
              <span className="truncate">{r.level}</span>
              <span className="flex h-3.5 overflow-hidden rounded bg-muted">
                <span style={{ flex: r.n - r.P, background: MALE }} />
                <span style={{ flex: r.P, background: FEMALE }} />
              </span>
              <span className="text-right tabular-nums">{pct(r.P, r.n, 0)}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">Angka kanan = % perempuan di level tersebut.</p>
      </CardContent>
    </Card>
  );
}

export function DivisiTable({ rows, totals, year, onPick }) {
  const th = 'px-3 py-2 text-right font-medium';
  const td = 'px-3 py-2 text-right tabular-nums';
  return (
    <Card className="gap-0 py-0 shadow-none">
      <CardContent className="overflow-auto p-4">
        <h3 className="mb-3 text-sm font-semibold">Tabel per divisi</h3>
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-border text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left font-medium">Divisi</th>
              <th className={th}>Aktif</th>
              <th className={th}>L</th>
              <th className={th}>P</th>
              <th className={th}>PKWT+Magang</th>
              <th className={th}>Rata usia</th>
              <th className={th}>Rata masa kerja</th>
              <th className={th}>Keluar {year}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.divisi}
                className="cursor-pointer border-b border-border/60 hover:bg-muted/50"
                onClick={() => onPick({ title: `Divisi: ${r.divisi}`, list: r.list })}
              >
                <td className="px-3 py-2">{r.divisi}</td>
                <td className={td}>{r.n}</td>
                <td className={td}>{r.L}</td>
                <td className={td}>{r.P}</td>
                <td className={td}>{r.K}</td>
                <td className={td}>{fmt1(r.usia)}</td>
                <td className={td}>{fmt1(r.masa)}</td>
                <td className={td}>{r.keluar}</td>
              </tr>
            ))}
            <tr className="font-semibold">
              <td className="px-3 py-2">Total</td>
              <td className={td}>{totals.n}</td>
              <td className={td}>{totals.L}</td>
              <td className={td}>{totals.P}</td>
              <td className={td}>{totals.K}</td>
              <td className={td}>{fmt1(totals.usia)}</td>
              <td className={td}>{fmt1(totals.masa)}</td>
              <td className={td}>{totals.keluar}</td>
            </tr>
          </tbody>
        </table>
        <p className="mt-3 text-xs text-muted-foreground">
          Baris dengan data kosong tetap dihitung dan muncul sebagai "(kosong)".
        </p>
      </CardContent>
    </Card>
  );
}

export function DrillList({ drill, onClose }) {
  return (
    <Card className="gap-0 border-primary/40 py-0 shadow-none">
      <CardContent className="p-4">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">
            {drill.title} <span className="font-normal text-muted-foreground">· {drill.list.length} orang</span>
          </h3>
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={onClose}>Tutup</Button>
        </div>
        {drill.list.length ? (
          <ul className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {drill.list.map((e) => (
              <li key={rowKey(e)} className="truncate">
                <Link to={`/people/karyawan/${rowKey(e)}`} className="text-primary underline-offset-2 hover:underline">{e.nama}</Link>
                <span className="text-xs text-muted-foreground"> · {e.jabatan}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Tidak ada karyawan.</p>
        )}
      </CardContent>
    </Card>
  );
}