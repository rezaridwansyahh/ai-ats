import express from 'express';
const router = express.Router();

import settingController from './setting.controller.js';

router.get('/', settingController.getAll);
router.put('/', settingController.update);

export default router;