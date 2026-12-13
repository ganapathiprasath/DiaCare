const mongoose = require('mongoose');

async function connectDB(uriOverride) {
  const uri = uriOverride || process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      'MONGODB_URI is not defined. Please configure your MongoDB Atlas connection string in backend/.env.'
    );
  }

  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(uri, {
    autoIndex: true,
    serverSelectionTimeoutMS: 10000
  });

  return conn;
}

module.exports = { connectDB };
