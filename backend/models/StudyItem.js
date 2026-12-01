const mongoose = require('mongoose');

const studyItemSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    subject: { type: String, trim: true, default: 'General' },
    sourceText: { type: String, required: true, maxlength: 12000 },
    summary: { type: String, default: '' },
    quiz: [
      {
        question: String,
        options: [String],
        answerIndex: Number,
        explanation: String
      }
    ]
  },
  { timestamps: true }
);

module.exports = mongoose.model('StudyItem', studyItemSchema);
