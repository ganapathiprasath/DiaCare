const crypto = require('crypto');
const express = require('express');
const { z } = require('zod');
const CaretakerConnection = require('../models/CaretakerConnection');
const User = require('../models/User');
const PatientProfile = require('../models/PatientProfile');
const GlucoseEntry = require('../models/GlucoseEntry');
const Medicine = require('../models/Medicine');
const MedicationLog = require('../models/MedicationLog');
const DietPlan = require('../models/DietPlan');
const MealLog = require('../models/MealLog');
const WaterLog = require('../models/WaterLog');
const Notification = require('../models/Notification');
const { requireAuth, requireRole } = require('../middleware/auth');
const { formatLocalDateString, recordAudit } = require('../utils/helpers');
const { createAndDispatchNotification } = require('../services/notificationService');

const router = express.Router();

function generateInviteCode() {
  return `DC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

// Patient creates an invitation (email optional, generates unique secure connection code)
router.post('/invite', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const schema = z.object({
      caretakerEmail: z.string().trim().email().optional().or(z.literal('')),
      relationship: z.string().trim().max(60).optional(),
      permissions: z
        .object({
          viewGlucose: z.boolean().optional(),
          viewMedications: z.boolean().optional(),
          viewDiet: z.boolean().optional(),
          viewWater: z.boolean().optional(),
          viewReports: z.boolean().optional(),
          receiveAlerts: z.boolean().optional()
        })
        .optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0]?.message });
    }

    const email = (parsed.data.caretakerEmail || '').toLowerCase();
    const inviteCode = generateInviteCode();

    let caretakerUser = null;
    if (email) {
      caretakerUser = await User.findOne({ email, role: 'caretaker' });
    }

    const connection = await CaretakerConnection.create({
      patientId: req.user._id,
      caretakerId: caretakerUser ? caretakerUser._id : null,
      caretakerEmail: email,
      relationship: parsed.data.relationship || 'Family Caretaker',
      inviteCode,
      status: 'pending_caretaker',
      permissions: {
        viewGlucose: true,
        viewMedications: true,
        viewDiet: true,
        viewWater: true,
        viewReports: true,
        receiveAlerts: true,
        ...(parsed.data.permissions || {})
      }
    });

    if (caretakerUser) {
      await createAndDispatchNotification({
        recipientId: caretakerUser._id,
        patientId: req.user._id,
        type: 'caretaker_invite',
        title: `Caretaker Invitation from ${req.user.fullName}`,
        message: `${req.user.fullName} invited you to monitor their diabetes care. Connection code: ${inviteCode}.`,
        severity: 'info',
        dedupeKey: `invite:${connection._id}`,
        actionUrl: '/caretaker'
      });
    }

    await recordAudit({
      actorId: req.user._id,
      patientId: req.user._id,
      action: 'CARETAKER_INVITED',
      entityType: 'CaretakerConnection',
      entityId: connection._id
    });

    return res.status(201).json({ connection });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to create caretaker invitation.' });
  }
});

// List connections for either patient or caretaker
router.get('/connections', requireAuth, async (req, res) => {
  try {
    if (req.user.role === 'patient') {
      const connections = await CaretakerConnection.find({ patientId: req.user._id })
        .populate('caretakerId', 'fullName email mobileNumber')
        .sort({ createdAt: -1 });
      return res.json({ connections });
    }

    if (req.user.role === 'caretaker') {
      const connections = await CaretakerConnection.find({
        $or: [{ caretakerId: req.user._id }, { caretakerEmail: req.user.email }]
      })
        .populate('patientId', 'fullName email mobileNumber emergencyContact')
        .sort({ createdAt: -1 });
      return res.json({ connections });
    }

    return res.status(403).json({ error: 'Select a patient or caretaker role first.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch caretaker connections.' });
  }
});

// Caretaker accepts an invite by code -> moves to pending_patient_approval (patient must approve access!)
router.post('/accept-invite', requireAuth, requireRole('caretaker'), async (req, res) => {
  try {
    const code = String(req.body?.inviteCode || '').trim().toUpperCase();
    if (!code) {
      return res.status(400).json({ error: 'Invitation code is required.' });
    }

    const connection = await CaretakerConnection.findOne({ inviteCode: code });
    if (!connection) {
      return res.status(404).json({ error: 'Invalid invitation code.' });
    }

    if (connection.status === 'revoked') {
      return res.status(400).json({ error: 'This invitation has been revoked by the patient.' });
    }
    if (connection.status === 'active') {
      return res.status(400).json({ error: 'This invitation is already active.' });
    }
    if (connection.caretakerId && connection.caretakerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'This invitation belongs to another caretaker.' });
    }

    connection.caretakerId = req.user._id;
    connection.caretakerEmail = req.user.email;
    connection.status = 'pending_patient_approval';
    connection.acceptedByCaretakerAt = new Date();
    await connection.save();

    await createAndDispatchNotification({
      recipientId: connection.patientId,
      patientId: connection.patientId,
      type: 'caretaker_invite',
      title: `Caretaker Ready for Approval: ${req.user.fullName}`,
      message: `${req.user.fullName} accepted your caretaker code (${code}). Approve access in your Caretaker page to begin monitoring.`,
      severity: 'info',
      dedupeKey: `caretaker_accept:${connection._id}`,
      actionUrl: '/caretaker'
    });

    return res.json({
      message: 'Invitation accepted. Waiting for patient approval.',
      connection
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to accept invitation.' });
  }
});

// Patient explicitly approves caretaker access
router.post('/approve/:id', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const connection = await CaretakerConnection.findOne({
      _id: req.params.id,
      patientId: req.user._id
    });
    if (!connection) {
      return res.status(404).json({ error: 'Connection not found.' });
    }
    if (!connection.caretakerId) {
      return res.status(400).json({ error: 'Caretaker has not accepted the invite code yet.' });
    }

    if (req.body?.permissions) {
      connection.permissions = {
        ...connection.permissions.toObject(),
        ...req.body.permissions
      };
    }

    connection.status = 'active';
    connection.approvedAt = new Date();
    await connection.save();

    await createAndDispatchNotification({
      recipientId: connection.caretakerId,
      patientId: req.user._id,
      type: 'caretaker_invite',
      title: `Access Approved by ${req.user.fullName}`,
      message: `${req.user.fullName} approved your caretaker access. You can now monitor their health dashboard.`,
      severity: 'info',
      dedupeKey: `caretaker_approve:${connection._id}`,
      actionUrl: '/caretaker'
    });

    await recordAudit({
      actorId: req.user._id,
      patientId: req.user._id,
      action: 'CARETAKER_APPROVED',
      entityType: 'CaretakerConnection',
      entityId: connection._id
    });

    return res.json({ connection });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to approve caretaker.' });
  }
});

// Patient updates caretaker permissions
router.put('/permissions/:id', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const connection = await CaretakerConnection.findOne({
      _id: req.params.id,
      patientId: req.user._id
    });
    if (!connection) return res.status(404).json({ error: 'Connection not found.' });

    connection.permissions = {
      ...connection.permissions.toObject(),
      ...(req.body?.permissions || {})
    };
    await connection.save();

    return res.json({ connection });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update permissions.' });
  }
});

// Patient revokes caretaker access
router.post('/revoke/:id', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const connection = await CaretakerConnection.findOne({
      _id: req.params.id,
      patientId: req.user._id
    });
    if (!connection) return res.status(404).json({ error: 'Connection not found.' });

    connection.status = 'revoked';
    connection.revokedAt = new Date();
    await connection.save();

    await recordAudit({
      actorId: req.user._id,
      patientId: req.user._id,
      action: 'CARETAKER_REVOKED',
      entityType: 'CaretakerConnection',
      entityId: connection._id
    });

    return res.json({ message: 'Caretaker access revoked.', connection });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to revoke caretaker access.' });
  }
});

// Patient sends manual "Request Help" alert to active caretakers
router.post('/request-help', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const note = String(req.body?.message || 'Patient requested assistance from DiaCare.').trim();
    const connections = await CaretakerConnection.find({
      patientId: req.user._id,
      status: 'active',
      'permissions.receiveAlerts': true
    });

    if (connections.length === 0) {
      return res.status(400).json({ error: 'No active approved caretaker with alerts enabled is connected.' });
    }

    for (const conn of connections) {
      if (conn.caretakerId) {
        await createAndDispatchNotification({
          recipientId: conn.caretakerId,
          patientId: req.user._id,
          type: 'help_request',
          title: `Assistance Requested: ${req.user.fullName}`,
          message: `${req.user.fullName}: "${note}"`,
          severity: 'urgent',
          actionUrl: '/caretaker'
        });
      }
    }

    return res.json({ message: 'Help alert sent to your connected caretaker(s).' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to send help alert.' });
  }
});

// Caretaker views all connected active patients + summary cards
router.get('/patients', requireAuth, requireRole('caretaker'), async (req, res) => {
  try {
    const connections = await CaretakerConnection.find({
      caretakerId: req.user._id,
      status: 'active'
    }).populate('patientId', 'fullName email mobileNumber age gender emergencyContact timezone');

    const patients = [];
    for (const conn of connections) {
      const patient = conn.patientId;
      if (!patient) continue;
      const tz = patient.timezone || 'Asia/Kolkata';
      const todayStr = formatLocalDateString(new Date(), tz);
      const profile = await PatientProfile.findOne({ patientId: patient._id });

      const latestGlucose = conn.permissions.viewGlucose
        ? await GlucoseEntry.findOne({ patientId: patient._id }).sort({ recordedAt: -1 })
        : null;

      const todayMedLogs = conn.permissions.viewMedications
        ? await MedicationLog.find({ patientId: patient._id, scheduledDate: todayStr })
        : [];
      const activeMeds = conn.permissions.viewMedications
        ? await Medicine.find({ patientId: patient._id, active: true })
        : [];

      const totalTodayDoses = activeMeds.reduce((s, m) => s + m.schedule.length, 0);
      const takenToday = todayMedLogs.filter((l) => l.status === 'taken').length;
      const missedToday = todayMedLogs.filter((l) => l.status === 'missed' || l.status === 'skipped').length;

      const waterLogs = conn.permissions.viewWater
        ? await WaterLog.find({ patientId: patient._id, date: todayStr })
        : [];
      const waterMl = waterLogs.reduce((s, w) => s + w.amountMl, 0);

      patients.push({
        connectionId: conn._id,
        relationship: conn.relationship,
        permissions: conn.permissions,
        patient: {
          _id: patient._id,
          fullName: patient.fullName,
          email: patient.email,
          mobileNumber: patient.mobileNumber,
          age: patient.age,
          gender: patient.gender,
          emergencyContact: patient.emergencyContact,
          diabetesType: profile?.diabetesType || 'Not specified',
          primaryDoctor: profile?.primaryDoctor || {}
        },
        summary: {
          latestGlucose,
          totalTodayDoses,
          takenToday,
          missedToday,
          waterConsumedMl: conn.permissions.viewWater ? waterMl : null,
          waterTargetMl: profile?.waterTargetMl || 2000
        }
      });
    }

    return res.json({ patients });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load connected patients.' });
  }
});

// Caretaker full read-only monitoring view for a specific connected patient
router.get('/patients/:patientId', requireAuth, requireRole('caretaker'), async (req, res) => {
  try {
    const conn = await CaretakerConnection.findOne({
      patientId: req.params.patientId,
      caretakerId: req.user._id,
      status: 'active'
    });
    if (!conn) {
      return res.status(403).json({ error: 'You do not have active approved access to this patient.' });
    }

    const patient = await User.findById(req.params.patientId);
    const profile = await PatientProfile.findOne({ patientId: req.params.patientId });
    if (!patient) return res.status(404).json({ error: 'Patient not found.' });

    const tz = patient.timezone || 'Asia/Kolkata';
    const todayStr = formatLocalDateString(new Date(), tz);
    const startOfToday = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [glucoseHistory, medicines, todayMedLogs, dietPlan, mealLogs, waterLogs, alerts] =
      await Promise.all([
        conn.permissions.viewGlucose
          ? GlucoseEntry.find({ patientId: patient._id }).sort({ recordedAt: -1 }).limit(30)
          : [],
        conn.permissions.viewMedications
          ? Medicine.find({ patientId: patient._id, active: true })
          : [],
        conn.permissions.viewMedications
          ? MedicationLog.find({ patientId: patient._id, scheduledDate: todayStr }).sort({ scheduledTime: 1 })
          : [],
        conn.permissions.viewDiet ? DietPlan.findOne({ patientId: patient._id, date: todayStr }) : null,
        conn.permissions.viewDiet ? MealLog.find({ patientId: patient._id, date: todayStr }) : [],
        conn.permissions.viewWater ? WaterLog.find({ patientId: patient._id, date: todayStr }) : [],
        Notification.find({ recipientId: req.user._id, patientId: patient._id })
          .sort({ createdAt: -1 })
          .limit(20)
      ]);

    const todayGlucose = glucoseHistory.filter(
      (g) => formatLocalDateString(g.recordedAt, tz) === todayStr || g.recordedAt >= startOfToday
    );

    const medSchedule = [];
    for (const med of medicines) {
      for (const time of med.schedule) {
        const log = todayMedLogs.find(
          (l) => l.medicineId.toString() === med._id.toString() && l.scheduledTime === time
        );
        medSchedule.push({
          medicineName: med.medicineName,
          dosage: med.dosage,
          instructions: med.instructions,
          scheduledTime: time,
          status: log?.status || 'pending',
          actualTakenAt: log?.actualTakenAt || null
        });
      }
    }
    medSchedule.sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

    const waterConsumedMl = waterLogs.reduce((s, w) => s + w.amountMl, 0);

    return res.json({
      connection: conn,
      patient: {
        _id: patient._id,
        fullName: patient.fullName,
        email: patient.email,
        mobileNumber: patient.mobileNumber,
        age: patient.age,
        gender: patient.gender,
        emergencyContact: patient.emergencyContact
      },
      profile,
      glucose: {
        permitted: conn.permissions.viewGlucose,
        latest: glucoseHistory[0] || null,
        todayReadings: todayGlucose,
        history: glucoseHistory
      },
      medications: {
        permitted: conn.permissions.viewMedications,
        schedule: medSchedule,
        missedAlerts: medSchedule.filter((m) => m.status === 'missed' || m.status === 'skipped')
      },
      diet: {
        permitted: conn.permissions.viewDiet,
        todayPlan: dietPlan,
        completedMeals: mealLogs
      },
      water: {
        permitted: conn.permissions.viewWater,
        consumedMl: waterConsumedMl,
        targetMl: profile?.waterTargetMl || 2000
      },
      alerts
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load patient monitoring view.' });
  }
});

module.exports = router;
