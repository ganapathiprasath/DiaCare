const express = require('express');
const { z } = require('zod');
const ChatMessage = require('../models/ChatMessage');
const { requireAuth, requireRole } = require('../middleware/auth');
const { gatherPatientContext, generateAssistantReply } = require('../services/aiAssistantService');

const router = express.Router();

function getConfiguredEngineLabel() {
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.OPENAI_API_KEY) return 'openai';
  return 'clinical_rule_engine';
}

router.get('/context', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const [ctx, messages] = await Promise.all([
      gatherPatientContext(req.user._id),
      ChatMessage.find({ patientId: req.user._id }).sort({ createdAt: 1 }).limit(60)
    ]);

    return res.json({
      configuredEngine: getConfiguredEngineLabel(),
      context: {
        patientName: ctx.patientName,
        diabetesType: ctx.diabetesType,
        dietStyle: ctx.dietStyle,
        allergies: ctx.allergies,
        restrictions: ctx.restrictions,
        latestGlucose: ctx.latestGlucose,
        weekAvgGlucose: ctx.weekAvgGlucose,
        waterConsumedMl: ctx.waterConsumedMl,
        waterTargetMl: ctx.waterTargetMl,
        pendingMedsCount: ctx.scheduleStatus.filter((m) => m.status === 'pending').length
      },
      messages
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load AI assistant context.' });
  }
});

router.post('/chat', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const schema = z.object({
      message: z.string().trim().min(1, 'Please enter a message').max(1500)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0]?.message });
    }

    const userText = parsed.data.message;
    const recentHistory = await ChatMessage.find({ patientId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();
    recentHistory.reverse();

    const userMessage = await ChatMessage.create({
      patientId: req.user._id,
      role: 'user',
      content: userText,
      engineMode: 'user'
    });

    const aiResult = await generateAssistantReply({
      patientId: req.user._id,
      message: userText,
      history: recentHistory
    });

    const assistantMessage = await ChatMessage.create({
      patientId: req.user._id,
      role: 'assistant',
      content: aiResult.reply,
      engineMode: aiResult.engineMode,
      actions: aiResult.actions
    });

    return res.status(201).json({
      userMessage,
      assistantMessage,
      contextSummary: aiResult.contextSummary
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to generate AI response.', message: err.message });
  }
});

router.delete('/history', requireAuth, requireRole('patient'), async (req, res) => {
  await ChatMessage.deleteMany({ patientId: req.user._id });
  return res.json({ message: 'Chat history cleared.' });
});

module.exports = router;
