import getDb from '../../config/postgres.js';

const COLS = `id, title, doc_type, effective_from::text AS effective_from, status, file, created_at`;

class PolicyModel {
  async create({ company_id, title, doc_type, effective_from, file, articles }) {
    const { rows } = await getDb().query(
      `WITH d AS (
         INSERT INTO policy_document (company_id, title, doc_type, effective_from, file)
         VALUES ($1, $2, $3, $4, $5) RETURNING *
       ), a AS (
         INSERT INTO policy_article (document_id, seq, content)
         SELECT d.id, t.seq, t.content
         FROM d, unnest($6::text[]) WITH ORDINALITY AS t(content, seq)
       )
       SELECT id FROM d`,
      [company_id, title, doc_type, effective_from, file, articles]
    );
    return rows[0].id;
  }

  async list(company_id) {
    const { rows } = await getDb().query(
      `SELECT ${COLS},
              (SELECT COUNT(*)::int FROM policy_article a WHERE a.document_id = d.id) AS article_count
       FROM policy_document d WHERE company_id = $1 ORDER BY created_at DESC`,
      [company_id]
    );
    return rows;
  }

  async getById(id, company_id) {
    const { rows } = await getDb().query(
      `SELECT ${COLS} FROM policy_document WHERE id = $1 AND company_id = $2`,
      [id, company_id]
    );
    return rows[0] || null;
  }

  async getArticles(document_id) {
    const { rows } = await getDb().query(
      'SELECT seq, content FROM policy_article WHERE document_id = $1 ORDER BY seq',
      [document_id]
    );
    return rows;
  }

   async updateDraft(id, company_id, { title, doc_type, effective_from, articles }) {
    const { rowCount } = await getDb().query(
      `WITH d AS (
         UPDATE policy_document SET title = $3, doc_type = $4, effective_from = $5
         WHERE id = $1 AND company_id = $2 AND status = 'draft' RETURNING id
       ), del AS (
         DELETE FROM policy_article WHERE document_id IN (SELECT id FROM d)
         RETURNING 1
       ), ins AS (
         INSERT INTO policy_article (document_id, seq, content)
         SELECT d.id, t.seq, t.content
         FROM d, unnest($6::text[]) WITH ORDINALITY AS t(content, seq)
         WHERE (SELECT COUNT(*) FROM del) >= 0
       )
       SELECT id FROM d`,
      [id, company_id, title, doc_type, effective_from, articles]
    );
    return rowCount > 0;
  }

  async setStatus(id, company_id, status) {
    await getDb().query(
      'UPDATE policy_document SET status = $3 WHERE id = $1 AND company_id = $2',
      [id, company_id, status]
    );
  }

  async deleteDraft(id, company_id) {
    await getDb().query(
      `DELETE FROM policy_document WHERE id = $1 AND company_id = $2 AND status = 'draft'`,
      [id, company_id]
    );
  }
}

export default new PolicyModel();