const mongoose = require('mongoose');
const logger = require('./logger');

const connectDB = async (uri) => {
  if (!uri) {
    throw new Error('MONGO_URI is not configured');
  }
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
  });
  logger.info(`MongoDB connected: ${conn.connection.host}`);
  return conn;
};

module.exports = connectDB;
