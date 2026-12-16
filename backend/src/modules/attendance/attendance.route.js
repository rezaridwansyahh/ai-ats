import express from 'express';
const router = express.Router();

import controller from './attendance.controller.js';
import authToken from '../../shared/middleware/auth.middleware.js';

router.use(authToken);

router.get('/home', controller.home);
router.get('/dashboard', controller.dashboard);
router.get('/recap', controller.recap);

export default router;