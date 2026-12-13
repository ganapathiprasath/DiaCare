const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const User = require('../models/User');
const PatientProfile = require('../models/PatientProfile');
const { signToken, requireAuth } = require('../middleware/auth');
const { recordAudit } = require('../utils/helpers');

const router = express.Router();

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  age: z.coerce.number().int().min(1).max(120).optional(),
  dateOfBirth: z.string().optional(),
  gender: z.enum(['male', 'female', 'other', 'prefer_not_to_say', '']).optional(),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  mobileNumber: z.string().trim().min(7, 'Valid mobile number is required').max(20),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
  confirmPassword: z.string().optional(),
  role: z.enum(['patient', 'caretaker', 'unassigned']).optional(),
  diabetesType: z.enum(['Type 1', 'Type 2', 'Gestational', 'Other']).optional(),
  heightCm: z.coerce.number().min(40).max(260).optional(),
  weightKg: z.coerce.number().min(10).max(400).optional(),
  existingConditions: z.array(z.string().trim()).optional(),
  emergencyContact: z
    .object({
      name: z.string().trim().optional(),
      relationship: z.string().trim().optional(),
      phone: z.string().trim().optional()
    })
    .optional(),
  timezone: z.string().optional()
});

function sanitizeUser(user) {
  return {
    _id: user._id,
    fullName: user.fullName,
    email: user.email,
    mobileNumber: user.mobileNumber,
    role: user.role,
    age: user.age,
    dateOfBirth: user.dateOfBirth,
    gender: user.gender,
    emergencyContact: user.emergencyContact,
    timezone: user.timezone,
    notificationPreferences: user.notificationPreferences,
    isDemo: user.isDemo,
    createdAt: user.createdAt
  };
}

router.post('/register', async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.errors[0]?.message || 'Invalid registration data',
        details: parsed.error.errors
      });
    }

    const data = parsed.data;
    if (data.confirmPassword !== undefined && data.password !== data.confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }

    const existing = await User.findOne({ email: data.email });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(data.password, 12);

    const user = await User.create({
      fullName: data.fullName,
      email: data.email,
      mobileNumber: data.mobileNumber,
      passwordHash,
      role: data.role || 'unassigned',
      age: data.age,
      dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
      gender: data.gender || '',
      emergencyContact: data.emergencyContact || {},
      timezone: data.timezone || 'Asia/Kolkata'
    });

    // If registering as patient (or providing health fields upfront), create PatientProfile
    let patientProfile = null;
    if (user.role === 'patient' || data.diabetesType || data.heightCm || data.weightKg) {
      patientProfile = await PatientProfile.create({
        patientId: user._id,
        diabetesType: data.diabetesType || 'Type 2',
        heightCm: data.heightCm,
        weightKg: data.weightKg,
        existingConditions: data.existingConditions || [],
        setupCompleted: false
      });
    }

    const token = signToken(user);

    await recordAudit({
      actorId: user._id,
      patientId: user.role === 'patient' ? user._id : null,
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: user._id
    });

    return res.status(201).json({
      token,
      user: sanitizeUser(user),
      patientProfile
    });
  } catch (err) {
    return res.status(500).json({ error: 'Registration failed.', message: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    user.lastActiveAt = new Date();
    await user.save();

    const patientProfile =
      user.role === 'patient' ? await PatientProfile.findOne({ patientId: user._id }) : null;

    const token = signToken(user);

    await recordAudit({
      actorId: user._id,
      patientId: user.role === 'patient' ? user._id : null,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user._id
    });

    return res.json({
      token,
      user: sanitizeUser(user),
      patientProfile
    });
  } catch (err) {
    return res.status(500).json({ error: 'Login failed.', message: err.message });
  }
});

router.post('/role', requireAuth, async (req, res) => {
  try {
    const role = req.body?.role;
    if (!['patient', 'caretaker'].includes(role)) {
      return res.status(400).json({ error: 'Role must be either patient or caretaker.' });
    }

    const user = req.user;
    user.role = role;
    await user.save();

    let patientProfile = null;
    if (role === 'patient') {
      patientProfile = await PatientProfile.findOne({ patientId: user._id });
      if (!patientProfile) {
        patientProfile = await PatientProfile.create({
          patientId: user._id,
          diabetesType: req.body?.diabetesType || 'Type 2',
          setupCompleted: false
        });
      }
    }

    const token = signToken(user);
    return res.json({
      token,
      user: sanitizeUser(user),
      patientProfile
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to assign role.', message: err.message });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const patientProfile =
      req.user.role === 'patient' ? await PatientProfile.findOne({ patientId: req.user._id }) : null;
    return res.json({
      user: sanitizeUser(req.user),
      patientProfile
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load current user.' });
  }
});

module.exports = router;
