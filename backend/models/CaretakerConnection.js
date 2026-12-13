const mongoose = require('mongoose');

const caretakerConnectionSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    caretakerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },
    caretakerEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: ''
    },
    relationship: {
      type: String,
      trim: true,
      maxlength: 60,
      default: 'Family Caretaker'
    },
    inviteCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true
    },
    status: {
      type: String,
      enum: ['pending_caretaker', 'pending_patient_approval', 'active', 'revoked'],
      default: 'pending_caretaker'
    },
    permissions: {
      viewGlucose: { type: Boolean, default: true },
      viewMedications: { type: Boolean, default: true },
      viewDiet: { type: Boolean, default: true },
      viewWater: { type: Boolean, default: true },
      viewReports: { type: Boolean, default: true },
      receiveAlerts: { type: Boolean, default: true }
    },
    invitedAt: {
      type: Date,
      default: Date.now
    },
    acceptedByCaretakerAt: {
      type: Date,
      default: null
    },
    approvedAt: {
      type: Date,
      default: null
    },
    revokedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

caretakerConnectionSchema.index({ patientId: 1, caretakerId: 1 });
caretakerConnectionSchema.index({ caretakerId: 1, status: 1 });

module.exports = mongoose.model('CaretakerConnection', caretakerConnectionSchema);
