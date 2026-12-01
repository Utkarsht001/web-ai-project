const express = require('express');
const { body, validationResult } = require('express-validator');
const { itemsRepo } = require('../utils/dataStore');

const router = express.Router();

const itemValidators = [
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 140 }),
  body('category')
    .optional()
    .isIn(['Inventory', 'Note', 'Hardware', 'Software', 'Supplies', 'Other']),
  body('quantity').optional().isInt({ min: 0 }).toInt(),
  body('status').optional().isIn(['Available', 'Low Stock', 'Archived', 'Active']),
  body('description').optional().trim().isLength({ max: 1000 })
];

router.get('/', async (req, res, next) => {
  try {
    const items = await itemsRepo.list({
      search: req.query.search,
      category: req.query.category
    });
    res.json({ success: true, count: items.length, data: items });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const item = await itemsRepo.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, error: 'Item not found' });
    res.json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
});

router.post('/', itemValidators, async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }
    const created = await itemsRepo.create({
      title: req.body.title,
      category: req.body.category || 'Inventory',
      quantity: req.body.quantity ?? 1,
      status: req.body.status || 'Available',
      description: req.body.description || ''
    });
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', itemValidators, async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }
    const updated = await itemsRepo.update(req.params.id, {
      title: req.body.title,
      category: req.body.category || 'Inventory',
      quantity: req.body.quantity ?? 1,
      status: req.body.status || 'Available',
      description: req.body.description || ''
    });
    if (!updated) return res.status(404).json({ success: false, error: 'Item not found' });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const removed = await itemsRepo.remove(req.params.id);
    if (!removed) return res.status(404).json({ success: false, error: 'Item not found' });
    res.json({ success: true, message: 'Item deleted', data: removed });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
