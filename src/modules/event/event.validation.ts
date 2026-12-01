import { z } from 'zod';

const dateString = z
  .string()
  .min(1, 'Date is required')
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid date');

export const createEventSchema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
  description: z.string().trim().min(1, 'Description is required'),
  category: z.string().trim().min(1, 'Category is required'),
  date: dateString,
  location: z.string().trim().min(1, 'Location is required'),
  total_seats: z
    .number({ message: 'total_seats must be a number' })
    .int('total_seats must be an integer')
    .positive('total_seats must be greater than 0'),
  price: z
    .number({ message: 'price must be a number' })
    .min(0, 'price must be 0 or greater'),
});

export const updateEventSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required'),
    description: z.string().trim().min(1, 'Description is required'),
    category: z.string().trim().min(1, 'Category is required'),
    date: dateString,
    location: z.string().trim().min(1, 'Location is required'),
    total_seats: z
      .number({ message: 'total_seats must be a number' })
      .int('total_seats must be an integer')
      .positive('total_seats must be greater than 0'),
    price: z.number({ message: 'price must be a number' }).min(0, 'price must be 0 or greater'),
  })
  .strict()
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field is required to update the event',
  });

export const listEventsQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
