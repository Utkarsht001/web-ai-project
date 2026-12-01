const express = require('express');
const { body, validationResult } = require('express-validator');
const { usersRepo } = require('../utils/dataStore');
const { protect, authorize, signToken } = require('../middleware/auth');

const router = express.Router();

router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('Name is required').isLength({ min: 2, max: 80 }),
    body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters'),
    body('role').optional().isIn(['user', 'admin'])
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }

      const existing = await usersRepo.findByEmail(req.body.email);
      if (existing) {
        return res.status(409).json({ success: false, error: 'Email is already registered' });
      }

      const user = await usersRepo.create({
        name: req.body.name,
        email: req.body.email,
        password: req.body.password,
        role: req.body.role === 'admin' ? 'admin' : 'user',
        bio: req.body.bio,
        studyGoal: req.body.studyGoal
      });

      const token = signToken(user);
      res.status(201).json({
        success: true,
        message: 'Registration successful',
        token,
        user
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/login',
  [
    body('email').trim().isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }

      const userDoc = await usersRepo.findByEmail(req.body.email);
      if (!userDoc) {
        return res.status(401).json({ success: false, error: 'Invalid email or password' });
      }

      const valid = await usersRepo.verifyPassword(userDoc, req.body.password);
      if (!valid) {
        return res.status(401).json({ success: false, error: 'Invalid email or password' });
      }

      const plainUser = userDoc.toObject ? userDoc.toObject() : { ...userDoc };
      delete plainUser.password;

      const token = signToken(plainUser);
      res.json({
        success: true,
        message: 'Login successful',
        token,
        user: plainUser
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/logout', (_req, res) => {
  res.json({
    success: true,
    message: 'Logged out successfully. Discard JWT on client.'
  });
});

router.get('/me', protect, (req, res) => {
  res.json({
    success: true,
    user: req.user,
    dashboardBanner: 'Auth System by Utkarsh Tripathi'
  });
});

router.put(
  '/profile',
  protect,
  [
    body('name').optional().trim().isLength({ min: 2, max: 80 }),
    body('bio').optional().trim().isLength({ max: 300 }),
    body('studyGoal').optional().trim().isLength({ max: 200 })
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }

      const updates = {};
      if (req.body.name) updates.name = req.body.name;
      if (req.body.bio !== undefined) updates.bio = req.body.bio;
      if (req.body.studyGoal !== undefined) updates.studyGoal = req.body.studyGoal;

      const updated = await usersRepo.updateProfile(req.user._id, updates);
      res.json({ success: true, user: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/admin/users', protect, authorize('admin'), async (_req, res, next) => {
  try {
    const users = await usersRepo.listAll();
    res.json({ success: true, count: users.length, data: users });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
