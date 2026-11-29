import express from 'express';
const router = express.Router();

import changelogController from './changelog.controller.js';
import authToken from '../../shared/middleware/auth.middleware.js';
import attachRoleFlags, { requireSuperAdmin } from '../../shared/middleware/role-superadmin.middleware.js';

// Codebase history of the deployed build — platform admins only.
router.use(authToken, attachRoleFlags, requireSuperAdmin);

router.get('/version', changelogController.getVersion);
router.get('/releases', changelogController.getReleases);
router.get('/commits', changelogController.getCommits);

export default router;
