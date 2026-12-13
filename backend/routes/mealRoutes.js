const express = require('express');
const { z } = require('zod');
const DietPlan = require('../models/DietPlan');
const MealLog = require('../models/MealLog');
const User = require('../models/User');
const { requireAuth, requireRole, resolveAccessiblePatient } = require('../middleware/auth');
const { formatLocalDateString } = require('../utils/helpers');

const router = express.Router();

const mealLogSchema = z.object({
  slot: z.enum(['early_morning', 'breakfast', 'mid_morning', 'lunch', 'evening_snack', 'dinner']),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  mealTitle: z.string().trim().min(1).optional(),
  foods: z.array(z.string()).optional(),
  completed: z.boolean().optional(),
  notes: z.string().max(300).optional()
});

router.post('/log', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const parsed = mealLogSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0]?.message });
    }

    const tz = req.user.timezone || 'Asia/Kolkata';
    const dateStr = parsed.data.date || formatLocalDateString(new Date(), tz);
    const { slot, notes } = parsed.data;
    const completed = parsed.data.completed !== undefined ? parsed.data.completed : true;

    const plan = await DietPlan.findOne({ patientId: req.user._id, date: dateStr });
    const planMeal = plan?.meals?.find((m) => m.slot === slot);

    if (plan && planMeal) {
      planMeal.completed = completed;
      planMeal.completedAt = completed ? new Date() : null;
      await plan.save();
    }

    let mealLog = null;
    if (completed) {
      mealLog = await MealLog.create({
        patientId: req.user._id,
        dietPlanId: plan?._id || null,
        date: dateStr,
        slot,
        mealTitle: parsed.data.mealTitle || planMeal?.title || `${slot.replace('_', ' ')} meal`,
        foods: parsed.data.foods || planMeal?.foods || [],
        nutrition: planMeal?.nutrition || { calories: 0, carbsG: 0, proteinG: 0, fibreG: 0 },
        completedAt: new Date(),
        notes: notes || ''
      });
    } else {
      await MealLog.deleteOne({ patientId: req.user._id, date: dateStr, slot });
    }

    return res.status(201).json({
      dietPlan: plan,
      mealLog
    });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to log meal.' });
  }
});

router.get('/history', requireAuth, async (req, res) => {
  try {
    const { patientId } = await resolveAccessiblePatient(req, 'viewDiet', true);
    const patientUser = await User.findById(patientId);
    const tz = patientUser?.timezone || 'Asia/Kolkata';

    const logs = await MealLog.find({ patientId }).sort({ date: -1, completedAt: -1 }).limit(60);

    // Build 7-day consumption summary
    const today = new Date();
    const weeklySummary = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
      const dStr = formatLocalDateString(d, tz);
      const dayLogs = logs.filter((l) => l.date === dStr);
      weeklySummary.push({
        date: dStr,
        mealsCompleted: dayLogs.length,
        calories: dayLogs.reduce((s, l) => s + (l.nutrition?.calories || 0), 0),
        carbsG: dayLogs.reduce((s, l) => s + (l.nutrition?.carbsG || 0), 0),
        proteinG: dayLogs.reduce((s, l) => s + (l.nutrition?.proteinG || 0), 0),
        fibreG: dayLogs.reduce((s, l) => s + (l.nutrition?.fibreG || 0), 0)
      });
    }

    return res.json({ logs, weeklySummary });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Failed to load meal history.' });
  }
});

module.exports = router;
