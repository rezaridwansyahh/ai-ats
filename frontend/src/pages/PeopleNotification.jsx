import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { getReminders, markReminderReviewed, generateSupervisorSummary } from '@/api/reminders.api';
import { MOCK_CERTS } from '@/components/notification/notificationMetrics.js';
import ReminderTable from '@/components/notification/ReminderTable';
import SertifikatTable from '@/components/notification/CertificateTable';
import SupervisorSummary from '@/components/notification/SupervisorSummary';

export default function PeopleNotification() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [summary, setSummary] = useState(null);
  const [summarizing, setSummarizing] = useState(false);

  useEffect(() => {
    let alive = true;
    getReminders()
      .then((res) => {
        if (alive) setData(res.data.reminders);
      })
      .catch((err) => {
        if (alive) setError(err?.response?.data?.message || err?.message || 'Gagal memuat data pengingat');
      });
    return () => { alive = false; };
  }, [reloadKey]);

  const retry = () => { setError(null); setData(null); setReloadKey((k) => k + 1); };

  const markReviewed = async (type, row) => {
    const jenis = type === 'k' ? 'kontrak' : 'percobaan';
    try {
      await markReminderReviewed(row.employee_id, jenis);
      setData((d) => ({
        ...d,
        [jenis]: d[jenis].map((r) => (r.employee_id === row.employee_id ? { ...r, reviewed: true } : r)),
      }));
      toast('Ditandai ditinjau');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Gagal menandai ditinjau');
    }
  };

  const makeSummary = async () => {
    setSummarizing(true);
    try {
      const res = await generateSupervisorSummary();
      const s = res.data.summary;
      if (!s.drafts.length) toast('Tidak ada kontrak yang perlu diingatkan');
      else setSummary(s);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Gagal membuat ringkasan');
    } finally {
      setSummarizing(false);
    }
  };

  const batas = data?.batas;
  const head = (
    <div className="mb-3">
      <div className="flex items-center gap-3">
        <span className="rounded-[5px] bg-[#11473d] px-[7px] py-0.5 text-[11.5px] text-white" style={{ fontFamily: "'JetBrains Mono', monospace" }}>M1-07</span>
        <h1 className="font-display text-[26px] font-bold leading-tight">Pengingat kontrak &amp; masa percobaan</h1>
      </div>
      {batas && (
        <p className="mt-1 text-xs text-muted-foreground">
          Batas peringatan: Segera ≤ {batas.segera} hari · Perhatian {batas.segera + 1}–{batas.perhatian} hari · masa percobaan {batas.masa_percobaan_bulan} bulan (ubah di Pengaturan)
        </p>
      )}
    </div>
  );

  if (error) {
    return (
      <div>
        {head}
        <Card className="gap-0 py-0 shadow-none">
          <CardContent className="flex items-center justify-between gap-3 px-4 py-3">
            <p className="text-sm text-destructive">Gagal memuat data pengingat: {error}</p>
            <Button variant="outline" size="sm" className="h-7 text-xs" onClick={retry}>Coba lagi</Button>
          </CardContent>
        </Card>
      </div>
    );
  }
  if (!data) {
    return (
      <div>
        {head}
        <Card className="gap-0 py-0 shadow-none">
          <CardContent className="px-4 py-6 text-sm text-muted-foreground">Memuat data pengingat…</CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {head}

      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
        Tampilan awal: email pengingat belum aktif.
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">
          Rencana: email ringkasan tiap Senin ke HR dan ke tiap atasan untuk timnya.
        </span>
        <span className="flex-1" />
        <Button variant="outline" size="sm" onClick={makeSummary} disabled={summarizing}>
          {summarizing ? 'Membuat draf…' : '✦ Ringkasan untuk atasan'}
        </Button>
      </div>

      {summary && <SupervisorSummary summary={summary} onClose={() => setSummary(null)} />}

      <ReminderTable title="Kontrak berakhir" type="k" rows={data.kontrak} onReview={markReviewed} />
      <ReminderTable title="Masa percobaan berjalan" type="p" rows={data.percobaan} onReview={markReviewed} />
      <SertifikatTable rows={MOCK_CERTS} warnDays={60} />
    </div>
  );
}