import express from 'express';
const router = express.Router();

import authController from './auth.controller.js';
import requireRecaptcha from '../../shared/middleware/recaptcha.middleware.js';

router.get('/recaptcha-config', authController.getRecaptchaConfig);
router.post('/login', requireRecaptcha, authController.login);
router.post('/register', requireRecaptcha, authController.register);

export default router;