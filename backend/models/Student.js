const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    rollNo: { type: String, required: true, unique: true, trim: true, uppercase: true },
    course: { type: String, required: true, trim: true, maxlength: 100 },
    attendance: { type: Number, required: true, min: 0, max: 100 },
    grades: { type: String, required: true, trim: true, maxlength: 10 },
    email: { type: String, trim: true, lowercase: true, default: '' },
    semester: { type: Number, min: 1, max: 12, default: 4 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Student', studentSchema);
