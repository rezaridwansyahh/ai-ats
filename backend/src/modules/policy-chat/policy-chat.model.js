import getDb from '../../config/postgres.js';

class PolicyChatModel {
  async list(user_id, company_id) {
    const { rows } = await getDb().query(
      `SELECT id, role, content, sources, created_at FROM policy_chat_message
       WHERE user_id = $1 AND company_id = $2 ORDER BY id`,
      [user_id, company_id]
    );
    return rows;
  }

  async countToday(user_id) {
    const { rows } = await getDb().query(
      `SELECT COUNT(*)::int AS total FROM policy_chat_message
       WHERE user_id = $1 AND role = 'user' AND created_at >= CURRENT_DATE`,
      [user_id]
    );
    return rows[0].total;
  }

  async getActiveDocuments(company_id) {
    const { rows } = await getDb().query(
      `SELECT id, title FROM policy_document
       WHERE company_id = $1 AND status = 'active'
         AND (effective_from IS NULL OR effective_from <= CURRENT_DATE)`,
      [company_id]
    );
    return rows;
  }

  async saveExchange({ company_id, user_id, question, answer, sources }) {
    const { rows } = await getDb().query(
      `INSERT INTO policy_chat_message (company_id, user_id, role, content, sources)
       VALUES ($1, $2, 'user', $3, NULL), ($1, $2, 'assistant', $4, $5)
       RETURNING id, role, content, sources, created_at`,
      [company_id, user_id, question, answer, sources.length ? JSON.stringify(sources) : null]
    );
    return rows;
  }
}

export default new PolicyChatModel();