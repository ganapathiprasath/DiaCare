const express = require('express');
const { z } = require('zod');
const Medicine = require('../models/Medicine');
const MedicationLog = require('../models/MedicationLog');
const CaretakerConnection = require('../models/CaretakerConnection');
const User = require('../models/User');
const { requireAuth, requireRole, resolveAccessiblePatient } = require('../middleware/auth');
const { formatLocalDateString, recordAudit } = require('../utils/helpers');
const { createAndDispatchNotification } = require('../services/notificationService');

const router = express.Router();

const medicineSchema = z.object({
  medicineName: z.string().trim().min(1, 'Medicine name is required').max(120),
  dosage: z.string().trim().min(1, 'Dosage is required').max(80),
  medicineType: z.enum(['Tablet', 'Insulin', 'Capsule', 'Injection', 'Liquid', 'Other']).optional(),
  frequency: z.string().trim().min(1, 'Frequency is required').max(80),
  schedule: z
    .array(z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Use HH:mm 24-hour time format'))
    .min(1, 'At least one scheduled time is required'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().nullable().optional(),
  instructions: z.string().max(200).optional(),
  prescribingDoctor: z.string().max(100).optional(),
  notes: z.string().max(400).optional(),
  active: z.boolean().optional()
});

router.post('/', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const parsed = medicineSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0]?.message });
    }

    const d = parsed.data;
    const medicine = await Medicine.create({
      patientId: req.user._id,
      medicineName: d.medicineName,
      dosage: d.dosage,
      medicineType: d.medicineType || 'Tablet',
      frequency: d.frequency,
      schedule: [...new Set(d.schedule)].sort(),
      startDate: new Date(d.startDate),
      endDate: d.endDate ? new Date(d.endDate) : null,
      instructions: d.instructions || 'As directed by prescribing doctor',
      prescribingDoctor: d.prescribingDoctor || '',
      notes: d.notes || '',
      active: d.active !== undefined ? d.active : true
    });

    await recordAudit({
      actorId: req.user._id,
      patientId: req.user._id,
      action: 'MEDICINE_ADDED',
      entityType: 'Medicine',
      entityId: medicine._id,
      details: `${medicine.medicineName} (${medicine.dosage})`
    });

    return res.status(201).json({ medicine });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to add medicine.' });
  }
});

router.get('/', requireAuth, async (req, res) => {
  try {
    const { patientId } = await resolveAccessiblePatient(req, 'viewMedications', true);
    const patientUser = await User.findById(patientId);
    const tz = patientUser?.timezone || 'Asia/Kolkata';
    const todayStr = formatLocalDateString(new Date(), tz);

    const [medicines, todayLogs, allLogs] = await Promise.all([
      Medicine.find({ patientId }).sort({ active: -1, createdAt: -1 }),
      MedicationLog.find({ patientId, scheduledDate: todayStr }).sort({ scheduledTime: 1 }),
      MedicationLog.find({ patientId }).sort({ scheduledDate: -1, scheduledTime: -1 }).limit(100)
    ]);

    const todaySchedule = [];
    for (const med of medicines.filter((m) => m.active)) {
      for (const time of med.schedule) {
        const existingLog = todayLogs.find(
          (l) => l.medicineId.toString() === med._id.toString() && l.scheduledTime === time
        );
        todaySchedule.push({
          medicineId: med._id,
          medicineName: med.medicineName,
          dosage: med.dosage,
          medicineType: med.medicineType,
          instructions: med.instructions,
          prescribingDoctor: med.prescribingDoctor,
          scheduledDate: todayStr,
          scheduledTime: time,
          status: existingLog?.status || 'pending',
          actualTakenAt: existingLog?.actualTakenAt || null,
          notes: existingLog?.notes || ''
        });
      }
    }
    todaySchedule.sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

    const decided = allLogs.filter((l) => ['taken', 'skipped', 'missed'].includes(l.status));
    const takenCount = decided.filter((l) => l.status === 'taken').length;
    const adherencePercent = decided.length > 0 ? Math.round((takenCount / decided.length) * 100) : null;

    return res.json({
      todayDate: todayStr,
      medicines,
      todaySchedule,
      history: allLogs,
      adherencePercent
    });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Failed to load medicines.' });
  }
});

router.put('/:id', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const parsed = medicineSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0]?.message });
    }

    const medicine = await Medicine.findOne({ _id: req.params.id, patientId: req.user._id });
    if (!medicine) {
      return res.status(404).json({ error: 'Medicine not found.' });
    }

    const d = parsed.data;
    if (d.medicineName !== undefined) medicine.medicineName = d.medicineName;
    if (d.dosage !== undefined) medicine.dosage = d.dosage;
    if (d.medicineType !== undefined) medicine.medicineType = d.medicineType;
    if (d.frequency !== undefined) medicine.frequency = d.frequency;
    if (d.schedule !== undefined) medicine.schedule = [...new Set(d.schedule)].sort();
    if (d.startDate !== undefined) medicine.startDate = new Date(d.startDate);
    if (d.endDate !== undefined) medicine.endDate = d.endDate ? new Date(d.endDate) : null;
    if (d.instructions !== undefined) medicine.instructions = d.instructions;
    if (d.prescribingDoctor !== undefined) medicine.prescribingDoctor = d.prescribingDoctor;
    if (d.notes !== undefined) medicine.notes = d.notes;
    if (d.active !== undefined) medicine.active = d.active;

    await medicine.save();

    await recordAudit({
      actorId: req.user._id,
      patientId: req.user._id,
      action: medicine.active ? 'MEDICINE_UPDATED' : 'MEDICINE_DEACTIVATED',
      entityType: 'Medicine',
      entityId: medicine._id
    });

    return res.json({ medicine });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to update medicine.' });
  }
});

router.delete('/:id', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const medicine = await Medicine.findOne({ _id: req.params.id, patientId: req.user._id });
    if (!medicine) {
      return res.status(404).json({ error: 'Medicine not found.' });
    }

    // Soft-deactivate preserves historical MedicationLog references cleanly
    medicine.active = false;
    await medicine.save();

    await recordAudit({
      actorId: req.user._id,
      patientId: req.user._id,
      action: 'MEDICINE_DEACTIVATED',
      entityType: 'Medicine',
      entityId: medicine._id
    });

    return res.json({ message: 'Medicine deactivated.', medicine });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to deactivate medicine.' });
  }
});

module.exports = router;
