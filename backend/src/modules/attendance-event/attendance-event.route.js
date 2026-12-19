import express from 'express';
const router = express.Router();

import controller from './attendance-event.controller.js';
import authToken from '../../shared/middleware/auth.middleware.js';

router.use(authToken);

router.post('/events', controller.receive);
router.get('/clock/:nik', controller.getClock);

export default router;