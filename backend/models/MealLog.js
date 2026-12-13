const mongoose = require('mongoose');

const mealLogSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    dietPlanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DietPlan',
      default: null
    },
    date: {
      type: String, // YYYY-MM-DD
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/
    },
    slot: {
      type: String,
      enum: ['early_morning', 'breakfast', 'mid_morning', 'lunch', 'evening_snack', 'dinner'],
      required: true
    },
    mealTitle: {
      type: String,
      required: true,
      trim: true
    },
    foods: {
      type: [String],
      default: []
    },
    nutrition: {
      calories: { type: Number, default: 0 },
      carbsG: { type: Number, default: 0 },
      proteinG: { type: Number, default: 0 },
      fibreG: { type: Number, default: 0 }
    },
    completedAt: {
      type: Date,
      default: Date.now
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

mealLogSchema.index({ patientId: 1, date: -1 });

module.exports = mongoose.model('MealLog', mealLogSchema);
