const mongoose = require('mongoose');

let isMongoConnected = false;

/**
 * Connect to MongoDB when a valid MONGO_URI is configured.
 * Falls back cleanly to in-memory storage when no live database URI is provided.
 */
async function connectDB() {
  const uri = process.env.MONGO_URI;
  const isPlaceholder =
    !uri ||
    uri.includes('<username>') ||
    uri.includes('<password>') ||
    uri.trim() === '';

  if (isPlaceholder || process.env.NODE_ENV === 'test') {
    isMongoConnected = false;
    return { connected: false, mode: 'in-memory' };
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000
    });
    isMongoConnected = true;
    console.log('[DB] Connected to MongoDB successfully');
    return { connected: true, mode: 'mongodb' };
  } catch (err) {
    isMongoConnected = false;
    console.warn(`[DB] MongoDB unavailable (${err.message}); using in-memory store`);
    return { connected: false, mode: 'in-memory', error: err.message };
  }
}

function getDBStatus() {
  return {
    connected: isMongoConnected && mongoose.connection.readyState === 1,
    mode: isMongoConnected && mongoose.connection.readyState === 1 ? 'mongodb' : 'in-memory',
    readyState: mongoose.connection.readyState
  };
}

module.exports = { connectDB, getDBStatus };
