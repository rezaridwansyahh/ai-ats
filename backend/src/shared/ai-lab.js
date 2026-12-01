// Connects AI Lab (People Hub) to Myralix.
// AI Lab keeps its own code and its own database (ai_lab); this file only mounts its routers
// behind Myralix's app check and login.
import authToken from './middleware/auth.middleware.js';
import requireApp from './middleware/require-app.middleware.js';
import getAiLabDb from '../../../ai_lab/backend/src/config/postgres.js';

import employee from '../../../ai_lab/backend/src/modules/employee/employee.route.js';
import employeeImport from '../../../ai_lab/backend/src/modules/employee-import/employee-import.route.js';

// AI Lab's tables have no company_id yet, so every company with access would see the same data.
// Until that is added, set AI_LAB_COMPANY_ID to the one company allowed to use it.
// (Unset = no restriction, fine for local development only.)
function onlyAiLabCompany(req, res, next) {
  const allowed = Number(process.env.AI_LAB_COMPANY_ID);
  if (!allowed || req.user?.isSuperAdmin || Number(req.user?.company_id) === allowed) return next();
  return res.status(403).json({ message: 'This app is not enabled for your company yet', code: 'AI_LAB_COMPANY_ONLY' });
}

// requireApp reads the token itself and runs first; authToken then enforces the login.
const peopleHub = [requireApp('people-hub'), authToken, onlyAiLabCompany];

export default function mountAiLab(api) {
  api.use('/employee', ...peopleHub, employee);
  api.use('/employee-import', ...peopleHub, employeeImport);

  // Shows which database AI Lab is really connected to (expect "ai_lab", not Myralix's database).
  api.get('/ai-lab/health', authToken, async (_req, res) => {
    try {
      const { rows } = await getAiLabDb().query('SELECT current_database() AS db');
      res.json({ ok: true, ...rows[0] });
    } catch (err) {
      res.status(500).json({ ok: false, message: err.message });
    }
  });
}