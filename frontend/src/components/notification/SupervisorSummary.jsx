import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { fmtDate } from '@/components/dashboard/dashboardMetrics.js';

export default function SupervisorSummary({ summary, onClose }) {
  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      toast('Draf disalin');
    } catch {
      toast.error('Gagal menyalin draf');
    }
  };

  return (
    <Card className="gap-0 py-0 shadow-none">
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">
            Draf ringkasan untuk atasan · acuan {fmtDate(summary.tanggal_acuan)}
          </h3>
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={onClose}>Tutup</Button>
        </div>

        {summary.drafts.map((d) => (
          <div key={d.atasan_nik ?? 'tanpa-atasan'} className="rounded-lg border border-border p-3">
            {d.message ? (
              <>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div className="text-sm font-semibold">
                    {d.atasan_nama}
                    {d.atasan_jabatan && <span className="font-normal text-muted-foreground"> · {d.atasan_jabatan}</span>}
                  </div>
                  <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => copy(d.message)}>Salin</Button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-sm">{d.message}</pre>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Belum ada atasan terdaftar untuk: {d.karyawan.map((k) => k.nama).join(', ')}
              </p>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}