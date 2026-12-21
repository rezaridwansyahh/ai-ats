import getDb from '../../config/postgres.js';

const KEY = 'attendance';

class AttendanceSettingModel {
  async get(companyId) {
    const result = await getDb().query(
      `SELECT value FROM company_setting WHERE company_id = $1 AND key = $2`,
      [companyId, KEY]
    );
    return result.rows[0]?.value ?? {};
  }

  async save(companyId, values) {
    await getDb().query(`
      INSERT INTO company_setting (company_id, key, value)
      VALUES ($1, $2, $3)
      ON CONFLICT (company_id, key) DO UPDATE
      SET value = company_setting.value || EXCLUDED.value, updated_at = NOW()
    `, [companyId, KEY, JSON.stringify(values)]);
  }
}

export default new AttendanceSettingModel();