const express = require('express');
const DietPlan = require('../models/DietPlan');
const MealLog = require('../models/MealLog');
const PatientProfile = require('../models/PatientProfile');
const User = require('../models/User');
const { requireAuth, requireRole, resolveAccessiblePatient } = require('../middleware/auth');
const { formatLocalDateString } = require('../utils/helpers');
const {
  generateRuleBasedMealPlan,
  getAlternativesForSlot,
  findMealById
} = require('../services/dietEngine');

const router = express.Router();

async function getRecentMealIdSet(patientId, days = 3) {
  const recentPlans = await DietPlan.find({ patientId }).sort({ date: -1 }).limit(days);
  const ids = new Set();
  for (const plan of recentPlans) {
    for (const meal of plan.meals) {
      if (meal.mealId) ids.add(meal.mealId);
    }
  }
  return ids;
}

router.get('/today', requireAuth, async (req, res) => {
  try {
    const { patientId } = await resolveAccessiblePatient(req, 'viewDiet', true);
    const patientUser = await User.findById(patientId);
    const tz = patientUser?.timezone || 'Asia/Kolkata';
    const todayStr = formatLocalDateString(new Date(), tz);

    let plan = await DietPlan.findOne({ patientId, date: todayStr });
    if (!plan) {
      const profile = await PatientProfile.findOne({ patientId });
      const recentMealIds = await getRecentMealIdSet(patientId, 3);
      const generated = generateRuleBasedMealPlan({
        dateStr: todayStr,
        profile,
        recentMealIds
      });

      plan = await DietPlan.create({
        patientId,
        date: todayStr,
        meals: generated.meals,
        engineMode: generated.engineMode,
        safetyNotice: generated.safetyNotice,
        generatedAt: new Date()
      });
    }

    return res.json({ dietPlan: plan });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Failed to load daily diet plan.' });
  }
});

router.post('/generate', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const tz = req.user.timezone || 'Asia/Kolkata';
    const todayStr = formatLocalDateString(new Date(), tz);
    const profile = await PatientProfile.findOne({ patientId: req.user._id });
    const existing = await DietPlan.findOne({ patientId: req.user._id, date: todayStr });
    const recentMealIds = await getRecentMealIdSet(req.user._id, 3);

    // Exclude today's current uncompleted meals to ensure visible rotation when user clicks Regenerate
    const excludedMealIdsBySlot = {};
    if (existing) {
      for (const m of existing.meals) {
        if (!m.completed) {
          excludedMealIdsBySlot[m.slot] = new Set([m.mealId]);
        }
      }
    }

    const generated = generateRuleBasedMealPlan({
      dateStr: todayStr,
      profile,
      recentMealIds,
      excludedMealIdsBySlot
    });

    // Preserve completed meals from today if already eaten
    const mergedMeals = generated.meals.map((newMeal) => {
      const prev = existing?.meals?.find((m) => m.slot === newMeal.slot);
      if (prev && prev.completed) {
        return prev;
      }
      return newMeal;
    });

    const plan = await DietPlan.findOneAndUpdate(
      { patientId: req.user._id, date: todayStr },
      {
        $set: {
          meals: mergedMeals,
          engineMode: generated.engineMode,
          safetyNotice: generated.safetyNotice,
          generatedAt: new Date()
        }
      },
      { new: true, upsert: true }
    );

    return res.json({ dietPlan: plan });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to generate daily meal plan.' });
  }
});

router.get('/alternatives/:slot', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const { slot } = req.params;
    const tz = req.user.timezone || 'Asia/Kolkata';
    const todayStr = formatLocalDateString(new Date(), tz);
    const [profile, plan] = await Promise.all([
      PatientProfile.findOne({ patientId: req.user._id }),
      DietPlan.findOne({ patientId: req.user._id, date: todayStr })
    ]);

    const currentMeal = plan?.meals?.find((m) => m.slot === slot);
    const alternatives = getAlternativesForSlot({
      slot,
      currentMealId: currentMeal?.mealId,
      profile
    });

    return res.json({ slot, alternatives });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load meal alternatives.' });
  }
});

router.post('/replace-meal', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const { slot, newMealId } = req.body;
    const tz = req.user.timezone || 'Asia/Kolkata';
    const todayStr = formatLocalDateString(new Date(), tz);

    const plan = await DietPlan.findOne({ patientId: req.user._id, date: todayStr });
    if (!plan) {
      return res.status(404).json({ error: 'No diet plan found for today.' });
    }

    const mealIndex = plan.meals.findIndex((m) => m.slot === slot);
    if (mealIndex === -1) {
      return res.status(404).json({ error: 'Meal slot not found.' });
    }

    const profile = await PatientProfile.findOne({ patientId: req.user._id });
    const current = plan.meals[mealIndex];
    const safeAlts = getAlternativesForSlot({
      slot,
      currentMealId: current.mealId,
      profile
    });

    let chosen = newMealId ? findMealById(slot, newMealId) : safeAlts[0];
    if (!chosen && safeAlts.length > 0) {
      chosen = safeAlts[0];
    }
    if (!chosen) {
      return res.status(400).json({ error: 'No other safe alternative is available for this slot given your allergies/restrictions.' });
    }

    const updatedAlternatives = getAlternativesForSlot({
      slot,
      currentMealId: chosen.mealId,
      profile
    }).slice(0, 2);

    plan.meals[mealIndex] = {
      slot,
      mealId: chosen.mealId,
      title: chosen.title,
      foods: chosen.foods,
      portionGuidance: chosen.portionGuidance,
      nutrition: chosen.nutrition,
      whyThisFood: chosen.whyThisFood,
      alternatives: updatedAlternatives,
      completed: false,
      completedAt: null
    };

    await plan.save();
    return res.json({ dietPlan: plan });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to replace meal.' });
  }
});

module.exports = router;
