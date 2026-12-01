import { login, signup } from './auth.service.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import type { LoginInput, SignupInput } from './auth.validation.js';

export const signupController = asyncHandler(async (req, res) => {
  const input = req.body as SignupInput;
  const { user } = await signup(input);
  res.status(201).json({
    success: true,
    message: 'User registered successfully',
    data: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      created_at: user.created_at.toISOString(),
      updated_at: user.updated_at.toISOString(),
    },
  });
});

export const loginController = asyncHandler(async (req, res) => {
  const input = req.body as LoginInput;
  const result = await login(input);
  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: {
      token: result.token,
      user: result.user,
    },
  });
});
