import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const SUGGESTIONS = [
  'Berapa hari jatah cuti tahunan?',
  'Bagaimana cara mengajukan lembur?',
  'Apa aturan kerja jarak jauh?',
];

export default function ChatComposer({ disabled, error, onSend }) {
  const [text, setText] = useState('');

  const send = async (value) => {
    const content = value.trim();
    if (!content || disabled) return;
    setText('');
    if (!(await onSend(content))) setText(content);
  };

  return (
    <div className="sticky bottom-0 space-y-2 bg-background py-2">
      <div className="flex flex-wrap gap-1.5">
        {SUGGESTIONS.map((q) => (
          <Button key={q} variant="outline" size="sm" className="rounded-full" disabled={disabled} onClick={() => send(q)}>
            {q}
          </Button>
        ))}
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Input
          aria-label="Pertanyaan"
          placeholder="Tulis pertanyaan…"
          maxLength={500}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && send(text)}
        />
        <Button disabled={disabled || !text.trim()} onClick={() => send(text)}>Kirim</Button>
      </div>
      <p className="text-xs text-muted-foreground">Batas 15 pertanyaan/hari · Riwayat chat tersimpan di akun Anda.</p>
    </div>
  );
}