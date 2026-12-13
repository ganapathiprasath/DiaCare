const mongoose = require('mongoose');

const medicationLogSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    medicineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: true,
      index: true
    },
    medicineNameSnapshot: {
      type: String,
      required: true
    },
    dosageSnapshot: {
      type: String,
      default: ''
    },
    scheduledDate: {
      type: String, // YYYY-MM-DD in patient local date
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/
    },
    scheduledTime: {
      type: String, // HH:mm
      required: true,
      match: /^([01]\d|2[0-3]):([0-5]\d)$/
    },
    status: {
      type: String,
      enum: ['pending', 'taken', 'skipped', 'missed'],
      default: 'pending'
    },
    actualTakenAt: {
      type: Date,
      default: null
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

medicationLogSchema.index(
  { patientId: 1, medicineId: 1, scheduledDate: 1, scheduledTime: 1 },
  { unique: true }
);
medicationLogSchema.index({ patientId: 1, scheduledDate: -1 });

module.exports = mongoose.model('MedicationLog', medicationLogSchema);
