const express = require('express');
const { body, validationResult } = require('express-validator');
const { booksRepo } = require('../utils/dataStore');

const router = express.Router();

const createOrReplaceValidators = [
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 160 }),
  body('author').trim().notEmpty().withMessage('Author is required').isLength({ max: 100 }),
  body('price').isFloat({ min: 0 }).withMessage('Price must be a non-negative number').toFloat(),
  body('stock').optional().isInt({ min: 0 }).toInt(),
  body('publishedYear').optional().isInt({ min: 1450, max: 2100 }).toInt(),
  body('category').optional().trim().isLength({ max: 80 }),
  body('isbn').optional().trim().isLength({ max: 40 }),
  body('description').optional().trim().isLength({ max: 1000 })
];

const patchValidators = [
  body('title').optional().trim().notEmpty().isLength({ max: 160 }),
  body('author').optional().trim().notEmpty().isLength({ max: 100 }),
  body('price').optional().isFloat({ min: 0 }).toFloat(),
  body('stock').optional().isInt({ min: 0 }).toInt(),
  body('publishedYear').optional().isInt({ min: 1450, max: 2100 }).toInt(),
  body('category').optional().trim().isLength({ max: 80 }),
  body('isbn').optional().trim().isLength({ max: 40 }),
  body('description').optional().trim().isLength({ max: 1000 })
];

/**
 * @openapi
 * /api/books:
 *   get:
 *     summary: List all books in the catalog
 *     tags: [Books]
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Filter by title or author
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *         description: Filter by category
 *     responses:
 *       200:
 *         description: Array of catalog books
 */
router.get('/', async (req, res, next) => {
  try {
    const books = await booksRepo.list({
      search: req.query.search,
      category: req.query.category
    });
    res.status(200).json({ success: true, count: books.length, data: books });
  } catch (err) {
    next(err);
  }
});

/**
 * @openapi
 * /api/books/{id}:
 *   get:
 *     summary: Get a single book by ID
 *     tags: [Books]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Book found
 *       404:
 *         description: Book not found
 */
router.get('/:id', async (req, res, next) => {
  try {
    const book = await booksRepo.findById(req.params.id);
    if (!book) return res.status(404).json({ success: false, error: 'Book not found' });
    res.status(200).json({ success: true, data: book });
  } catch (err) {
    next(err);
  }
});

/**
 * @openapi
 * /api/books:
 *   post:
 *     summary: Add a new book to the catalog
 *     tags: [Books]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/BookInput'
 *     responses:
 *       201:
 *         description: Book created successfully
 *       400:
 *         description: Validation failed
 */
router.post('/', createOrReplaceValidators, async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }
    const created = await booksRepo.create({
      title: req.body.title,
      author: req.body.author,
      isbn: req.body.isbn || '',
      category: req.body.category || 'Technology',
      price: req.body.price,
      stock: req.body.stock ?? 10,
      publishedYear: req.body.publishedYear || 2026,
      description: req.body.description || ''
    });
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

/**
 * @openapi
 * /api/books/{id}:
 *   put:
 *     summary: Replace an existing book record
 *     tags: [Books]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/BookInput'
 *     responses:
 *       200:
 *         description: Book replaced
 *       404:
 *         description: Book not found
 */
router.put('/:id', createOrReplaceValidators, async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }
    const replaced = await booksRepo.replace(req.params.id, {
      title: req.body.title,
      author: req.body.author,
      isbn: req.body.isbn || '',
      category: req.body.category || 'Technology',
      price: req.body.price,
      stock: req.body.stock ?? 10,
      publishedYear: req.body.publishedYear || 2026,
      description: req.body.description || ''
    });
    if (!replaced) return res.status(404).json({ success: false, error: 'Book not found' });
    res.status(200).json({ success: true, data: replaced });
  } catch (err) {
    next(err);
  }
});

/**
 * @openapi
 * /api/books/{id}:
 *   patch:
 *     summary: Partially update a book record
 *     tags: [Books]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/BookInput'
 *     responses:
 *       200:
 *         description: Book updated
 *       404:
 *         description: Book not found
 */
router.patch('/:id', patchValidators, async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }
    const allowedFields = [
      'title',
      'author',
      'isbn',
      'category',
      'price',
      'stock',
      'publishedYear',
      'description'
    ];
    const updates = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }
    const updated = await booksRepo.patch(req.params.id, updates);
    if (!updated) return res.status(404).json({ success: false, error: 'Book not found' });
    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

/**
 * @openapi
 * /api/books/{id}:
 *   delete:
 *     summary: Delete a book from the catalog
 *     tags: [Books]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Book deleted
 *       404:
 *         description: Book not found
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const removed = await booksRepo.remove(req.params.id);
    if (!removed) return res.status(404).json({ success: false, error: 'Book not found' });
    res.status(200).json({ success: true, message: 'Book deleted', data: removed });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
