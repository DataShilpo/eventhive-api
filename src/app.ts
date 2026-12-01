import express from 'express';
import authRoutes from './modules/auth/auth.routes.js';
import eventRoutes from './modules/event/event.routes.js';
import bookingRoutes from './modules/booking/booking.routes.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', (_req, res) => {
  res.status(200).json({ success: true, message: 'EventHive API is healthy', data: null });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/events', eventRoutes);
app.use('/api/v1/bookings', bookingRoutes);

// 404 for unknown routes
app.use(notFoundHandler);

// centralized error handler (must stay last, 4-arg signature)
app.use(errorHandler);

export default app;
