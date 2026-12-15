const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const glucoseRoutes = require('./routes/glucoseRoutes');
const medicineRoutes = require('./routes/medicineRoutes');
const medicationLogRoutes = require('./routes/medicationLogRoutes');
const dietRoutes = require('./routes/dietRoutes');
const mealRoutes = require('./routes/mealRoutes');
const waterRoutes = require('./routes/waterRoutes');
const caretakerRoutes = require('./routes/caretakerRoutes');
const reportRoutes = require('./routes/reportRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const aiRoutes = require('./routes/aiRoutes');

function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : true,
      credentials: true
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'DiaCare API',
      timestamp: new Date().toISOString()
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/glucose', glucoseRoutes);
  app.use('/api/medicines', medicineRoutes);
  app.use('/api/medication-logs', medicationLogRoutes);
  app.use('/api/diet', dietRoutes);
  app.use('/api/meals', mealRoutes);
  app.use('/api/water', waterRoutes);
  app.use('/api/caretaker', caretakerRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/appointments', appointmentRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/ai', aiRoutes);

  app.use((req, res) => {
    res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
  });

  app.use((err, req, res, next) => {
    console.error('Unhandled API error:', err);
    res.status(err.status || 500).json({
      error: err.message || 'Internal server error'
    });
  });

  return app;
}

module.exports = { createApp };
