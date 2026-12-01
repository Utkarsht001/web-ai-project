const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    category: {
      type: String,
      enum: ['Inventory', 'Note', 'Hardware', 'Software', 'Supplies', 'Other'],
      default: 'Inventory'
    },
    quantity: { type: Number, default: 1, min: 0 },
    status: {
      type: String,
      enum: ['Available', 'Low Stock', 'Archived', 'Active'],
      default: 'Available'
    },
    description: { type: String, trim: true, maxlength: 1000, default: '' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Item', itemSchema);
