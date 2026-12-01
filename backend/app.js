const path = require('path');
const express = require('express');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./config/swagger');
const { getSecurityConfig } = require('./middleware/security');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { connectDB, getDBStatus, isProductionEnv } = require('./config/db');
const { seedMongoIfEmpty } = require('./utils/dataStore');

const crudRoutes = require('./routes/crudRoutes');
const authRoutes = require('./routes/authRoutes');
const bookRoutes = require('./routes/bookRoutes');
const studentRoutes = require('./routes/studentRoutes');
const aiRoutes = require('./routes/aiRoutes');
const healthRoutes = require('./routes/healthRoutes');

const app = express();

// Trust the Vercel / Render reverse proxy hop so X-Forwarded-For and rate limiting work safely
app.set('trust proxy', 1);

const { corsMiddleware, helmetMiddleware, apiLimiter, sanitizeInput } = getSecurityConfig();

// Security & parsing middleware (Project 13)
app.use(helmetMiddleware);
app.use(corsMiddleware);
app.use(express.json({ limit: '6mb' }));
app.use(express.urlencoded({ extended: true, limit: '6mb' }));
app.use(sanitizeInput);
app.use('/api', apiLimiter);

// Lazy serverless DB initialization (for Vercel / cold starts)
let dbInitPromise = null;
async function ensureDatabaseReady() {
  if (process.env.NODE_ENV === 'test' || getDBStatus().connected) {
    return;
  }
  if (!dbInitPromise) {
    dbInitPromise = connectDB()
      .then(async (res) => {
        if (res.connected) {
          await seedMongoIfEmpty();
        }
        return res;
      })
      .finally(() => {
        if (!getDBStatus().connected) {
          dbInitPromise = null;
        }
      });
  }
  await dbInitPromise;
}

app.use('/api', async (_req, _res, next) => {
  await ensureDatabaseReady();
  next();
});

function requireDbInProduction(_req, res, next) {
  if (isProductionEnv() && !getDBStatus().connected) {
    return res.status(503).json({
      success: false,
      error: 'Database service unavailable. Please check MongoDB Atlas connectivity and MONGO_URI.'
    });
  }
  return next();
}

// Swagger / OpenAPI Documentation (Project 6)
// Serve Swagger UI static assets explicitly via require.resolve so Vercel @vercel/node bundles them
const swaggerAssets = {
  '/api-docs/swagger-ui.css': {
    file: require.resolve('swagger-ui-dist/swagger-ui.css'),
    type: 'text/css; charset=utf-8'
  },
  '/api-docs/swagger-ui-bundle.js': {
    file: require.resolve('swagger-ui-dist/swagger-ui-bundle.js'),
    type: 'application/javascript; charset=utf-8'
  },
  '/api-docs/swagger-ui-standalone-preset.js': {
    file: require.resolve('swagger-ui-dist/swagger-ui-standalone-preset.js'),
    type: 'application/javascript; charset=utf-8'
  },
  '/api-docs/favicon-32x32.png': {
    file: require.resolve('swagger-ui-dist/favicon-32x32.png'),
    type: 'image/png'
  },
  '/api-docs/favicon-16x16.png': {
    file: require.resolve('swagger-ui-dist/favicon-16x16.png'),
    type: 'image/png'
  }
};

for (const [routePath, asset] of Object.entries(swaggerAssets)) {
  app.get(routePath, (_req, res) => {
    res.setHeader('Content-Type', asset.type);
    res.sendFile(asset.file);
  });
}

app.get('/api-docs.json', (_req, res) => {
  res.json(swaggerSpec);
});

const swaggerSetupHandler = swaggerUi.setup(swaggerSpec, {
  customSiteTitle: 'Utkarsh Tripathi — REST API Docs'
});

app.get('/api-docs/swagger-ui-init.js', swaggerUi.serve);
app.get('/api-docs', (req, res, next) => {
  if (req.originalUrl.split('?')[0] === '/api-docs') {
    return res.redirect(301, '/api-docs/');
  }
  return swaggerSetupHandler(req, res, next);
});
app.get('/api-docs/', swaggerSetupHandler);

// Serve downloadable Postman Collection from project root (Project 6)
app.get('/postman_collection.json', (_req, res) => {
  res.sendFile(path.resolve(__dirname, '..', 'postman_collection.json'));
});

// API Routes
app.use('/api/crud/items', requireDbInProduction, crudRoutes);
app.use('/api/auth', requireDbInProduction, authRoutes);
app.use('/api/books', requireDbInProduction, bookRoutes);
app.use('/api/students', requireDbInProduction, studentRoutes);
app.use('/api/study', requireDbInProduction);
app.use('/api', aiRoutes);
app.use('/api', healthRoutes);

// Serve Frontend static folder
const frontendDir = path.resolve(__dirname, '..', 'frontend');
app.use(express.static(frontendDir));

app.get('/', (_req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
