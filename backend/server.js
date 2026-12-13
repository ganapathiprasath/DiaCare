require('dotenv').config();
const { connectDB } = require('./config/db');
const { createApp } = require('./app');
const { startReminderScheduler } = require('./services/reminderScheduler');

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    let dbUri = process.env.MONGODB_URI;

    // Only allow explicit local demo/dev fallback if MONGODB_URI is not set and USE_IN_MEMORY_DB=true
    if (!dbUri && process.env.USE_IN_MEMORY_DB === 'true') {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      const memServer = await MongoMemoryServer.create();
      dbUri = memServer.getUri();
      console.log('Started local in-memory MongoDB instance for development testing.');
    }

    await connectDB(dbUri);
    console.log('Connected to MongoDB successfully.');

    const app = createApp();
    startReminderScheduler();

    app.listen(PORT, () => {
      console.log(`DiaCare backend server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start DiaCare server:', err.message);
    process.exit(1);
  }
}

startServer();
