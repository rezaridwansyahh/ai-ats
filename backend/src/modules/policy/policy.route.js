import express from 'express';
const router = express.Router();

import PolicyController from './policy.controller.js';
import upload from '../../shared/middleware/policy.middleware.js';
import requireAuth from '../../shared/middleware/auth.middleware.js';

router.post('/', requireAuth, upload, PolicyController.upload);
router.get('/', requireAuth, PolicyController.list);
router.get('/:id', requireAuth, PolicyController.get);
router.put('/:id', requireAuth, PolicyController.update);

router.post('/:id/publish', requireAuth, PolicyController.publish);
router.post('/:id/archive', requireAuth, PolicyController.archive);

router.delete('/:id', requireAuth, PolicyController.remove);

export default router;