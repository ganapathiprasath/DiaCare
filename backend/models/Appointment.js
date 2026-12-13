const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    doctorName: {
      type: String,
      required: [true, 'Doctor name is required'],
      trim: true,
      maxlength: 120
    },
    hospital: {
      type: String,
      required: [true, 'Hospital/clinic name is required'],
      trim: true,
      maxlength: 150
    },
    specialization: {
      type: String,
      trim: true,
      maxlength: 100,
      default: 'Diabetologist'
    },
    contactNumber: {
      type: String,
      trim: true,
      maxlength: 30,
      default: ''
    },
    appointmentAt: {
      type: Date,
      required: [true, 'Appointment date and time are required'],
      index: true
    },
    purpose: {
      type: String,
      required: [true, 'Appointment purpose is required'],
      trim: true,
      maxlength: 200
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    },
    status: {
      type: String,
      enum: ['scheduled', 'completed', 'cancelled'],
      default: 'scheduled'
    },
    reminderSent: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

appointmentSchema.index({ patientId: 1, appointmentAt: 1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
