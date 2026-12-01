const express = require('express');
const { body, validationResult } = require('express-validator');
const { studentsRepo } = require('../utils/dataStore');

const router = express.Router();

const studentValidators = [
  body('name').trim().notEmpty().withMessage('Student name is required').isLength({ max: 100 }),
  body('rollNo').trim().notEmpty().withMessage('Roll No is required').isLength({ max: 40 }),
  body('course').trim().notEmpty().withMessage('Course is required').isLength({ max: 100 }),
  body('attendance')
    .isFloat({ min: 0, max: 100 })
    .withMessage('Attendance must be between 0 and 100')
    .toFloat(),
  body('grades').trim().notEmpty().withMessage('Grades are required').isLength({ max: 10 }),
  body('email').optional({ values: 'falsy' }).isEmail().normalizeEmail(),
  body('semester').optional().isInt({ min: 1, max: 12 }).toInt()
];

router.get('/', async (req, res, next) => {
  try {
    const students = await studentsRepo.list({
      search: req.query.search,
      course: req.query.course
    });
    res.json({ success: true, count: students.length, data: students });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const student = await studentsRepo.findById(req.params.id);
    if (!student) return res.status(404).json({ success: false, error: 'Student not found' });
    res.json({ success: true, data: student });
  } catch (err) {
    next(err);
  }
});

router.post('/', studentValidators, async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const existingRoll = await studentsRepo.findByRollNo(req.body.rollNo);
    if (existingRoll) {
      return res.status(409).json({
        success: false,
        error: `Roll No ${req.body.rollNo.toUpperCase()} already exists`
      });
    }

    const created = await studentsRepo.create({
      name: req.body.name,
      rollNo: req.body.rollNo,
      course: req.body.course,
      attendance: req.body.attendance,
      grades: req.body.grades,
      email: req.body.email || '',
      semester: req.body.semester || 4
    });
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', studentValidators, async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }
    const updated = await studentsRepo.update(req.params.id, {
      name: req.body.name,
      rollNo: req.body.rollNo,
      course: req.body.course,
      attendance: req.body.attendance,
      grades: req.body.grades,
      email: req.body.email || '',
      semester: req.body.semester || 4
    });
    if (!updated) return res.status(404).json({ success: false, error: 'Student not found' });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const removed = await studentsRepo.remove(req.params.id);
    if (!removed) return res.status(404).json({ success: false, error: 'Student not found' });
    res.json({ success: true, message: 'Student record deleted', data: removed });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
