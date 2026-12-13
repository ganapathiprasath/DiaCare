const cron = require('node-cron');
const User = require('../models/User');
const PatientProfile = require('../models/PatientProfile');
const Medicine = require('../models/Medicine');
const MedicationLog = require('../models/MedicationLog');
const GlucoseEntry = require('../models/GlucoseEntry');
const Appointment = require('../models/Appointment');
const CaretakerConnection = require('../models/CaretakerConnection');
const { createAndDispatchNotification } = require('./notificationService');
const { formatLocalDateString, formatLocalHHMM } = require('../utils/helpers');

function hhmmToMinutes(hhmm) {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return h * 60 + m;
}

async function processRemindersTick(now = new Date()) {
  const patients = await User.find({ role: 'patient' });

  for (const patient of patients) {
    const tz = patient.timezone || 'Asia/Kolkata';
    const localDate = formatLocalDateString(now, tz);
    const localHHMM = formatLocalHHMM(now, tz);
    const nowMinutes = hhmmToMinutes(localHHMM);
    const prefs = patient.notificationPreferences || {};

    const profile = await PatientProfile.findOne({ patientId: patient._id });

    // 1. Medicine due & missed-dose detection
    const activeMedicines = await Medicine.find({
      patientId: patient._id,
      active: true,
      startDate: { $lte: now },
      $or: [{ endDate: null }, { endDate: { $gte: new Date(`${localDate}T00:00:00.000Z`) } }]
    });

    for (const med of activeMedicines) {
      for (const schedTime of med.schedule) {
        const schedMinutes = hhmmToMinutes(schedTime);
        const diff = nowMinutes - schedMinutes;

        // Ensure today's log entry exists
        let log = await MedicationLog.findOne({
          patientId: patient._id,
          medicineId: med._id,
          scheduledDate: localDate,
          scheduledTime: schedTime
        });

        if (!log) {
          try {
            log = await MedicationLog.create({
              patientId: patient._id,
              medicineId: med._id,
              medicineNameSnapshot: med.medicineName,
              dosageSnapshot: med.dosage,
              scheduledDate: localDate,
              scheduledTime: schedTime,
              status: 'pending'
            });
          } catch (err) {
            if (err.code === 11000) {
              log = await MedicationLog.findOne({
                patientId: patient._id,
                medicineId: med._id,
                scheduledDate: localDate,
                scheduledTime: schedTime
              });
            }
          }
        }

        // Send due reminder within [0, 15] mins
        if (prefs.medicineReminders !== false && diff >= 0 && diff <= 15 && log?.status === 'pending') {
          await createAndDispatchNotification({
            recipientId: patient._id,
            patientId: patient._id,
            type: 'medicine_due',
            title: `Medicine Due: ${med.medicineName}`,
            message: `Scheduled dose (${med.dosage}) at ${schedTime}. ${med.instructions || ''}`.trim(),
            severity: 'info',
            dedupeKey: `med_due:${patient._id}:${med._id}:${localDate}:${schedTime}`,
            actionUrl: '/medicines'
          });
        }

        // Mark missed if overdue by > 60 mins and still pending
        if (diff > 60 && log && log.status === 'pending') {
          log.status = 'missed';
          await log.save();

          await createAndDispatchNotification({
            recipientId: patient._id,
            patientId: patient._id,
            type: 'medicine_missed',
            title: `Missed Dose: ${med.medicineName}`,
            message: `Your ${schedTime} dose (${med.dosage}) was marked missed. Do not double your next dose; consult your doctor if unsure.`,
            severity: 'warning',
            dedupeKey: `med_missed_patient:${patient._id}:${med._id}:${localDate}:${schedTime}`,
            actionUrl: '/medicines'
          });

          // Notify approved caretakers with receiveAlerts + viewMedications
          const connections = await CaretakerConnection.find({
            patientId: patient._id,
            status: 'active',
            'permissions.receiveAlerts': true,
            'permissions.viewMedications': true
          });

          for (const conn of connections) {
            if (conn.caretakerId) {
              await createAndDispatchNotification({
                recipientId: conn.caretakerId,
                patientId: patient._id,
                type: 'medicine_missed',
                title: `Missed Medicine Alert: ${patient.fullName}`,
                message: `${patient.fullName} missed ${med.medicineName} (${med.dosage}) scheduled for ${schedTime}.`,
                severity: 'warning',
                dedupeKey: `med_missed_caretaker:${conn.caretakerId}:${med._id}:${localDate}:${schedTime}`,
                actionUrl: '/caretaker'
              });
            }
          }
        }
      }
    }

    // 2. Meal reminders (Breakfast, Lunch, Dinner)
    if (prefs.mealReminders !== false && profile?.dietaryPreferences?.mealTimes) {
      const mealTimes = profile.dietaryPreferences.mealTimes;
      const mealSlots = [
        { key: 'breakfast', label: 'Breakfast', time: mealTimes.breakfast || '08:00' },
        { key: 'lunch', label: 'Lunch', time: mealTimes.lunch || '13:00' },
        { key: 'dinner', label: 'Dinner', time: mealTimes.dinner || '20:00' }
      ];

      for (const slot of mealSlots) {
        const diff = nowMinutes - hhmmToMinutes(slot.time);
        if (diff >= 0 && diff <= 10) {
          await createAndDispatchNotification({
            recipientId: patient._id,
            patientId: patient._id,
            type: 'meal_reminder',
            title: `${slot.label} Reminder`,
            message: `Time for your ${slot.label.toLowerCase()}. Open Daily Diet Plan to view today's balanced suggestion.`,
            severity: 'info',
            dedupeKey: `meal:${patient._id}:${slot.key}:${localDate}`,
            actionUrl: '/diet'
          });
        }
      }
    }

    // 3. Glucose check reminders
    const glucoseTimes = prefs.glucoseCheckTimes || ['07:00', '10:30', '14:30', '21:30'];
    for (const checkTime of glucoseTimes) {
      const diff = nowMinutes - hhmmToMinutes(checkTime);
      if (diff >= 0 && diff <= 10) {
        await createAndDispatchNotification({
          recipientId: patient._id,
          patientId: patient._id,
          type: 'glucose_reminder',
          title: 'Blood Glucose Check Reminder',
          message: `Scheduled glucose check (${checkTime}). Log your reading in Blood Glucose Monitor.`,
          severity: 'info',
          dedupeKey: `glucose_check:${patient._id}:${localDate}:${checkTime}`,
          actionUrl: '/glucose'
        });
      }
    }

    // 4. Water intake reminder (configurable interval between 08:00 and 21:00)
    if (prefs.waterReminders !== false && nowMinutes >= 8 * 60 && nowMinutes <= 21 * 60) {
      const interval = Math.max(30, Number(prefs.waterIntervalMinutes) || 120);
      const bucket = Math.floor((nowMinutes - 8 * 60) / interval);
      const minutesIntoBucket = (nowMinutes - 8 * 60) % interval;
      if (minutesIntoBucket <= 5) {
        await createAndDispatchNotification({
          recipientId: patient._id,
          patientId: patient._id,
          type: 'water_reminder',
          title: 'Hydration Reminder',
          message: 'Stay hydrated! Log your water intake towards today’s target.',
          severity: 'info',
          dedupeKey: `water:${patient._id}:${localDate}:b${bucket}`,
          actionUrl: '/water'
        });
      }
    }

    // 5. Missing daily glucose entry alert to caretaker after 20:00 local time
    if (nowMinutes >= 20 * 60) {
      const startOfLocalDay = new Date(now.getTime() - 18 * 60 * 60 * 1000);
      const recentReading = await GlucoseEntry.findOne({
        patientId: patient._id,
        recordedAt: { $gte: startOfLocalDay }
      });

      if (!recentReading) {
        const connections = await CaretakerConnection.find({
          patientId: patient._id,
          status: 'active',
          'permissions.receiveAlerts': true
        });
        for (const conn of connections) {
          if (conn.caretakerId) {
            await createAndDispatchNotification({
              recipientId: conn.caretakerId,
              patientId: patient._id,
              type: 'glucose_missing',
              title: `No Glucose Entry Today: ${patient.fullName}`,
              message: `${patient.fullName} has not logged a blood glucose reading today (${localDate}).`,
              severity: 'warning',
              dedupeKey: `glucose_missing:${conn.caretakerId}:${patient._id}:${localDate}`,
              actionUrl: '/caretaker'
            });
          }
        }
      }
    }

    // 6. Doctor appointment reminders (within next 24h)
    if (prefs.appointmentReminders !== false) {
      const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      const upcomingAppointments = await Appointment.find({
        patientId: patient._id,
        status: 'scheduled',
        reminderSent: false,
        appointmentAt: { $gte: now, $lte: in24Hours }
      });

      for (const appt of upcomingAppointments) {
        await createAndDispatchNotification({
          recipientId: patient._id,
          patientId: patient._id,
          type: 'appointment_reminder',
          title: `Upcoming Appointment: ${appt.doctorName}`,
          message: `You have an appointment at ${appt.hospital} for "${appt.purpose}" within 24 hours.`,
          severity: 'info',
          dedupeKey: `appt:${appt._id}`,
          actionUrl: '/appointments'
        });
        appt.reminderSent = true;
        await appt.save();
      }
    }
  }
}

let scheduledTask = null;

function startReminderScheduler() {
  if (scheduledTask) return scheduledTask;
  scheduledTask = cron.schedule('* * * * *', () => {
    processRemindersTick().catch((err) => {
      console.error('Reminder scheduler tick error:', err.message);
    });
  });
  return scheduledTask;
}

function stopReminderScheduler() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}

module.exports = {
  processRemindersTick,
  startReminderScheduler,
  stopReminderScheduler
};
