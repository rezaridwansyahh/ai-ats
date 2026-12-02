import express from 'express';
const router = express.Router();

import reminderController from './reminder.controller.js';

router.get('/', reminderController.getAll);
router.post('/review', reminderController.markReviewed);
router.post('/supervisor-summary', reminderController.supervisorSummary);

export default router;