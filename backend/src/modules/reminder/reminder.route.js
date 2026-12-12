import express from 'express';
const router = express.Router();

import reminderController from './reminder.controller.js';
import authToken from '../../shared/middleware/auth.middleware.js';

router.use(authToken);

router.get('/', reminderController.getAll);
router.post('/review', reminderController.markReviewed);
router.post('/supervisor-summary', reminderController.supervisorSummary);

export default router;