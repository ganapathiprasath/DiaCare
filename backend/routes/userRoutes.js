const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const User = require('../models/User');
const PatientProfile = require('../models/PatientProfile');
const GlucoseEntry = require('../models/GlucoseEntry');
const Medicine = require('../models/Medicine');
const MedicationLog = require('../models/MedicationLog');
const DietPlan = require('../models/DietPlan');
const WaterLog = require('../models/WaterLog');
const HbA1cRecord = require('../models/HbA1cRecord');
const CaretakerConnection = require('../models/CaretakerConnection');
const Notification = require('../models/Notification');
const Appointment = require('../models/Appointment');
const MealLog = require('../models/MealLog');
const AuditLog = require('../models/AuditLog');
const { requireAuth, requireRole } = require('../middleware/auth');
const { formatLocalDateString, recordAudit } = require('../utils/helpers');

const router = express.Router();

router.get('/profile', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const patientProfile =
      user.role === 'patient' ? await PatientProfile.findOne({ patientId: user._id }) : null;
    const hba1cRecords =
      user.role === 'patient'
        ? await HbA1cRecord.find({ patientId: user._id }).sort({ testedAt: -1 }).limit(12)
        : [];

    return res.json({ user, patientProfile, hba1cRecords });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load profile.' });
  }
});

router.put('/profile', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const {
      fullName,
      age,
      dateOfBirth,
      gender,
      mobileNumber,
      emergencyContact,
      timezone,
      notificationPreferences,
      diabetesType,
      heightCm,
      weightKg,
      existingConditions,
      targetRanges,
      clinicianVerifiedTargets,
      dietaryPreferences,
      waterTargetMl,
      fluidRestrictionFlag,
      fluidRestrictionNotes,
      primaryDoctor,
      setupCompleted
    } = req.body;

    if (fullName !== undefined) user.fullName = String(fullName).trim();
    if (age !== undefined && age !== '') user.age = Number(age);
    if (dateOfBirth !== undefined && dateOfBirth !== '') user.dateOfBirth = new Date(dateOfBirth);
    if (gender !== undefined) user.gender = gender;
    if (mobileNumber !== undefined) user.mobileNumber = String(mobileNumber).trim();
    if (emergencyContact !== undefined) {
      user.emergencyContact = {
        ...user.emergencyContact?.toObject?.(),
        ...emergencyContact
      };
    }
    if (timezone !== undefined) user.timezone = timezone;
    if (notificationPreferences !== undefined) {
      user.notificationPreferences = {
        ...user.notificationPreferences?.toObject?.(),
        ...notificationPreferences
      };
    }

    await user.save();

    let patientProfile = null;
    if (user.role === 'patient') {
      patientProfile = await PatientProfile.findOne({ patientId: user._id });
      if (!patientProfile) {
        patientProfile = new PatientProfile({ patientId: user._id });
      }

      if (diabetesType !== undefined) patientProfile.diabetesType = diabetesType;
      if (heightCm !== undefined && heightCm !== '') patientProfile.heightCm = Number(heightCm);
      if (weightKg !== undefined && weightKg !== '') patientProfile.weightKg = Number(weightKg);
      if (Array.isArray(existingConditions)) patientProfile.existingConditions = existingConditions;
      if (targetRanges !== undefined) {
        patientProfile.targetRanges = {
          ...patientProfile.targetRanges?.toObject?.(),
          ...targetRanges
        };
      }
      if (clinicianVerifiedTargets !== undefined) {
        patientProfile.clinicianVerifiedTargets = Boolean(clinicianVerifiedTargets);
      }
      if (dietaryPreferences !== undefined) {
        patientProfile.dietaryPreferences = {
          ...patientProfile.dietaryPreferences?.toObject?.(),
          ...dietaryPreferences,
          mealTimes: {
            ...patientProfile.dietaryPreferences?.mealTimes?.toObject?.(),
            ...(dietaryPreferences.mealTimes || {})
          }
        };
      }
      if (waterTargetMl !== undefined) {
        const parsedTarget = Number(waterTargetMl);
        if (parsedTarget < 500 || parsedTarget > 6000) {
          return res.status(400).json({ error: 'Water target must be between 500 ml and 6000 ml.' });
        }
        patientProfile.waterTargetMl = parsedTarget;
      }
      if (fluidRestrictionFlag !== undefined) {
        patientProfile.fluidRestrictionFlag = Boolean(fluidRestrictionFlag);
      }
      if (fluidRestrictionNotes !== undefined) {
        patientProfile.fluidRestrictionNotes = String(fluidRestrictionNotes);
      }
      if (primaryDoctor !== undefined) {
        patientProfile.primaryDoctor = {
          ...patientProfile.primaryDoctor?.toObject?.(),
          ...primaryDoctor
        };
      }
      if (setupCompleted !== undefined) {
        patientProfile.setupCompleted = Boolean(setupCompleted);
      }

      await patientProfile.save();
    }

    await recordAudit({
      actorId: user._id,
      patientId: user.role === 'patient' ? user._id : null,
      action: 'PROFILE_UPDATED',
      entityType: 'PatientProfile',
      entityId: patientProfile?._id || user._id
    });

    return res.json({ user, patientProfile });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to update profile.' });
  }
});

router.put('/password', requireAuth, async (req, res) => {
  try {
    const schema = z.object({
      currentPassword: z.string().min(1, 'Current password is required'),
      newPassword: z.string().min(8, 'New password must be at least 8 characters').max(100)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0]?.message });
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    const valid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
    if (!valid) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await user.save();

    await recordAudit({
      actorId: user._id,
      patientId: user.role === 'patient' ? user._id : null,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user._id
    });

    return res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update password.' });
  }
});

router.delete('/account', requireAuth, async (req, res) => {
  try {
    const password = String(req.body?.password || '');
    if (!password) {
      return res.status(400).json({ error: 'Please enter your password to confirm account deletion.' });
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Incorrect password.' });
    }

    const uid = user._id;
    await Promise.all([
      PatientProfile.deleteMany({ patientId: uid }),
      GlucoseEntry.deleteMany({ patientId: uid }),
      Medicine.deleteMany({ patientId: uid }),
      MedicationLog.deleteMany({ patientId: uid }),
      DietPlan.deleteMany({ patientId: uid }),
      MealLog.deleteMany({ patientId: uid }),
      WaterLog.deleteMany({ patientId: uid }),
      Appointment.deleteMany({ patientId: uid }),
      HbA1cRecord.deleteMany({ patientId: uid }),
      CaretakerConnection.deleteMany({ $or: [{ patientId: uid }, { caretakerId: uid }] }),
      Notification.deleteMany({ $or: [{ recipientId: uid }, { patientId: uid }] }),
      AuditLog.deleteMany({ $or: [{ actorId: uid }, { patientId: uid }] }),
      User.deleteOne({ _id: uid })
    ]);

    return res.json({ message: 'Your account and associated records have been permanently deleted.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete account.' });
  }
});

router.get('/hba1c', requireAuth, requireRole('patient'), async (req, res) => {
  const records = await HbA1cRecord.find({ patientId: req.user._id }).sort({ testedAt: -1 });
  return res.json({ records });
});

router.post('/hba1c', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const schema = z.object({
      valuePercent: z.coerce.number().min(3).max(20),
      testedAt: z.string().min(1),
      labName: z.string().max(120).optional(),
      notes: z.string().max(300).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0]?.message });
    }

    const record = await HbA1cRecord.create({
      patientId: req.user._id,
      valuePercent: parsed.data.valuePercent,
      testedAt: new Date(parsed.data.testedAt),
      labName: parsed.data.labName || '',
      notes: parsed.data.notes || ''
    });

    return res.status(201).json({ record });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.delete('/hba1c/:id', requireAuth, requireRole('patient'), async (req, res) => {
  const deleted = await HbA1cRecord.findOneAndDelete({
    _id: req.params.id,
    patientId: req.user._id
  });
  if (!deleted) return res.status(404).json({ error: 'HbA1c record not found.' });
  return res.json({ message: 'HbA1c record deleted.' });
});

router.get('/dashboard', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const patientId = req.user._id;
    const tz = req.user.timezone || 'Asia/Kolkata';
    const todayStr = formatLocalDateString(new Date(), tz);

    const [
      profile,
      latestGlucose,
      latestFasting,
      latestPostMeal,
      latestHbA1c,
      medicines,
      todayMedLogs,
      todayDiet,
      todayWaterLogs,
      caretakers,
      unreadNotificationsCount,
      recentGlucose,
      recentMedLogs,
      recentMeals,
      upcomingAppointments
    ] = await Promise.all([
      PatientProfile.findOne({ patientId }),
      GlucoseEntry.findOne({ patientId }).sort({ recordedAt: -1 }),
      GlucoseEntry.findOne({
        patientId,
        readingType: { $in: ['fasting', 'before_breakfast'] }
      }).sort({ recordedAt: -1 }),
      GlucoseEntry.findOne({
        patientId,
        readingType: { $in: ['after_breakfast', 'after_lunch', 'after_dinner'] }
      }).sort({ recordedAt: -1 }),
      HbA1cRecord.findOne({ patientId }).sort({ testedAt: -1 }),
      Medicine.find({ patientId, active: true }).sort({ createdAt: 1 }),
      MedicationLog.find({ patientId, scheduledDate: todayStr }).sort({ scheduledTime: 1 }),
      DietPlan.findOne({ patientId, date: todayStr }),
      WaterLog.find({ patientId, date: todayStr }),
      CaretakerConnection.find({ patientId, status: 'active' }).populate('caretakerId', 'fullName email mobileNumber'),
      Notification.countDocuments({ recipientId: patientId, read: false }),
      GlucoseEntry.find({ patientId }).sort({ recordedAt: -1 }).limit(5),
      MedicationLog.find({ patientId }).sort({ updatedAt: -1 }).limit(5),
      MealLog.find({ patientId }).sort({ completedAt: -1 }).limit(5),
      Appointment.find({ patientId, status: 'scheduled', appointmentAt: { $gte: new Date() } })
        .sort({ appointmentAt: 1 })
        .limit(3)
    ]);

    // Build today's medicine schedule status dynamically from active medicines + logs
    const scheduleItems = [];
    for (const med of medicines) {
      for (const time of med.schedule) {
        const log = todayMedLogs.find(
          (l) => l.medicineId.toString() === med._id.toString() && l.scheduledTime === time
        );
        scheduleItems.push({
          medicineId: med._id,
          medicineName: med.medicineName,
          dosage: med.dosage,
          instructions: med.instructions,
          scheduledTime: time,
          status: log?.status || 'pending',
          actualTakenAt: log?.actualTakenAt || null
        });
      }
    }
    scheduleItems.sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

    const waterConsumedMl = todayWaterLogs.reduce((acc, w) => acc + w.amountMl, 0);
    const waterTargetMl = profile?.waterTargetMl || 2000;

    // Recent activity feed merged from real MongoDB records
    const activities = [
      ...recentGlucose.map((g) => ({
        id: `g_${g._id}`,
        kind: 'glucose',
        title: `Glucose: ${g.glucoseValue} mg/dL (${g.readingType.replace('_', ' ')})`,
        timestamp: g.recordedAt,
        status: g.rangeStatus
      })),
      ...recentMedLogs
        .filter((m) => m.status !== 'pending')
        .map((m) => ({
          id: `m_${m._id}`,
          kind: 'medicine',
          title: `${m.medicineNameSnapshot} (${m.scheduledTime}) marked ${m.status}`,
          timestamp: m.actualTakenAt || m.updatedAt,
          status: m.status
        })),
      ...recentMeals.map((ml) => ({
        id: `ml_${ml._id}`,
        kind: 'meal',
        title: `Completed ${ml.slot.replace('_', ' ')}: ${ml.mealTitle}`,
        timestamp: ml.completedAt,
        status: 'completed'
      }))
    ]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 8);

    // Trend comparison (last 7d vs previous 7d)
    const now = Date.now();
    const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
    const fourteenDaysAgo = new Date(now - 14 * 24 * 60 * 60 * 1000);
    const [last7Entries, prev7Entries] = await Promise.all([
      GlucoseEntry.find({ patientId, recordedAt: { $gte: sevenDaysAgo } }),
      GlucoseEntry.find({ patientId, recordedAt: { $gte: fourteenDaysAgo, $lt: sevenDaysAgo } })
    ]);

    const avgLast7 =
      last7Entries.length > 0
        ? Math.round(last7Entries.reduce((s, e) => s + e.glucoseValue, 0) / last7Entries.length)
        : null;
    const avgPrev7 =
      prev7Entries.length > 0
        ? Math.round(prev7Entries.reduce((s, e) => s + e.glucoseValue, 0) / prev7Entries.length)
        : null;

    return res.json({
      todayDate: todayStr,
      profile,
      glucose: {
        latest: latestGlucose,
        latestFasting,
        latestPostMeal,
        avgLast7,
        avgPrev7,
        healthStatus: latestGlucose?.rangeStatus || 'no_data'
      },
      latestHbA1c,
      medications: {
        todaySchedule: scheduleItems,
        completedCount: scheduleItems.filter((i) => i.status === 'taken').length,
        pendingCount: scheduleItems.filter((i) => i.status === 'pending').length,
        missedCount: scheduleItems.filter((i) => i.status === 'missed').length
      },
      todayDiet,
      water: {
        consumedMl: waterConsumedMl,
        targetMl: waterTargetMl,
        percent: Math.min(100, Math.round((waterConsumedMl / waterTargetMl) * 100))
      },
      caretakers: caretakers.map((c) => ({
        connectionId: c._id,
        caretaker: c.caretakerId,
        relationship: c.relationship,
        permissions: c.permissions,
        approvedAt: c.approvedAt
      })),
      unreadNotificationsCount,
      upcomingAppointments,
      recentActivities: activities
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load dashboard.', message: err.message });
  }
});

module.exports = router;
