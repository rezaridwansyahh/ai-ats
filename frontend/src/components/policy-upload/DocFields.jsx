import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const DOC_TYPES = ['PP', 'SOP', 'Memo', 'Lainnya'];

export default function DocFields({ value, onChange, disabled }) {
  const set = (key, v) => onChange({ ...value, [key]: v });

  return (
    <div className="grid gap-3 md:grid-cols-[1fr_160px_180px]">
      <div className="space-y-1.5">
        <Label htmlFor="title">Judul</Label>
        <Input id="title" maxLength={255} disabled={disabled} value={value.title} onChange={(e) => set('title', e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label>Jenis</Label>
        <Select value={value.doc_type} disabled={disabled} onValueChange={(v) => set('doc_type', v)}>
          <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent>
            {DOC_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="effective">Berlaku mulai</Label>
        <Input id="effective" type="date" disabled={disabled} value={value.effective_from || ''} onChange={(e) => set('effective_from', e.target.value)} />
      </div>
    </div>
  );
}