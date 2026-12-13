const mongoose = require('mongoose');

const patientProfileSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true
    },
    diabetesType: {
      type: String,
      enum: ['Type 1', 'Type 2', 'Gestational', 'Other'],
      required: true,
      default: 'Type 2'
    },
    heightCm: {
      type: Number,
      min: 40,
      max: 260
    },
    weightKg: {
      type: Number,
      min: 10,
      max: 400
    },
    existingConditions: {
      type: [String],
      default: []
    },
    targetRanges: {
      fastingMin: { type: Number, default: 80, min: 40, max: 200 },
      fastingMax: { type: Number, default: 130, min: 70, max: 250 },
      postMealMin: { type: Number, default: 90, min: 50, max: 250 },
      postMealMax: { type: Number, default: 180, min: 90, max: 350 },
      bedtimeMin: { type: Number, default: 90, min: 50, max: 250 },
      bedtimeMax: { type: Number, default: 150, min: 80, max: 300 },
      criticalLow: { type: Number, default: 70, min: 30, max: 90 },
      criticalHigh: { type: Number, default: 250, min: 180, max: 600 }
    },
    clinicianVerifiedTargets: {
      type: Boolean,
      default: false
    },
    dietaryPreferences: {
      dietStyle: {
        type: String,
        enum: ['vegetarian', 'eggetarian', 'non_vegetarian', 'vegan'],
        default: 'vegetarian'
      },
      cuisineFocus: {
        type: String,
        enum: ['south_indian', 'north_indian', 'balanced_indian'],
        default: 'balanced_indian'
      },
      allergies: {
        type: [String],
        default: []
      },
      restrictions: {
        type: [String],
        default: []
      },
      weightGoal: {
        type: String,
        enum: ['maintain', 'lose_weight', 'gain_weight'],
        default: 'maintain'
      },
      clinicianDietaryNotes: {
        type: String,
        trim: true,
        maxlength: 500,
        default: ''
      },
      mealTimes: {
        earlyMorning: { type: String, default: '06:30' },
        breakfast: { type: String, default: '08:00' },
        midMorning: { type: String, default: '11:00' },
        lunch: { type: String, default: '13:00' },
        eveningSnack: { type: String, default: '17:00' },
        dinner: { type: String, default: '20:00' }
      }
    },
    waterTargetMl: {
      type: Number,
      default: 2000,
      min: 500,
      max: 6000
    },
    fluidRestrictionFlag: {
      type: Boolean,
      default: false
    },
    fluidRestrictionNotes: {
      type: String,
      trim: true,
      maxlength: 300,
      default: ''
    },
    primaryDoctor: {
      name: { type: String, trim: true, default: '' },
      hospital: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
      specialization: { type: String, trim: true, default: 'Diabetologist' }
    },
    setupCompleted: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('PatientProfile', patientProfileSchema);
