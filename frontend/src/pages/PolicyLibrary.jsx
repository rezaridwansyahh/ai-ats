import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listPolicies, deletePolicy, publishPolicy, archivePolicy } from '@/api/policy.api';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function PolicyLibrary() {
  const [docs, setDocs] = useState(null);
  const [error, setError] = useState('');

  const load = () =>
    listPolicies()
      .then((res) => setDocs(res.data.documents))
      .catch((e) => setError(e.response?.data?.message || e.message));

  useEffect(() => { load(); }, []);

  const remove = async (doc) => {
    if (!window.confirm(`Hapus draf "${doc.title}"?`)) return;
    try {
      await deletePolicy(doc.id);
      await load();
    } catch (e) {
      setError(e.response?.data?.message || e.message);
    }
  };

  const toggle = async (doc) => {
    const archiving = doc.status === 'active';
    if (!window.confirm(`${archiving ? 'Arsipkan' : 'Aktifkan'} "${doc.title}"?`)) return;
    setError('');
    try {
      await (archiving ? archivePolicy : publishPolicy)(doc.id);
      await load();
    } catch (e) {
      setError(e.response?.data?.message || e.message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">Pustaka kebijakan</h1>
        <Button asChild><Link to="/ask-hr/upload">Unggah dokumen</Link></Button>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Card className="py-0">
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Dokumen</TableHead>
                <TableHead>Jenis</TableHead>
                <TableHead>Berlaku</TableHead>
                <TableHead className="text-right">Pasal</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {docs?.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>
                    <Link to={`/ask-hr/upload?id=${d.id}`} className="font-medium hover:underline">{d.title}</Link>
                  </TableCell>
                  <TableCell>{d.doc_type}</TableCell>
                  <TableCell>{d.effective_from || '—'}</TableCell>
                  <TableCell className="text-right">{d.article_count}</TableCell>
                  <TableCell><Badge variant="secondary">{{ draft: 'Draf', active: 'Aktif', archived: 'Nonaktif' }[d.status] ?? d.status}</Badge></TableCell>
                  <TableCell className="text-right">
                    {d.status === 'draft' ? (
                      <Button variant="ghost" size="sm" onClick={() => remove(d)}>Hapus</Button>
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => toggle(d)}>
                        {d.status === 'active' ? 'Arsipkan' : 'Aktifkan'}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {!docs?.length && (
                <TableRow>
                  <TableCell colSpan={6} className="text-muted-foreground">
                    {docs ? 'Belum ada dokumen.' : error ? 'Gagal memuat.' : 'Memuat…'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}