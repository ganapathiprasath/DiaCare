const mongoose = require('mongoose');

const waterLogSchema = new mongoose.Schema(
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
    amountMl: {
      type: Number,
      required: true,
      min: [10, 'Water amount must be at least 10 ml'],
      max: [3000, 'Single entry cannot exceed 3000 ml']
    },
    source: {
      type: String,
      enum: ['quick_250', 'quick_500', 'custom'],
      default: 'custom'
    },
    loggedAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

waterLogSchema.index({ patientId: 1, date: -1 });

module.exports = mongoose.model('WaterLog', waterLogSchema);
