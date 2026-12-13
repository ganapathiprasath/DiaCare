const mongoose = require('mongoose');

const mealItemSchema = new mongoose.Schema(
  {
    slot: {
      type: String,
      enum: ['early_morning', 'breakfast', 'mid_morning', 'lunch', 'evening_snack', 'dinner'],
      required: true
    },
    mealId: {
      type: String,
      required: true
    },
    title: {
      type: String,
      required: true
    },
    foods: {
      type: [String],
      default: []
    },
    portionGuidance: {
      type: String,
      default: ''
    },
    nutrition: {
      calories: { type: Number, default: 0 },
      carbsG: { type: Number, default: 0 },
      proteinG: { type: Number, default: 0 },
      fibreG: { type: Number, default: 0 }
    },
    whyThisFood: {
      type: String,
      default: ''
    },
    alternatives: {
      type: [
        {
          mealId: String,
          title: String,
          foods: [String],
          portionGuidance: String,
          whyThisFood: String,
          nutrition: {
            calories: Number,
            carbsG: Number,
            proteinG: Number,
            fibreG: Number
          }
        }
      ],
      default: []
    },
    completed: {
      type: Boolean,
      default: false
    },
    completedAt: {
      type: Date,
      default: null
    }
  },
  { _id: false }
);

const dietPlanSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    date: {
      type: String, // YYYY-MM-DD
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/
    },
    meals: {
      type: [mealItemSchema],
      default: []
    },
    engineMode: {
      type: String,
      enum: ['rule_based', 'ai_assisted'],
      default: 'rule_based'
    },
    safetyNotice: {
      type: String,
      default:
        'General diabetes-conscious food guidance based on your recorded profile. Not a medical prescription; consult your clinician or dietitian for personalized medical nutrition therapy.'
    },
    generatedAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

dietPlanSchema.index({ patientId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('DietPlan', dietPlanSchema);
