const mongoose = require('mongoose');

const READING_TYPES = [
  'fasting',
  'before_breakfast',
  'after_breakfast',
  'before_lunch',
  'after_lunch',
  'before_dinner',
  'after_dinner',
  'bedtime'
];

const glucoseEntrySchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    glucoseValue: {
      type: Number,
      required: [true, 'Glucose value is required'],
      min: [20, 'Glucose value must be at least 20 mg/dL'],
      max: [900, 'Glucose value must not exceed 900 mg/dL']
    },
    unit: {
      type: String,
      enum: ['mg/dL'],
      default: 'mg/dL'
    },
    readingType: {
      type: String,
      enum: READING_TYPES,
      required: [true, 'Reading type is required']
    },
    recordedAt: {
      type: Date,
      required: [true, 'Recorded timestamp is required'],
      index: true
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    },
    symptoms: {
      type: [String],
      default: []
    },
    rangeStatus: {
      type: String,
      enum: ['within_target', 'above_target', 'below_target', 'critical_low', 'critical_high'],
      default: 'within_target'
    }
  },
  {
    timestamps: true
  }
);

glucoseEntrySchema.index({ patientId: 1, recordedAt: -1 });
glucoseEntrySchema.index({ patientId: 1, readingType: 1, recordedAt: -1 });

module.exports = mongoose.model('GlucoseEntry', glucoseEntrySchema);
module.exports.READING_TYPES = READING_TYPES;
