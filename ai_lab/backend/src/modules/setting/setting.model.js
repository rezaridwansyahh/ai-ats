import getDb from '../../config/postgres.js';

class SettingModel {
  async getAll() {
    const result = await getDb().query(`SELECT key, value FROM hub_setting`);
    return result.rows;
  }

  async saveMany(entries) {
    const client = await getDb().connect();
    try {
      await client.query('BEGIN');
      for (const [key, value] of entries) {
        await client.query(`
          INSERT INTO hub_setting (key, value)
          VALUES ($1, $2)
          ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
        `, [key, JSON.stringify(value)]);
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}

export default new SettingModel();