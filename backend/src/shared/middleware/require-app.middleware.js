import jwt from 'jsonwebtoken';
import getDb from '../../config/postgres.js';

// Blocks a whole route group when the caller's company has not been granted
// the app. Mounted in app.js in front of each router, which means it runs
// before the router's own authToken: it reads the token itself and, when
// there is none (public candidate portals) or it is invalid, lets the request
// through so the router keeps its existing behavior (public, or 401/403).
//
// Grants are cached briefly so this does not add a query to every request;
// a revoke takes effect within CACHE_TTL_MS.
const CACHE_TTL_MS = 30 * 1000;
const cache = new Map(); // `${companyId}:${code}` -> { granted, expires }

async function isGranted(companyId, code) {
  const key = `${companyId}:${code}`;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.granted;

  const result = await getDb().query(`
    SELECT 1
    FROM mapping_company_apps ca
    JOIN master_apps a ON a.id = ca.app_id
    WHERE ca.company_id = $1 AND a.code = $2
  `, [companyId, code]);
  const granted = result.rowCount > 0;
  cache.set(key, { granted, expires: Date.now() + CACHE_TTL_MS });
  return granted;
}

// Called after a superadmin changes a grant so the change applies at once
// on this process.
export function clearAppGrantCache(companyId) {
  for (const key of cache.keys()) {
    if (key.startsWith(`${companyId}:`)) cache.delete(key);
  }
}

function readUser(req) {
  if (req.user) return req.user;
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return null;
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return null;
  }
}

export default function requireApp(code) {
  return async (req, res, next) => {
    const user = readUser(req);
    if (!user || user.isSuperAdmin) return next();

    try {
      if (user.company_id && await isGranted(user.company_id, code)) return next();
      return res.status(403).json({
        message: 'Your company does not have access to this app',
        code: 'APP_NOT_GRANTED',
        app: code,
      });
    } catch (err) {
      return res.status(500).json({ message: 'Failed to verify app access' });
    }
  };
}
