import getDb from '../../config/postgres.js';

class AttendanceRekapModel {
  async getEmployees(companyId, from, to, divisi = null) {
    const result = await getDb().query(`
      SELECT nik, nama, divisi, jabatan, lokasi,
             to_char(tgl_masuk, 'YYYY-MM-DD') AS tgl_masuk,
             CASE WHEN aktif = 'Keluar' THEN to_char(tgl_keluar, 'YYYY-MM-DD') END AS tgl_keluar
      FROM master_employee
      WHERE company_id = $1
        AND nik IS NOT NULL
        AND (tgl_masuk IS NULL OR tgl_masuk <= $3)
        AND (aktif = 'Aktif' OR tgl_keluar >= $2)
        AND ($4::text IS NULL OR divisi = $4)
      ORDER BY nama ASC
    `, [companyId, from, to, divisi]);
    return result.rows;
  }

  async getEmployee(companyId, nik) {
    const result = await getDb().query(`
      SELECT e.nik, e.nama, e.divisi, e.jabatan, e.lokasi,
             to_char(e.tgl_masuk, 'YYYY-MM-DD') AS tgl_masuk,
             CASE WHEN e.aktif = 'Keluar' THEN to_char(e.tgl_keluar, 'YYYY-MM-DD') END AS tgl_keluar,
             b.nama AS atasan_nama
      FROM master_employee e
      LEFT JOIN master_employee b ON b.nik = e.atasan AND b.company_id = e.company_id
      WHERE e.company_id = $1 AND e.nik = $2
    `, [companyId, nik]);
    return result.rows[0];
  }

  async getDays(companyId, from, to, nik = null) {
    const result = await getDb().query(`
      SELECT e.nik,
             to_char(d.tgl, 'YYYY-MM-DD')        AS tgl,
             d.status,
             to_char(d.jam_masuk, 'HH24:MI:SS')  AS jam_masuk,
             to_char(d.jam_pulang, 'HH24:MI:SS') AS jam_pulang
      FROM attendance_day d
      JOIN master_employee e ON e.id = d.employee_id
      WHERE e.company_id = $1 AND e.nik IS NOT NULL
        AND d.tgl BETWEEN $2 AND $3
        AND ($4::text IS NULL OR e.nik = $4)
    `, [companyId, from, to, nik]);
    return result.rows;
  }
}

export default new AttendanceRekapModel();