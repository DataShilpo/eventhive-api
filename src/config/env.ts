import 'dotenv/config';
import { createEnv } from '../utils/env.js';

const env = createEnv();

export default env;
export const {
  PORT,
  NODE_ENV,
  DATABASE_URL,
  JWT_SECRET,
  JWT_EXPIRES_IN,
} = env;
