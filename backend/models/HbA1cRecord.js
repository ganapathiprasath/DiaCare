const mongoose = require('mongoose');

const hba1cRecordSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    valuePercent: {
      type: Number,
      required: [true, 'HbA1c value is required'],
      min: [3, 'HbA1c value must be at least 3%'],
      max: [20, 'HbA1c value cannot exceed 20%']
    },
    testedAt: {
      type: Date,
      required: [true, 'Test date is required'],
      index: true
    },
    labName: {
      type: String,
      trim: true,
      maxlength: 120,
      default: ''
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 300,
      default: ''
    }
  },
  {
    timestamps: true
  }
);

hba1cRecordSchema.index({ patientId: 1, testedAt: -1 });

module.exports = mongoose.model('HbA1cRecord', hba1cRecordSchema);
