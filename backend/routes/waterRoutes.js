const express = require('express');
const { z } = require('zod');
const WaterLog = require('../models/WaterLog');
const PatientProfile = require('../models/PatientProfile');
const User = require('../models/User');
const { requireAuth, requireRole, resolveAccessiblePatient } = require('../middleware/auth');
const { formatLocalDateString } = require('../utils/helpers');

const router = express.Router();

const waterSchema = z.object({
  amountMl: z.coerce.number().min(10, 'Amount must be at least 10 ml').max(3000, 'Single entry max is 3000 ml'),
  source: z.enum(['quick_250', 'quick_500', 'custom']).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
});

router.post('/', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const parsed = waterSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0]?.message });
    }

    const tz = req.user.timezone || 'Asia/Kolkata';
    const dateStr = parsed.data.date || formatLocalDateString(new Date(), tz);

    const log = await WaterLog.create({
      patientId: req.user._id,
      date: dateStr,
      amountMl: parsed.data.amountMl,
      source: parsed.data.source || 'custom',
      loggedAt: new Date()
    });

    return res.status(201).json({ log });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to log water intake.' });
  }
});

router.get('/', requireAuth, async (req, res) => {
  try {
    const { patientId } = await resolveAccessiblePatient(req, 'viewWater', true);
    const [patientUser, profile] = await Promise.all([
      User.findById(patientId),
      PatientProfile.findOne({ patientId })
    ]);
    const tz = patientUser?.timezone || 'Asia/Kolkata';
    const todayStr = formatLocalDateString(new Date(), tz);

    const logs = await WaterLog.find({ patientId }).sort({ loggedAt: -1 }).limit(120);
    const todayLogs = logs.filter((l) => l.date === todayStr);
    const consumedMl = todayLogs.reduce((s, l) => s + l.amountMl, 0);
    const targetMl = profile?.waterTargetMl || 2000;

    // 7-day daily totals
    const dailyHistory = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const dStr = formatLocalDateString(d, tz);
      const totalMl = logs.filter((l) => l.date === dStr).reduce((s, l) => s + l.amountMl, 0);
      dailyHistory.push({ date: dStr, totalMl, targetMl });
    }

    return res.json({
      todayDate: todayStr,
      consumedMl,
      targetMl,
      fluidRestrictionFlag: profile?.fluidRestrictionFlag || false,
      fluidRestrictionNotes: profile?.fluidRestrictionNotes || '',
      percent: Math.min(100, Math.round((consumedMl / targetMl) * 100)),
      todayLogs,
      dailyHistory
    });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Failed to load water logs.' });
  }
});

router.delete('/:id', requireAuth, requireRole('patient'), async (req, res) => {
  const deleted = await WaterLog.findOneAndDelete({ _id: req.params.id, patientId: req.user._id });
  if (!deleted) return res.status(404).json({ error: 'Water entry not found.' });
  return res.json({ message: 'Water entry deleted.' });
});

module.exports = router;
