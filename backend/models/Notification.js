const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    type: {
      type: String,
      enum: [
        'medicine_due',
        'medicine_missed',
        'glucose_alert',
        'glucose_missing',
        'glucose_reminder',
        'meal_reminder',
        'water_reminder',
        'appointment_reminder',
        'caretaker_invite',
        'help_request',
        'daily_report'
      ],
      required: true
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500
    },
    severity: {
      type: String,
      enum: ['info', 'warning', 'urgent'],
      default: 'info'
    },
    dedupeKey: {
      type: String,
      unique: true,
      sparse: true
    },
    deliveryChannel: {
      type: String,
      enum: ['in_app', 'web_push', 'both'],
      default: 'both'
    },
    pushDelivered: {
      type: Boolean,
      default: false
    },
    read: {
      type: Boolean,
      default: false
    },
    readAt: {
      type: Date,
      default: null
    },
    actionUrl: {
      type: String,
      default: '/dashboard'
    }
  },
  {
    timestamps: true
  }
);

notificationSchema.index({ recipientId: 1, read: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
