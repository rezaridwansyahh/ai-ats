import express from 'express';
const router = express.Router();

import settingController from './attendance-setting.controller.js';
import authToken from '../../shared/middleware/auth.middleware.js';

router.use(authToken);

router.get('/', settingController.getAll);
router.put('/', settingController.update);

export default router;