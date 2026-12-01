const express = require('express');
const multer = require('multer');
const { body, validationResult } = require('express-validator');
const {
  generateText,
  campusChat,
  generateMarketingContent,
  generateImageFromPrompt,
  captionImage,
  summarizeAndQuiz
} = require('../services/aiService');
const { protect } = require('../middleware/auth');
const { studyRepo } = require('../utils/dataStore');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

// Project 8 & 12: AI Text Generation Proxy
router.post(
  '/ai/text',
  [
    body('prompt').trim().notEmpty().withMessage('Prompt is required').isLength({ max: 4000 }),
    body('tone').optional().trim().isLength({ max: 40 }),
    body('length').optional().isIn(['Short', 'Medium', 'Long'])
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }
      const result = await generateText({
        prompt: req.body.prompt,
        tone: req.body.tone || 'Professional',
        length: req.body.length || 'Medium'
      });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

// Project 9: Campus Helpdesk Chatbot
router.post(
  '/chatbot/message',
  [
    body('message').trim().notEmpty().withMessage('Message is required').isLength({ max: 2000 }),
    body('history').optional().isArray()
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }
      const result = await campusChat({
        message: req.body.message,
        history: req.body.history || []
      });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

// Project 10: ContentCraft AI
router.post(
  '/content/generate',
  [
    body('type').optional().isIn(['blog', 'email', 'social']),
    body('topic').trim().notEmpty().withMessage('Topic is required').isLength({ max: 300 }),
    body('audience').optional().trim().isLength({ max: 200 }),
    body('tone').optional().trim().isLength({ max: 60 }),
    body('keywords').optional().trim().isLength({ max: 300 })
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }
      const result = await generateMarketingContent({
        type: req.body.type || 'blog',
        topic: req.body.topic,
        audience: req.body.audience || 'General Audience',
        tone: req.body.tone || 'Engaging',
        keywords: req.body.keywords || ''
      });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

// Project 11: VisionAI Studio — Mode 1: Text-to-Image
router.post(
  '/vision/generate-image',
  [
    body('prompt').trim().notEmpty().withMessage('Image prompt is required').isLength({ max: 500 }),
    body('skipCache').optional().isBoolean()
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }
      const result = await generateImageFromPrompt(req.body.prompt, {
        skipCache: Boolean(req.body.skipCache)
      });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

// Project 11: VisionAI Studio — Mode 2: Image Upload & Captioning
router.post('/vision/caption', upload.single('image'), async (req, res, next) => {
  try {
    let base64Data = '';
    let mimeType = 'image/png';
    let fileName = 'uploaded-image.png';

    if (req.file) {
      base64Data = req.file.buffer.toString('base64');
      mimeType = req.file.mimetype;
      fileName = req.file.originalname;
    } else if (req.body.imageBase64) {
      base64Data = String(req.body.imageBase64).replace(/^data:image\/\w+;base64,/, '');
      mimeType = req.body.mimeType || 'image/png';
      fileName = req.body.fileName || 'uploaded-image.png';
    } else {
      return res.status(400).json({
        success: false,
        error: 'Please upload an image file or provide base64 image data.'
      });
    }

    const result = await captionImage({ base64Data, mimeType, fileName });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// Project 14: Capstone Study Companion — Protected History + AI Summarizer & Quiz
router.get('/study/history', protect, async (req, res, next) => {
  try {
    const items = await studyRepo.listByUser(req.user._id);
    res.json({ success: true, count: items.length, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/study/generate',
  protect,
  [
    body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 160 }),
    body('subject').optional().trim().isLength({ max: 80 }),
    body('sourceText')
      .trim()
      .isLength({ min: 20, max: 12000 })
      .withMessage('Study notes must be at least 20 characters')
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }
      const aiResult = await summarizeAndQuiz({
        title: req.body.title,
        subject: req.body.subject || 'General',
        sourceText: req.body.sourceText
      });
      const saved = await studyRepo.create({
        userId: req.user._id,
        title: req.body.title,
        subject: req.body.subject || 'General',
        sourceText: req.body.sourceText,
        summary: aiResult.summary,
        quiz: aiResult.quiz
      });
      res.status(201).json({
        success: true,
        provider: aiResult.provider,
        data: saved
      });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/study/history/:id', protect, async (req, res, next) => {
  try {
    const removed = await studyRepo.remove(req.params.id, req.user._id);
    if (!removed) {
      return res.status(404).json({ success: false, error: 'Study item not found' });
    }
    res.json({ success: true, message: 'Study item deleted', data: removed });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
