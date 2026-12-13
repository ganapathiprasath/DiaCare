const express = require('express');
const { z } = require('zod');
const GlucoseEntry = require('../models/GlucoseEntry');
const { READING_TYPES } = require('../models/GlucoseEntry');
const PatientProfile = require('../models/PatientProfile');
const CaretakerConnection = require('../models/CaretakerConnection');
const User = require('../models/User');
const { requireAuth, requireRole, resolveAccessiblePatient } = require('../middleware/auth');
const { classifyGlucoseReading, formatLocalDateString, recordAudit } = require('../utils/helpers');
const { createAndDispatchNotification } = require('../services/notificationService');

const router = express.Router();

const glucoseSchema = z.object({
  glucoseValue: z.coerce.number().min(20, 'Glucose must be >= 20 mg/dL').max(900, 'Glucose must be <= 900 mg/dL'),
  readingType: z.enum(READING_TYPES),
  recordedAt: z.string().min(1, 'Date and time are required'),
  notes: z.string().max(500).optional(),
  symptoms: z.array(z.string().trim()).optional()
});

function buildSafetyGuidance(rangeStatus, glucoseValue) {
  if (rangeStatus === 'critical_low') {
    return `Your reading (${glucoseValue} mg/dL) is below your configured critical low threshold. Follow your clinician's low-blood-sugar action plan and seek urgent medical assistance if you feel dizzy, confused, or unwell.`;
  }
  if (rangeStatus === 'critical_high') {
    return `Your reading (${glucoseValue} mg/dL) is above your configured critical high threshold. Check for ketones if advised by your doctor, stay hydrated if permitted, and seek prompt medical care if you experience nausea, vomiting, or shortness of breath.`;
  }
  if (rangeStatus === 'below_target' || rangeStatus === 'above_target') {
    return `This reading is outside your configured personal target range. Do not diagnose or change medication doses from a single reading; recheck as advised and consult your clinician if readings remain out of range.`;
  }
  return 'Reading is within your configured personal target range.';
}

router.post('/', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const parsed = glucoseSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0]?.message });
    }

    const profile = await PatientProfile.findOne({ patientId: req.user._id });
    const { rangeStatus } = classifyGlucoseReading(
      parsed.data.glucoseValue,
      parsed.data.readingType,
      profile?.targetRanges || {}
    );

    const entry = await GlucoseEntry.create({
      patientId: req.user._id,
      glucoseValue: parsed.data.glucoseValue,
      unit: 'mg/dL',
      readingType: parsed.data.readingType,
      recordedAt: new Date(parsed.data.recordedAt),
      notes: parsed.data.notes || '',
      symptoms: parsed.data.symptoms || [],
      rangeStatus
    });

    await recordAudit({
      actorId: req.user._id,
      patientId: req.user._id,
      action: 'GLUCOSE_CREATED',
      entityType: 'GlucoseEntry',
      entityId: entry._id,
      details: `${entry.glucoseValue} mg/dL (${entry.readingType})`
    });

    // Notify approved caretakers when reading is outside configured limits
    if (rangeStatus !== 'within_target') {
      const isUrgent = rangeStatus === 'critical_low' || rangeStatus === 'critical_high';
      const connections = await CaretakerConnection.find({
        patientId: req.user._id,
        status: 'active',
        'permissions.receiveAlerts': true,
        'permissions.viewGlucose': true
      });

      for (const conn of connections) {
        if (conn.caretakerId) {
          await createAndDispatchNotification({
            recipientId: conn.caretakerId,
            patientId: req.user._id,
            type: 'glucose_alert',
            title: `${isUrgent ? 'Urgent ' : ''}Glucose Alert: ${req.user.fullName}`,
            message: `${req.user.fullName} logged ${entry.glucoseValue} mg/dL (${entry.readingType.replace('_', ' ')}) — ${rangeStatus.replace('_', ' ')}.`,
            severity: isUrgent ? 'urgent' : 'warning',
            dedupeKey: `glucose_alert:${conn.caretakerId}:${entry._id}`,
            actionUrl: '/caretaker'
          });
        }
      }
    }

    return res.status(201).json({
      entry,
      safetyGuidance: buildSafetyGuidance(rangeStatus, entry.glucoseValue)
    });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to save glucose reading.' });
  }
});

router.get('/', requireAuth, async (req, res) => {
  try {
    const { patientId } = await resolveAccessiblePatient(req, 'viewGlucose', true);
    const range = req.query.range || 'monthly'; // daily | weekly | monthly | all

    const patientUser = await User.findById(patientId);
    const profile = await PatientProfile.findOne({ patientId });
    const tz = patientUser?.timezone || 'Asia/Kolkata';

    const now = new Date();
    let sinceDate = null;
    if (range === 'daily') {
      sinceDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    } else if (range === 'weekly') {
      sinceDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (range === 'monthly') {
      sinceDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }

    const query = { patientId };
    if (sinceDate) query.recordedAt = { $gte: sinceDate };

    const entries = await GlucoseEntry.find(query).sort({ recordedAt: -1 });

    // Compute analytics strictly from recorded entries (never fabricate missing readings)
    const totalReadings = entries.length;
    const averageGlucose =
      totalReadings > 0
        ? Math.round(entries.reduce((sum, e) => sum + e.glucoseValue, 0) / totalReadings)
        : null;

    const fastingList = entries.filter((e) => ['fasting', 'before_breakfast'].includes(e.readingType));
    const postMealList = entries.filter((e) =>
      ['after_breakfast', 'after_lunch', 'after_dinner'].includes(e.readingType)
    );

    const fastingAverage =
      fastingList.length > 0
        ? Math.round(fastingList.reduce((s, e) => s + e.glucoseValue, 0) / fastingList.length)
        : null;
    const postMealAverage =
      postMealList.length > 0
        ? Math.round(postMealList.reduce((s, e) => s + e.glucoseValue, 0) / postMealList.length)
        : null;

    const highest =
      totalReadings > 0
        ? entries.reduce((max, e) => (e.glucoseValue > max.glucoseValue ? e : max), entries[0])
        : null;
    const lowest =
      totalReadings > 0
        ? entries.reduce((min, e) => (e.glucoseValue < min.glucoseValue ? e : min), entries[0])
        : null;

    const withinTargetCount = entries.filter((e) => e.rangeStatus === 'within_target').length;
    const withinTargetPercent =
      totalReadings > 0 ? Math.round((withinTargetCount / totalReadings) * 100) : null;

    // Build chronological chart data grouped by local date
    const byDate = {};
    for (const e of [...entries].reverse()) {
      const dateKey = formatLocalDateString(e.recordedAt, tz);
      if (!byDate[dateKey]) {
        byDate[dateKey] = { date: dateKey, fastingValues: [], postMealValues: [], allValues: [] };
      }
      byDate[dateKey].allValues.push(e.glucoseValue);
      if (['fasting', 'before_breakfast'].includes(e.readingType)) {
        byDate[dateKey].fastingValues.push(e.glucoseValue);
      }
      if (['after_breakfast', 'after_lunch', 'after_dinner'].includes(e.readingType)) {
        byDate[dateKey].postMealValues.push(e.glucoseValue);
      }
    }

    const chartSeries = Object.values(byDate).map((bucket) => ({
      date: bucket.date,
      average: Math.round(bucket.allValues.reduce((a, b) => a + b, 0) / bucket.allValues.length),
      fasting:
        bucket.fastingValues.length > 0
          ? Math.round(bucket.fastingValues.reduce((a, b) => a + b, 0) / bucket.fastingValues.length)
          : null,
      postMeal:
        bucket.postMealValues.length > 0
          ? Math.round(bucket.postMealValues.reduce((a, b) => a + b, 0) / bucket.postMealValues.length)
          : null,
      count: bucket.allValues.length
    }));

    return res.json({
      entries,
      targetRanges: profile?.targetRanges || {},
      analytics: {
        totalReadings,
        averageGlucose,
        fastingAverage,
        postMealAverage,
        highestReading: highest,
        lowestReading: lowest,
        withinTargetCount,
        withinTargetPercent
      },
      chartSeries
    });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Failed to load glucose data.' });
  }
});

router.put('/:id', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const parsed = glucoseSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0]?.message });
    }

    const entry = await GlucoseEntry.findOne({ _id: req.params.id, patientId: req.user._id });
    if (!entry) {
      return res.status(404).json({ error: 'Glucose reading not found.' });
    }

    if (parsed.data.glucoseValue !== undefined) entry.glucoseValue = parsed.data.glucoseValue;
    if (parsed.data.readingType !== undefined) entry.readingType = parsed.data.readingType;
    if (parsed.data.recordedAt !== undefined) entry.recordedAt = new Date(parsed.data.recordedAt);
    if (parsed.data.notes !== undefined) entry.notes = parsed.data.notes;
    if (parsed.data.symptoms !== undefined) entry.symptoms = parsed.data.symptoms;

    const profile = await PatientProfile.findOne({ patientId: req.user._id });
    const { rangeStatus } = classifyGlucoseReading(
      entry.glucoseValue,
      entry.readingType,
      profile?.targetRanges || {}
    );
    entry.rangeStatus = rangeStatus;
    await entry.save();

    await recordAudit({
      actorId: req.user._id,
      patientId: req.user._id,
      action: 'GLUCOSE_UPDATED',
      entityType: 'GlucoseEntry',
      entityId: entry._id
    });

    return res.json({
      entry,
      safetyGuidance: buildSafetyGuidance(rangeStatus, entry.glucoseValue)
    });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to update glucose reading.' });
  }
});

router.delete('/:id', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const deleted = await GlucoseEntry.findOneAndDelete({
      _id: req.params.id,
      patientId: req.user._id
    });
    if (!deleted) {
      return res.status(404).json({ error: 'Glucose reading not found.' });
    }

    await recordAudit({
      actorId: req.user._id,
      patientId: req.user._id,
      action: 'GLUCOSE_DELETED',
      entityType: 'GlucoseEntry',
      entityId: deleted._id
    });

    return res.json({ message: 'Glucose reading deleted.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete glucose reading.' });
  }
});

module.exports = router;
