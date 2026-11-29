import getDb from '../../config/postgres.js';

// A module belongs to an app (master_modules.app_id); NULL means shared.
// A permission row only counts when its module's app is granted to the
// company that owns the role. Expects aliases `rp` (mapping_roles_permissions)
// and `mo` (master_modules) in the surrounding query.
export const APP_GRANTED_FOR_ROLE_SQL = `
  (mo.app_id IS NULL OR EXISTS (
    SELECT 1
    FROM mapping_company_apps ca
    JOIN master_roles r ON r.id = rp.role_id
    WHERE ca.app_id = mo.app_id AND ca.company_id = r.company_id
  ))`;

class AppModel {
  async findAll() {
    const result = await getDb().query(`SELECT * FROM master_apps ORDER BY sort_order, id`);
    return result.rows;
  }

  async findById(id) {
    const result = await getDb().query(`SELECT * FROM master_apps WHERE id = $1`, [id]);
    return result.rows[0];
  }

  // Every app with two flags for one user:
  //   granted    — the user's company owns the app
  //   accessible — granted AND one of the user's roles has a permission on
  //                one of the app's modules
  async findForUser(companyId, roleIds) {
    const result = await getDb().query(`
      SELECT
        a.*,
        (ca.id IS NOT NULL) AS granted,
        (ca.id IS NOT NULL AND EXISTS (
          SELECT 1
          FROM mapping_roles_permissions rp
          JOIN global_permissions p     ON p.id = rp.permission_id
          JOIN mapping_modules_menus mm ON mm.id = p.module_menu_id
          JOIN master_modules mo        ON mo.id = mm.module_id
          WHERE rp.role_id = ANY($2::int[]) AND mo.app_id = a.id
        )) AS accessible
      FROM master_apps a
      LEFT JOIN mapping_company_apps ca ON ca.app_id = a.id AND ca.company_id = $1
      ORDER BY a.sort_order, a.id
    `, [companyId, roleIds]);
    return result.rows;
  }

  // Superadmin view of one company: every app plus its grant metadata.
  async findForCompany(companyId) {
    const result = await getDb().query(`
      SELECT
        a.*,
        (ca.id IS NOT NULL) AS granted,
        ca.granted_at,
        ca.granted_by,
        u.username AS granted_by_username
      FROM master_apps a
      LEFT JOIN mapping_company_apps ca ON ca.app_id = a.id AND ca.company_id = $1
      LEFT JOIN master_users u ON u.id = ca.granted_by
      ORDER BY a.sort_order, a.id
    `, [companyId]);
    return result.rows;
  }

  // Granted app codes per company, for the superadmin companies list.
  async findGrantedCodesByCompany() {
    const result = await getDb().query(`
      SELECT ca.company_id, array_agg(a.code ORDER BY a.sort_order) AS app_codes
      FROM mapping_company_apps ca
      JOIN master_apps a ON a.id = ca.app_id
      GROUP BY ca.company_id
    `);
    return result.rows;
  }

  async grant(companyId, appId, grantedBy) {
    await getDb().query(`
      INSERT INTO mapping_company_apps (company_id, app_id, granted_by)
      VALUES ($1, $2, $3)
      ON CONFLICT (company_id, app_id) DO NOTHING
    `, [companyId, appId, grantedBy ?? null]);
  }

  async revoke(companyId, appId) {
    await getDb().query(
      `DELETE FROM mapping_company_apps WHERE company_id = $1 AND app_id = $2`,
      [companyId, appId]
    );
  }

  async grantByCode(companyId, code, grantedBy) {
    await getDb().query(`
      INSERT INTO mapping_company_apps (company_id, app_id, granted_by)
      SELECT $1, id, $3 FROM master_apps WHERE code = $2
      ON CONFLICT (company_id, app_id) DO NOTHING
    `, [companyId, code, grantedBy ?? null]);
  }
}

export default new AppModel();
