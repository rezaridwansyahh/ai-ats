import { daysBetween, REF_DATE } from '@/components/dashboard/dashboardMetrics.js';

const SAMPLE_CERTS = [
  { nama: 'Lestari Permata', sertifikat: 'Sertifikasi Manajemen SDM', exp: '2026-10-20' },
  { nama: 'Putri Wibowo', sertifikat: 'Sertifikasi Manajemen SDM', exp: '2026-11-30' },
  { nama: 'Ayu Saputra', sertifikat: 'K3 Umum', exp: '2027-01-12' },
];

export const MOCK_CERTS = SAMPLE_CERTS.map((c) => ({ ...c, sisa: daysBetween(REF_DATE, c.exp) }));