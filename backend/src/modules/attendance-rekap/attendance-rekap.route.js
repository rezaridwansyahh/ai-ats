import express from 'express';
const router = express.Router();

import rekapController from './attendance-rekap.controller.js';
import authToken from '../../shared/middleware/auth.middleware.js';

router.use(authToken);

router.get('/', rekapController.getAll);
router.get('/export', rekapController.exportXlsx); 
router.get('/:nik', rekapController.getByNik);

export default router;