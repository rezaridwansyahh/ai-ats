import express from 'express';
const router = express.Router();

import appController from './app.controller.js';
import authToken from '../../shared/middleware/auth.middleware.js';

router.use(authToken);

router.get('/', appController.getAll);
router.get('/me', appController.getMine);

export default router;
