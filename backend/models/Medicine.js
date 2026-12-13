const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    medicineName: {
      type: String,
      required: [true, 'Medicine name is required'],
      trim: true,
      maxlength: 120
    },
    dosage: {
      type: String,
      required: [true, 'Dosage is required'],
      trim: true,
      maxlength: 80
    },
    medicineType: {
      type: String,
      enum: ['Tablet', 'Insulin', 'Capsule', 'Injection', 'Liquid', 'Other'],
      default: 'Tablet'
    },
    frequency: {
      type: String,
      required: [true, 'Frequency is required'],
      trim: true,
      maxlength: 80
    },
    schedule: {
      type: [String],
      validate: {
        validator: (arr) =>
          Array.isArray(arr) &&
          arr.length > 0 &&
          arr.every((t) => /^([01]\d|2[0-3]):([0-5]\d)$/.test(t)),
        message: 'Schedule must contain valid HH:mm times'
      },
      required: true
    },
    startDate: {
      type: Date,
      required: true
    },
    endDate: {
      type: Date,
      default: null
    },
    instructions: {
      type: String,
      trim: true,
      maxlength: 200,
      default: 'As directed by prescribing doctor'
    },
    prescribingDoctor: {
      type: String,
      trim: true,
      maxlength: 100,
      default: ''
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 400,
      default: ''
    },
    active: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

medicineSchema.index({ patientId: 1, active: 1 });

module.exports = mongoose.model('Medicine', medicineSchema);
