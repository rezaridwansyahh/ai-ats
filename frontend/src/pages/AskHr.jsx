import { Routes, Route } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import PolicyLibrary from './PolicyLibrary';
import PolicyUpload from './PolicyUpload';
import PolicyChat from './PolicyChat';

function ComingSoon({ title }) {
  return (
    <Card>
      <CardContent>
        <h1 className="text-lg font-semibold">{title}</h1>
        <p className="text-sm text-muted-foreground">Halaman ini belum dibangun.</p>
      </CardContent>
    </Card>
  );
}

export default function AskHrPage() {
  return (
    <Routes>
      <Route index element={<PolicyChat />} />
      <Route path="library" element={<PolicyLibrary />} />
      <Route path="upload" element={<PolicyUpload />} />
      <Route path="queue" element={<ComingSoon title="Antrian HR" />} />
      <Route path="assistant" element={<ComingSoon title="Asisten HR" />} />
      <Route path="analytics" element={<ComingSoon title="Analitik pertanyaan" />} />
      <Route path="settings" element={<ComingSoon title="Pengaturan" />} />
    </Routes>
  );
}