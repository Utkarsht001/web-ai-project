const dns = require('dns');
const mongoose = require('mongoose');

let isMongoConnected = false;

function isProductionEnv() {
  return process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
}

function sanitizeDbError(err) {
  const raw = err?.message || 'Unknown database connection error';
  return raw.replace(/mongodb(\+srv)?:\/\/[^\s]+/gi, 'mongodb://<redacted>');
}

/**
 * Connect to MongoDB using MONGO_URI.
 * Retries with public DNS if local network blocks +srv DNS queries.
 * In production, never silently switches to in-memory storage when MongoDB fails.
 */
async function connectDB() {
  const uri = process.env.MONGO_URI;
  const isPlaceholder =
    !uri ||
    uri.includes('<username>') ||
    uri.includes('<password>') ||
    uri.trim() === '';

  if (process.env.NODE_ENV === 'test') {
    isMongoConnected = false;
    return { connected: false, mode: 'in-memory' };
  }

  if (isPlaceholder) {
    isMongoConnected = false;
    const msg = 'MONGO_URI is missing or uses placeholder credentials.';
    if (isProductionEnv()) {
      console.error(`[DB] ${msg}`);
      return { connected: false, mode: 'unavailable', error: msg };
    }
    console.warn(`[DB] ${msg} Using local in-memory store.`);
    return { connected: false, mode: 'in-memory', error: msg };
  }

  const mongooseOpts = {
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 8000
  };

  try {
    await mongoose.connect(uri, mongooseOpts);
    isMongoConnected = true;
    console.log('[DB] Connected to MongoDB Atlas successfully');
    return { connected: true, mode: 'mongodb' };
  } catch (err) {
    if (err.message && (err.message.includes('querySrv') || err.message.includes('ECONNREFUSED'))) {
      try {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        await mongoose.connect(uri, mongooseOpts);
        isMongoConnected = true;
        console.log('[DB] Connected to MongoDB Atlas via DNS fallback');
        return { connected: true, mode: 'mongodb' };
      } catch (retryErr) {
        isMongoConnected = false;
        const safeMsg = sanitizeDbError(retryErr);
        if (isProductionEnv()) {
          console.error(`[DB] Production MongoDB connection failed: ${safeMsg}`);
          return { connected: false, mode: 'unavailable', error: safeMsg };
        }
        console.warn(`[DB] MongoDB unavailable (${safeMsg}); using local in-memory store`);
        return { connected: false, mode: 'in-memory', error: safeMsg };
      }
    }

    isMongoConnected = false;
    const safeMsg = sanitizeDbError(err);
    if (isProductionEnv()) {
      console.error(`[DB] Production MongoDB connection failed: ${safeMsg}`);
      return { connected: false, mode: 'unavailable', error: safeMsg };
    }
    console.warn(`[DB] MongoDB unavailable (${safeMsg}); using local in-memory store`);
    return { connected: false, mode: 'in-memory', error: safeMsg };
  }
}

function getDBStatus() {
  const connected = isMongoConnected && mongoose.connection.readyState === 1;
  if (connected) {
    return {
      connected: true,
      mode: 'mongodb',
      readyState: mongoose.connection.readyState
    };
  }
  return {
    connected: false,
    mode: isProductionEnv() ? 'unavailable' : 'in-memory',
    readyState: mongoose.connection.readyState
  };
}

module.exports = { connectDB, getDBStatus, isProductionEnv };
