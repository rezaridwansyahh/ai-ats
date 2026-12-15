import express from 'express';
const router = express.Router();

import jobController from './job.controller.js';
import authToken from '../../shared/middleware/auth.middleware.js';
import checkPermission from '../../shared/middleware/role.middleware.js';
import upload from '../../shared/middleware/upload.middleware.js';

router.use(authToken);

router.get('/', jobController.getAll);
router.get('/status', jobController.getByStatus);
router.get('/:id', jobController.getById);
router.get('/:id/candidates', jobController.getWithCandidates);

router.post('/', jobController.create);
router.post('/generate', upload.single('file'), jobController.generate);
router.post('/generate-skills', jobController.generateSkills);
router.post('/:id/close', checkPermission('Sourcing', 'Job Management', 'update'), jobController.close);

router.put('/:id', jobController.update);
router.put('/:id/status', jobController.updateStatus);

router.delete('/:id', jobController.delete);

export default router;
