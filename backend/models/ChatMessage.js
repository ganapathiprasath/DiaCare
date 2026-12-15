const mongoose = require('mongoose');

const actionSchema = new mongoose.Schema(
  {
    label: { type: String, required: true },
    type: {
      type: String,
      enum: ['navigate', 'regenerate_diet', 'swap_meal', 'log_water', 'sync_reminders', 'request_help'],
      required: true
    },
    target: { type: String, default: '' },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} }
  },
  { _id: false }
);

const chatMessageSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 4000
    },
    engineMode: {
      type: String,
      enum: ['gemini', 'openai', 'clinical_rule_engine', 'user'],
      default: 'clinical_rule_engine'
    },
    actions: {
      type: [actionSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

chatMessageSchema.index({ patientId: 1, createdAt: 1 });

module.exports = mongoose.model('ChatMessage', chatMessageSchema);
