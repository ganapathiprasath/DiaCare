const mongoose = require('mongoose');

const pushSubscriptionSchema = new mongoose.Schema(
  {
    endpoint: { type: String, required: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true }
    },
    userAgent: { type: String, default: '' },
    subscribedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address']
    },
    mobileNumber: {
      type: String,
      required: [true, 'Mobile number is required'],
      trim: true,
      minlength: 7,
      maxlength: 20
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    role: {
      type: String,
      enum: ['patient', 'caretaker', 'unassigned'],
      default: 'unassigned'
    },
    age: {
      type: Number,
      min: 1,
      max: 120
    },
    dateOfBirth: {
      type: Date
    },
    gender: {
      type: String,
      enum: ['male', 'female', 'other', 'prefer_not_to_say', ''],
      default: ''
    },
    emergencyContact: {
      name: { type: String, trim: true, default: '' },
      relationship: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' }
    },
    timezone: {
      type: String,
      default: 'Asia/Kolkata'
    },
    notificationPreferences: {
      inApp: { type: Boolean, default: true },
      webPush: { type: Boolean, default: true },
      medicineReminders: { type: Boolean, default: true },
      mealReminders: { type: Boolean, default: true },
      waterReminders: { type: Boolean, default: true },
      waterIntervalMinutes: { type: Number, default: 120, min: 30, max: 360 },
      glucoseCheckTimes: {
        type: [String],
        default: ['07:00', '10:30', '14:30', '21:30']
      },
      appointmentReminders: { type: Boolean, default: true }
    },
    pushSubscriptions: {
      type: [pushSubscriptionSchema],
      default: []
    },
    isDemo: {
      type: Boolean,
      default: false
    },
    lastActiveAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

userSchema.index({ role: 1 });

module.exports = mongoose.model('User', userSchema);
