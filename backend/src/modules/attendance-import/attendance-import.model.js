import getDb from '../../config/postgres.js';

class AttendanceImportModel {
  async transaction(fn) {
    const client = await getDb().connect();
    try {
      await client.query('BEGIN');
      const out = await fn(client);
      await client.query('COMMIT');
      return out;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async getEmployees(companyId, db = getDb()) {
    const result = await db.query(`
      SELECT nik, nama
      FROM master_employee
      WHERE company_id = $1 AND nik IS NOT NULL
      ORDER BY id ASC
    `, [companyId]);
    return result.rows;
  }

  async getPinMap(companyId, db = getDb()) {
    const result = await db.query(`
      SELECT p.pin, e.nik
      FROM pin_mapping p
      JOIN master_employee e ON e.id = p.employee_id
      WHERE p.company_id = $1 AND e.nik IS NOT NULL
    `, [companyId]);
    return new Map(result.rows.map((r) => [r.pin, r.nik]));
  }

  async getDays(db = getDb(), companyId, from, to) {
    const result = await db.query(`
      SELECT e.nik,
             to_char(d.tgl, 'YYYY-MM-DD')        AS tgl,
             d.status,
             to_char(d.jam_masuk, 'HH24:MI:SS')  AS jam_masuk,
             to_char(d.jam_pulang, 'HH24:MI:SS') AS jam_pulang,
             d.ket, d.source, d.import_id
      FROM attendance_day d
      JOIN master_employee e ON e.id = d.employee_id
      WHERE e.company_id = $1 AND e.nik IS NOT NULL AND d.tgl BETWEEN $2 AND $3
    `, [companyId, from, to]);
    return result.rows;
  }

  async getSavedMappings(companyId, db = getDb()) {
    const result = await db.query(`
      SELECT mapping
      FROM attendance_import
      WHERE company_id = $1 AND mapping IS NOT NULL
      ORDER BY id DESC
      LIMIT 20
    `, [companyId]);
    return result.rows.map((r) => r.mapping);
  }

  async createImport(db, companyId, fileName, mapping, undo) {
    const result = await db.query(`
      INSERT INTO attendance_import (company_id, file_name, mapping, undo)
      VALUES ($1, $2, $3, $4)
      RETURNING id
    `, [companyId, fileName, JSON.stringify(mapping), JSON.stringify(undo)]);
    return result.rows[0].id;
  }

  async savePin(db, companyId, pin, nik) {
    await db.query(`
      INSERT INTO pin_mapping (company_id, pin, employee_id)
      SELECT $1::integer, $2::varchar, e.id
      FROM master_employee e
      WHERE e.company_id = $1 AND e.nik = $3
      ON CONFLICT (company_id, pin) DO UPDATE SET employee_id = EXCLUDED.employee_id
    `, [companyId, pin, nik]);
  }

  async upsertDay(db, companyId, d, importId) {
    await db.query(`
      INSERT INTO attendance_day (employee_id, tgl, status, jam_masuk, jam_pulang, source, import_id)
      SELECT e.id, $3::date, 'Hadir'::varchar, $4::time, $5::time, 'mesin'::varchar, $6::integer
      FROM master_employee e
      WHERE e.company_id = $1 AND e.nik = $2
      ON CONFLICT (employee_id, tgl) DO UPDATE
      SET status = 'Hadir', jam_masuk = EXCLUDED.jam_masuk, jam_pulang = EXCLUDED.jam_pulang,
          ket = NULL, source = 'mesin', import_id = EXCLUDED.import_id, updated_at = NOW()
    `, [companyId, d.nik, d.tgl, d.jam_masuk, d.jam_pulang, importId]);
  }

  async upsertRekapDay(db, companyId, d, importId) {
    await db.query(`
      INSERT INTO attendance_day (employee_id, tgl, status, jam_masuk, jam_pulang, ket, source, import_id)
      SELECT e.id, $3::date, $4::varchar, $5::time, $6::time, $7::varchar, 'hr'::varchar, $8::integer
      FROM master_employee e
      WHERE e.company_id = $1 AND e.nik = $2
      ON CONFLICT (employee_id, tgl) DO UPDATE
      SET status = EXCLUDED.status, jam_masuk = EXCLUDED.jam_masuk, jam_pulang = EXCLUDED.jam_pulang,
          ket = EXCLUDED.ket, source = 'hr', import_id = EXCLUDED.import_id, updated_at = NOW()
    `, [companyId, d.nik, d.tgl, d.status, d.jam_masuk, d.jam_pulang, d.ket, importId]);
  }

  async getImport(id, companyId) {
    const result = await getDb().query(`
      SELECT id, undo, undone_at,
             created_at < NOW() - INTERVAL '24 hours' AS expired
      FROM attendance_import
      WHERE id = $1 AND company_id = $2
    `, [id, companyId]);
    return result.rows[0];
  }

  async deleteDay(db, companyId, nik, tgl, importId) {
    const result = await db.query(`
      DELETE FROM attendance_day d
      USING master_employee e
      WHERE e.id = d.employee_id AND e.company_id = $1 AND e.nik = $2
        AND d.tgl = $3 AND d.import_id = $4
    `, [companyId, nik, tgl, importId]);
    return result.rowCount;
  }

  async restoreDay(db, companyId, nik, tgl, importId, old) {
    const result = await db.query(`
      UPDATE attendance_day d
      SET status = $5, jam_masuk = $6, jam_pulang = $7, ket = $8, source = $9, import_id = $10, updated_at = NOW()
      FROM master_employee e
      WHERE e.id = d.employee_id AND e.company_id = $1 AND e.nik = $2
        AND d.tgl = $3 AND d.import_id = $4
    `, [companyId, nik, tgl, importId, old.status, old.jam_masuk, old.jam_pulang, old.ket, old.source, old.import_id]);
    return result.rowCount;
  }

  async markUndone(db, id) {
    await db.query(`UPDATE attendance_import SET undone_at = NOW() WHERE id = $1`, [id]);
  }
}

export default new AttendanceImportModel();