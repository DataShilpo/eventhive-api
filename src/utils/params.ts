import { z } from 'zod';

export const idParamSchema = z
  .string()
  .trim()
  .regex(/^\d+$/, 'Invalid id parameter')
  .transform((value) => Number(value));
