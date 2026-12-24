import { useSearchParams } from 'react-router-dom';
import PageHead from '@/components/attendance/PageHead';
import UploadDrop from '@/components/policy-upload/UploadDrop';
import DraftReview from '@/components/policy-upload/DraftReview';
import ConflictPublish from '@/components/policy-upload/ConflictPublish';

const STEPS = ['Unggah', 'Ekstraksi pasal', 'Cek konflik', 'Terbitkan'];

export default function PolicyUpload() {
  const [params, setParams] = useSearchParams();
  const id = params.get('id');
  const step = id ? Number(params.get('step')) || 2 : 1;
  const goTo = (n) => setParams({ id, step: String(n) });

  return (
    <div className="space-y-4">
      <PageHead
        code="M2-03"
        title="Unggah dokumen kebijakan"
        sub="Dokumen dipecah per pasal, lalu HR memeriksa sebelum dipakai."
      />

      <div className="mb-3.5 flex flex-wrap gap-1.5">
        {STEPS.map((label, i) => {
          const n = i + 1;
          return (
            <div
              key={label}
              className={`min-w-[140px] flex-1 rounded-[9px] border px-[11px] py-2 text-[12.5px] text-muted-foreground ${
                step === n ? 'border-[#0D9276] bg-[#eaf5f1]' : 'border-border bg-card'
              } ${step > n ? 'opacity-70' : ''}`}
            >
              <span>Langkah {n}</span>
              <b className="block text-[13px] text-foreground">{step > n ? '✓ ' : ''}{label}</b>
            </div>
          );
        })}
      </div>

      {step === 1 && <UploadDrop onUploaded={(newId) => setParams({ id: newId, step: '2' })} />}
      {step === 2 && <DraftReview key={id} id={id} onNext={() => goTo(3)} />}
      {step > 2 && <ConflictPublish key={id} id={id} step={step} goTo={goTo} />}
    </div>
  );
}