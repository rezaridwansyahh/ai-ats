import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { uploadPolicy } from '@/api/policy.api';
import { Button } from '@/components/ui/button';

const EXTENSION = /\.(pdf|docx)$/i;

export default function UploadDrop({ onUploaded }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const upload = async (file) => {
    if (!file || busy) return;
    setError('');
    if (!EXTENSION.test(file.name)) return setError('Hanya file PDF atau DOCX yang didukung.');
    if (file.size > 10 * 1024 * 1024) return setError('Ukuran file maksimal 10 MB.');
    setBusy(true);
    try {
      const title = file.name.replace(EXTENSION, '').replace(/_/g, ' ').slice(0, 255);
      const { data } = await uploadPolicy({ file, title, doc_type: 'Lainnya' });
      onUploaded(data.document.id);
    } catch (e) {
      setError(e.response?.data?.message || e.message);
      setBusy(false);
    }
  };

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files[0]); }}
      className="rounded-xl border-2 border-dashed border-[#b9d6cc] bg-[#fbfdfc] p-[30px] text-center"
    >
      <Upload className="mx-auto mb-2 h-8 w-8 text-[#0D9276]" />
      <p><b>Unggah dokumen PDF atau DOCX</b> (PP, SOP, memo, pengumuman).</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Tarik file ke sini. Maksimal 10 MB. Hasil scan belum didukung.
      </p>
      <input
        ref={input}
        type="file"
        accept=".pdf,.docx"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ''; // lets the same file be chosen again
          upload(file);
        }}
      />
      <Button className="mt-3" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? 'Mengekstrak…' : 'Pilih file'}
      </Button>
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    </div>
  );
}