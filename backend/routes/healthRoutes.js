const express = require('express');
const fs = require('fs');
const path = require('path');
const { getDBStatus } = require('../config/db');
const { getGeminiKey, getHfKey } = require('../services/aiService');

const router = express.Router();

// Project 12 & 13: Health-check endpoint
router.get('/health', (_req, res) => {
  const db = getDBStatus();
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const healthy = !isProd || db.connected;
  const mem = process.memoryUsage();
  res.status(healthy ? 200 : 503).json({
    success: healthy,
    status: healthy ? 'healthy' : 'degraded',
    author: 'Utkarsh Tripathi',
    service: 'Full-Stack Web & AI Suite API',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    environment: process.env.NODE_ENV || 'development',
    database: db,
    aiConfigured: {
      gemini: Boolean(getGeminiKey()),
      huggingface: Boolean(getHfKey()),
      imageProvider: process.env.IMAGE_PROVIDER || 'auto'
    },
    memoryMb: {
      rss: Math.round(mem.rss / 1024 / 1024),
      heapUsed: Math.round(mem.heapUsed / 1024 / 1024)
    }
  });
});

// Project 13: Security & Test Coverage Status
router.get('/security-status', (_req, res) => {
  let coverageSummary = null;
  const coveragePath = path.join(__dirname, '..', 'coverage', 'coverage-summary.json');
  if (fs.existsSync(coveragePath)) {
    try {
      coverageSummary = JSON.parse(fs.readFileSync(coveragePath, 'utf8')).total;
    } catch (_err) {
      coverageSummary = null;
    }
  }

  res.status(200).json({
    success: true,
    auditedBy: 'Engineered & Audited by Utkarsh Tripathi',
    controls: {
      helmetHeaders: true,
      corsConfigured: true,
      rateLimiting: '300 requests / 15 min',
      xssSanitization: true,
      noSqlInjectionFilter: true,
      jwtAuth: true,
      bcryptHashing: true
    },
    coverage: coverageSummary
  });
});

module.exports = router;
