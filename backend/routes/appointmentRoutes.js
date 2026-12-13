const express = require('express');
const { z } = require('zod');
const Appointment = require('../models/Appointment');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

const appointmentSchema = z.object({
  doctorName: z.string().trim().min(2, 'Doctor name is required').max(120),
  hospital: z.string().trim().min(2, 'Hospital/clinic name is required').max(150),
  specialization: z.string().trim().max(100).optional(),
  contactNumber: z.string().trim().max(30).optional(),
  appointmentAt: z.string().min(1, 'Appointment date and time are required'),
  purpose: z.string().trim().min(2, 'Appointment purpose is required').max(200),
  notes: z.string().max(500).optional(),
  status: z.enum(['scheduled', 'completed', 'cancelled']).optional()
});

router.post('/', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const parsed = appointmentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0]?.message });
    }

    const d = parsed.data;
    const appointment = await Appointment.create({
      patientId: req.user._id,
      doctorName: d.doctorName,
      hospital: d.hospital,
      specialization: d.specialization || 'Diabetologist',
      contactNumber: d.contactNumber || '',
      appointmentAt: new Date(d.appointmentAt),
      purpose: d.purpose,
      notes: d.notes || '',
      status: d.status || 'scheduled'
    });

    return res.status(201).json({ appointment });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to add appointment.' });
  }
});

router.get('/', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const appointments = await Appointment.find({ patientId: req.user._id }).sort({ appointmentAt: 1 });
    return res.json({ appointments });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load appointments.' });
  }
});

router.put('/:id', requireAuth, requireRole('patient'), async (req, res) => {
  try {
    const parsed = appointmentSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0]?.message });
    }

    const appointment = await Appointment.findOne({
      _id: req.params.id,
      patientId: req.user._id
    });
    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found.' });
    }

    const d = parsed.data;
    if (d.doctorName !== undefined) appointment.doctorName = d.doctorName;
    if (d.hospital !== undefined) appointment.hospital = d.hospital;
    if (d.specialization !== undefined) appointment.specialization = d.specialization;
    if (d.contactNumber !== undefined) appointment.contactNumber = d.contactNumber;
    if (d.appointmentAt !== undefined) appointment.appointmentAt = new Date(d.appointmentAt);
    if (d.purpose !== undefined) appointment.purpose = d.purpose;
    if (d.notes !== undefined) appointment.notes = d.notes;
    if (d.status !== undefined) appointment.status = d.status;

    await appointment.save();
    return res.json({ appointment });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to update appointment.' });
  }
});

router.delete('/:id', requireAuth, requireRole('patient'), async (req, res) => {
  const deleted = await Appointment.findOneAndDelete({
    _id: req.params.id,
    patientId: req.user._id
  });
  if (!deleted) return res.status(404).json({ error: 'Appointment not found.' });
  return res.json({ message: 'Appointment removed.' });
});

module.exports = router;
