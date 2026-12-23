import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getPolicy, updatePolicy, publishPolicy, archivePolicy } from '@/api/policy.api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const DOC_TYPES = ['PP', 'SOP', 'Memo', 'Lainnya'];
const STATUS = { draft: 'Draf', active: 'Aktif', archived: 'Nonaktif' };
const errMsg = (e) => e.response?.data?.message || e.message;

export default function DraftReview({ id, onReset }) {
  const [doc, setDoc] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getPolicy(id)
      .then(({ data }) => {
        const found = data.document;
        setDoc({ ...found, articles: found.articles.map((a) => a.content) });
      })
      .catch((e) => setMessage(errMsg(e)));
  }, [id]);

  if (!doc) return <p className="text-sm text-muted-foreground">{message || 'Memuat…'}</p>;

  const isDraft = doc.status === 'draft';
  const set = (key, value) => { setDoc({ ...doc, [key]: value }); setMessage(''); };

  const saveDraft = () => {
    const { title, doc_type, effective_from, articles } = doc;
    return updatePolicy(id, { title, doc_type, effective_from, articles });
  };

  const run = async (action, success, status) => {
    setBusy(true);
    setMessage('');
    try {
      await action();
      if (status) setDoc({ ...doc, status });
      setMessage(success);
    } catch (e) {
      setMessage(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const publish = () => {
    if (!window.confirm('Terbitkan dokumen ini?')) return;
    run(
      async () => {
        if (isDraft) await saveDraft(); // simpan perubahan dulu
        await publishPolicy(id);
      },
      'Dokumen diterbitkan.',
      'active'
    );
  };

  const archive = () => {
    if (!window.confirm('Nonaktifkan dokumen ini?')) return;
    run(() => archivePolicy(id), 'Dokumen dinonaktifkan.', 'archived');
  };

  return (
    <>
      <section className="rounded-xl border border-border bg-card px-4 py-3.5">
        <h3 className="mb-2.5 flex items-center gap-2 text-[15px] font-semibold">
          Hasil ekstraksi
          <span className="rounded-full bg-muted px-2 py-px text-[11.5px]">{STATUS[doc.status] ?? doc.status}</span>
        </h3>

        <dl className="grid grid-cols-[120px_1fr] items-center gap-x-3 gap-y-2 text-[13px] md:grid-cols-[150px_1fr]">
          <dt className="text-muted-foreground">Judul</dt>
          <dd><Input aria-label="Judul" maxLength={255} disabled={!isDraft} value={doc.title} onChange={(e) => set('title', e.target.value)} /></dd>
          <dt className="text-muted-foreground">Jenis</dt>
          <dd>
            <Select value={doc.doc_type} disabled={!isDraft} onValueChange={(v) => set('doc_type', v)}>
              <SelectTrigger aria-label="Jenis" className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                {DOC_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </dd>
          <dt className="text-muted-foreground">Berlaku mulai</dt>
          <dd><Input aria-label="Berlaku mulai" type="date" className="w-48" disabled={!isDraft} value={doc.effective_from || ''} onChange={(e) => set('effective_from', e.target.value)} /></dd>
        </dl>

        {doc.articles.map((text, i) => (
          <div key={i} className="my-2 border-l-[3px] border-[#0D9276] bg-muted/30 px-2.5 py-1.5">
            <Textarea
              aria-label={`Bagian ${i + 1}`}
              disabled={!isDraft}
              value={text}
              className="border-0 bg-transparent p-0 text-[13px] shadow-none"
              onChange={(e) => set('articles', doc.articles.map((a, j) => (j === i ? e.target.value : a)))}
            />
            {isDraft && (
              <button type="button" className="text-xs text-destructive" onClick={() => set('articles', doc.articles.filter((_, j) => j !== i))}>
                Hapus bagian
              </button>
            )}
          </div>
        ))}
      </section>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={onReset}>← Unggah lagi</Button>
        <Button variant="outline" asChild><Link to="/ask-hr/library">Ke pustaka</Link></Button>
        {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
        <span className="flex-1" />
        {isDraft && (
          <Button variant="outline" disabled={busy} onClick={() => run(saveDraft, 'Draf tersimpan.')}>Simpan draf</Button>
        )}
        {doc.status === 'active'
          ? <Button variant="outline" disabled={busy} onClick={archive}>Nonaktifkan</Button>
          : <Button disabled={busy} onClick={publish}>{busy ? 'Memproses…' : isDraft ? 'Terbitkan' : 'Aktifkan lagi'}</Button>}
      </div>
    </>
  );
}