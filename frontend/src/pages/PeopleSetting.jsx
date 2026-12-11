import { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { getEmployees } from '@/api/employees.api';
import { getSettings, updateSettings } from '@/api/people-hub-setting.api';
import BatasCard from '@/components/setting/BatasCard';
import PrivasiCard from '@/components/setting/PrivasiCard';
import DaftarPilihanCard from '@/components/setting/DaftarPilihanCard';
import { DEFAULTS, validate, toForm, toPayload, fromApi } from '@/components/setting/settingsDefaults.js';

const uniq = (rows, k) => [...new Set(rows.map((e) => e[k]).filter(Boolean))].sort();

export default function PeopleSetting() {
  const { role = 'hr' } = useOutletContext() ?? {};
  const [form, setForm] = useState(DEFAULTS);
  const [saved, setSaved] = useState(null); 
  const [efektif, setEfektif] = useState(null);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [lists, setLists] = useState({ divisi: [], lokasi: [] });

  useEffect(() => {
    let alive = true;
    getSettings()
      .then((res) => {
        if (!alive) return;
        const { settings, efektif: eff } = fromApi(res);
        const f = toForm(settings);
        setForm(f);
        setSaved(f);
        setEfektif(eff);
      })
      .catch((err) => {
        if (alive) setError(err?.response?.data?.message || err?.message || 'Gagal memuat pengaturan');
      });
    return () => { alive = false; };
  }, [reloadKey]);

  useEffect(() => {
    let alive = true;
    getEmployees()
      .then((res) => {
        if (!alive) return;
        const body = res.data;
        const rows = Array.isArray(body) ? body : body?.employees ?? body?.data ?? [];
        setLists({ divisi: uniq(rows, 'divisi'), lokasi: uniq(rows, 'lokasi') });
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const errors = useMemo(() => validate(form), [form]);
  const invalid = Object.keys(errors).length > 0;
  const dirty = JSON.stringify(form) !== JSON.stringify(DEFAULTS);
  const changed = saved !== null && JSON.stringify(form) !== JSON.stringify(saved);

  const onChange = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const retry = () => { setError(null); setSaved(null); setReloadKey((k) => k + 1); };

  const save = async () => {
    setSaving(true);
    try {
      const res = await updateSettings(toPayload(form));
      const { settings, efektif: eff } = fromApi(res);
      const f = toForm(settings);
      setForm(f);
      setSaved(f);
      setEfektif(eff);
      toast('Pengaturan disimpan');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Gagal menyimpan pengaturan');
    } finally {
      setSaving(false);
    }
  };

  const head = (
    <div className="mb-3">
      <div className="flex items-center gap-3">
        <span className="rounded-[5px] bg-[#11473d] px-[7px] py-0.5 text-[11.5px] text-white" style={{ fontFamily: "'JetBrains Mono', monospace" }}>M1-08</span>
        <h1 className="font-display text-[26px] font-bold leading-tight">Pengaturan People Hub</h1>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">Aturan ini dipakai semua rumus, dashboard dan pengingat</p>
    </div>
  );

  if (role !== 'hr') {
    return (
      <div>
        {head}
        <Card className="gap-0 py-0 shadow-none">
          <CardContent className="px-4 py-6 text-sm text-muted-foreground">Menu ini hanya untuk HR Admin.</CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        {head}
        <Card className="gap-0 py-0 shadow-none">
          <CardContent className="flex items-center justify-between gap-3 px-4 py-3">
            <p className="text-sm text-destructive">Gagal memuat pengaturan: {error}</p>
            <Button variant="outline" size="sm" className="h-7 text-xs" onClick={retry}>Coba lagi</Button>
          </CardContent>
        </Card>
      </div>
    );
  }
  if (!saved) {
    return (
      <div>
        {head}
        <Card className="gap-0 py-0 shadow-none">
          <CardContent className="px-4 py-6 text-sm text-muted-foreground">Memuat pengaturan…</CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {head}

      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
        Tampilan awal: pilihan di kartu "AI &amp; data pribadi" belum tersimpan ke server.
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <BatasCard form={form} errors={errors} onChange={onChange} efektif={efektif} />
        <PrivasiCard />
      </div>

      <DaftarPilihanCard divisi={lists.divisi} lokasi={lists.lokasi} />

      <div className="flex justify-end gap-2">
        <Button variant="outline" disabled={!dirty || saving} onClick={() => setForm(DEFAULTS)}>Kembalikan default</Button>
        <Button disabled={invalid || !changed || saving} onClick={save}>
          {saving ? 'Menyimpan…' : 'Simpan pengaturan'}
        </Button>
      </div>
    </div>
  );
}