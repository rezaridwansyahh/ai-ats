import express from 'express';
const router = express.Router();

import PolicyChatController from './policy-chat.controller.js';
import requireAuth from '../../shared/middleware/auth.middleware.js';

router.get('/', requireAuth, PolicyChatController.list);
router.post('/', requireAuth, PolicyChatController.create);

export default router;