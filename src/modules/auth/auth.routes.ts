import { Router } from 'express';
import { loginController, signupController } from './auth.controller.js';
import { validateBody } from '../../middleware/validate.middleware.js';
import { loginSchema, signupSchema } from './auth.validation.js';

const router = Router();

// POST /api/v1/auth/signup - public
router.post('/signup', validateBody(signupSchema), signupController);

// POST /api/v1/auth/login - public
router.post('/login', validateBody(loginSchema), loginController);

export default router;
