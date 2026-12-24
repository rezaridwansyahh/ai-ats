import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listPolicies, publishPolicy } from '@/api/policy.api';
import { Button } from '@/components/ui/button';

export default function ConflictPublish({ id, step, goTo }) {
  const navigate = useNavigate();
  const [docs, setDocs] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listPolicies()
      .then(({ data }) => setDocs(data.documents))
      .catch((e) => setError(e.response?.data?.message || e.message));
  }, []);

  if (!docs) return <p className="text-sm text-muted-foreground">{error || 'Memuat…'}</p>;

  const current = docs.find((d) => String(d.id) === String(id));
  const active = docs.filter((d) => d.status === 'active' && d !== current);

  if (current?.status !== 'draft') {
    return <Button variant="outline" onClick={() => navigate('/ask-hr/library')}>← Ke pustaka</Button>;
  }

  const publish = async () => {
    setBusy(true);
    setError('');
    try {
      await publishPolicy(id);
      navigate('/ask-hr/library');
    } catch (e) {
      setError(e.response?.data?.message || e.message);
      setBusy(false);
    }
  };

  return (
    <>
      <section className="rounded-xl border border-border bg-card px-4 py-3.5 text-sm">
        {step === 3 ? (
          active.length === 0 ? (
            <p className="text-muted-foreground">Belum ada dokumen aktif untuk dibandingkan.</p>
          ) : (
            <>
              <p>Pemeriksaan konflik otomatis belum tersedia. Periksa manual terhadap dokumen aktif:</p>
              <ul className="mt-2 list-disc pl-5 text-muted-foreground">
                {active.map((d) => <li key={d.id}>{d.title}</li>)}
              </ul>
            </>
          )
        ) : (
          <p>
            <b>{current.title}</b> ({current.article_count} bagian) akan diterbitkan dan menjadi aktif.
            Setelah itu tidak bisa kembali ke draf.
          </p>
        )}
      </section>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button variant="outline" disabled={busy} onClick={() => goTo(step - 1)}>← Kembali</Button>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <span className="flex-1" />
        {step === 3
          ? <Button onClick={() => goTo(4)}>Lanjut →</Button>
          : <Button disabled={busy} onClick={publish}>{busy ? 'Menerbitkan…' : 'Terbitkan'}</Button>}
      </div>
    </>
  );
}