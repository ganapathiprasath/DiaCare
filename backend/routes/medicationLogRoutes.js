const express = require('express');
const { z } = require('zod');
const Medicine = require('../models/Medicine');
const MedicationLog = require('../models/MedicationLog');
const CaretakerConnection = require('../models/CaretakerConnection');
const { requireAuth, requireRole, resolveAccessiblePatient } = require('../middleware/auth');
const { formatLocalDateString, recordAudit } = require('../utils/helpers');
const { createAndDispatchNotification } = require('../services/notificationService');

const router = express.Router();

const logSchema = z.object({
  medicineId: z.string().min(1),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  scheduledTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  status: z.enum(['taken', 'skipped', 'missed', 'pending']),
  notes: z.string().max(300).optional()
});

router.post('/', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const parsed = logSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0]?.message });
    }

    const { medicineId, scheduledTime, status, notes } = parsed.data;
    const tz = req.user.timezone || 'Asia/Kolkata';
    const scheduledDate = parsed.data.scheduledDate || formatLocalDateString(new Date(), tz);

    const medicine = await Medicine.findOne({ _id: medicineId, patientId: req.user._id });
    if (!medicine) {
      return res.status(404).json({ error: 'Medicine not found.' });
    }

    const actualTakenAt = status === 'taken' ? new Date() : null;

    const log = await MedicationLog.findOneAndUpdate(
      {
        patientId: req.user._id,
        medicineId: medicine._id,
        scheduledDate,
        scheduledTime
      },
      {
        $set: {
          medicineNameSnapshot: medicine.medicineName,
          dosageSnapshot: medicine.dosage,
          status,
          actualTakenAt,
          notes: notes || ''
        }
      },
      { new: true, upsert: true, runValidators: true }
    );

    await recordAudit({
      actorId: req.user._id,
      patientId: req.user._id,
      action: `MEDICATION_${status.toUpperCase()}`,
      entityType: 'MedicationLog',
      entityId: log._id,
      details: `${medicine.medicineName} at ${scheduledDate} ${scheduledTime}`
    });

    // Notify caretaker if skipped or missed (subject to permission)
    let safetyMessage = '';
    if (status === 'skipped' || status === 'missed') {
      safetyMessage =
        'Dose marked as not taken. Never double your next dose to make up for a skipped dose—follow your prescribing doctor’s guidance.';

      const connections = await CaretakerConnection.find({
        patientId: req.user._id,
        status: 'active',
        'permissions.receiveAlerts': true,
        'permissions.viewMedications': true
      });

      for (const conn of connections) {
        if (conn.caretakerId) {
          await createAndDispatchNotification({
            recipientId: conn.caretakerId,
            patientId: req.user._id,
            type: 'medicine_missed',
            title: `Medicine ${status === 'missed' ? 'Missed' : 'Skipped'}: ${req.user.fullName}`,
            message: `${req.user.fullName} marked ${medicine.medicineName} (${medicine.dosage}) for ${scheduledTime} as ${status}.`,
            severity: 'warning',
            dedupeKey: `med_${status}:${conn.caretakerId}:${medicine._id}:${scheduledDate}:${scheduledTime}`,
            actionUrl: '/caretaker'
          });
        }
      }
    }

    return res.status(201).json({
      log,
      safetyMessage
    });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to record dose status.' });
  }
});

router.get('/', requireAuth, async (req, res) => {
  try {
    const { patientId } = await resolveAccessiblePatient(req, 'viewMedications', true);
    const logs = await MedicationLog.find({ patientId })
      .sort({ scheduledDate: -1, scheduledTime: -1 })
      .limit(200);

    const decided = logs.filter((l) => ['taken', 'skipped', 'missed'].includes(l.status));
    const taken = decided.filter((l) => l.status === 'taken').length;
    const adherencePercent = decided.length > 0 ? Math.round((taken / decided.length) * 100) : null;

    return res.json({ logs, adherencePercent });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Failed to load medication logs.' });
  }
});

module.exports = router;
