const mongoose = require('mongoose');

const bookSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    author: { type: String, required: true, trim: true, maxlength: 100 },
    isbn: { type: String, trim: true, default: '' },
    category: { type: String, trim: true, default: 'Technology' },
    price: { type: Number, required: true, min: 0 },
    stock: { type: Number, default: 10, min: 0 },
    publishedYear: { type: Number, default: 2025 },
    description: { type: String, trim: true, maxlength: 1000, default: '' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Book', bookSchema);
