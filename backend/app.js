const path = require('path');
const express = require('express');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./config/swagger');
const { getSecurityConfig } = require('./middleware/security');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { connectDB, getDBStatus } = require('./config/db');
const { seedMongoIfEmpty } = require('./utils/dataStore');

const crudRoutes = require('./routes/crudRoutes');
const authRoutes = require('./routes/authRoutes');
const bookRoutes = require('./routes/bookRoutes');
const studentRoutes = require('./routes/studentRoutes');
const aiRoutes = require('./routes/aiRoutes');
const healthRoutes = require('./routes/healthRoutes');

const app = express();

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
app.use('/api', async (_req, _res, next) => {
  if (process.env.NODE_ENV !== 'test' && !getDBStatus().connected) {
    if (!dbInitPromise) {
      dbInitPromise = connectDB()
        .then((res) => (res.connected ? seedMongoIfEmpty() : null))
        .catch(() => null);
    }
    await dbInitPromise;
  }
  next();
});

// Swagger / OpenAPI Documentation (Project 6)
app.get('/api-docs.json', (_req, res) => {
  res.json(swaggerSpec);
});
app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    customSiteTitle: 'Utkarsh Tripathi — REST API Docs'
  })
);

// Serve downloadable Postman Collection from project root (Project 6)
app.get('/postman_collection.json', (_req, res) => {
  res.sendFile(path.resolve(__dirname, '..', 'postman_collection.json'));
});

// API Routes
app.use('/api/crud/items', crudRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/books', bookRoutes);
app.use('/api/students', studentRoutes);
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
