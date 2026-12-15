const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { createApp } = require('../app');
const { connectDB } = require('../config/db');
const { processRemindersTick } = require('../services/reminderScheduler');
const Notification = require('../models/Notification');
const { formatLocalDateString } = require('../utils/helpers');

let mongod;
let app;

before(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
  app = createApp();
});

after(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('DiaCare Full-Stack Backend API & MongoDB Integration', () => {
  let patientToken;
  let patientId;
  let caretakerToken;
  let glucoseId;
  let medicineId;
  let inviteCode;
  let connectionId;

  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
  });

  it('registers patient, selects role, updates profile & allergies', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      fullName: 'Meera Nair',
      age: 48,
      gender: 'female',
      email: 'meera@example.com',
      mobileNumber: '9876543210',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      diabetesType: 'Type 2',
      heightCm: 160,
      weightKg: 64
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.body.token);
    patientToken = reg.body.token;
    patientId = reg.body.user._id;

    const roleRes = await request(app)
      .post('/api/auth/role')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ role: 'patient' });
    assert.equal(roleRes.status, 200);
    patientToken = roleRes.body.token;

    const profRes = await request(app)
      .put('/api/users/profile')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        diabetesType: 'Type 2',
        waterTargetMl: 2200,
        clinicianVerifiedTargets: true,
        targetRanges: {
          fastingMin: 80,
          fastingMax: 130,
          postMealMin: 90,
          postMealMax: 180,
          criticalLow: 70,
          criticalHigh: 250
        },
        dietaryPreferences: {
          dietStyle: 'vegetarian',
          cuisineFocus: 'south_indian',
          allergies: ['dairy', 'peanuts'],
          restrictions: ['low_sodium'],
          weightGoal: 'lose_weight'
        },
        setupCompleted: true
      });

    assert.equal(profRes.status, 200);
    assert.equal(profRes.body.patientProfile.waterTargetMl, 2200);
    assert.deepEqual(profRes.body.patientProfile.dietaryPreferences.allergies, ['dairy', 'peanuts']);
  });

  it('creates, edits, analyzes, and deletes glucose readings in MongoDB', async () => {
    const createRes = await request(app)
      .post('/api/glucose')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        glucoseValue: 124,
        readingType: 'fasting',
        recordedAt: new Date().toISOString(),
        notes: 'Morning fasting test'
      });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.entry.rangeStatus, 'within_target');
    glucoseId = createRes.body.entry._id;

    const editRes = await request(app)
      .put(`/api/glucose/${glucoseId}`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ glucoseValue: 145, notes: 'Corrected reading' });
    assert.equal(editRes.status, 200);
    assert.equal(editRes.body.entry.rangeStatus, 'above_target');

    const listRes = await request(app)
      .get('/api/glucose?range=weekly')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.analytics.totalReadings, 1);
    assert.equal(listRes.body.analytics.averageGlucose, 145);

    // Add a second reading and delete the first one to verify deletion
    const secondRes = await request(app)
      .post('/api/glucose')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        glucoseValue: 118,
        readingType: 'fasting',
        recordedAt: new Date().toISOString()
      });
    assert.equal(secondRes.status, 201);

    const delRes = await request(app)
      .delete(`/api/glucose/${glucoseId}`)
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(delRes.status, 200);
  });

  it('generates allergy-safe daily diet plan, replaces a meal, and logs completion', async () => {
    const dietRes = await request(app)
      .get('/api/diet/today')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(dietRes.status, 200);
    const meals = dietRes.body.dietPlan.meals;
    assert.equal(meals.length, 6);

    // Verify dairy-allergic patient does not receive curd/paneer/buttermilk suggestions
    const allText = meals.map((m) => `${m.title} ${m.foods.join(' ')}`).join(' ').toLowerCase();
    assert.equal(allText.includes('curd'), false);
    assert.equal(allText.includes('paneer'), false);

    const replaceRes = await request(app)
      .post('/api/diet/replace-meal')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ slot: 'breakfast' });
    assert.equal(replaceRes.status, 200);

    const logRes = await request(app)
      .post('/api/meals/log')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ slot: 'breakfast', completed: true });
    assert.equal(logRes.status, 201);
    assert.equal(
      logRes.body.dietPlan.meals.find((m) => m.slot === 'breakfast').completed,
      true
    );
  });

  it('manages prescribed medicines, medication logs, water, HbA1c, and appointments', async () => {
    const medRes = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        medicineName: 'Metformin Test',
        dosage: '500 mg',
        medicineType: 'Tablet',
        frequency: 'Twice daily',
        schedule: ['08:00', '20:00'],
        startDate: new Date().toISOString(),
        instructions: 'After meals',
        prescribingDoctor: 'Dr. Rao'
      });
    assert.equal(medRes.status, 201);
    medicineId = medRes.body.medicine._id;

    const doseRes = await request(app)
      .post('/api/medication-logs')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        medicineId,
        scheduledTime: '08:00',
        status: 'taken'
      });
    assert.equal(doseRes.status, 201);
    assert.equal(doseRes.body.log.status, 'taken');
    assert.ok(doseRes.body.log.actualTakenAt);

    const waterRes = await request(app)
      .post('/api/water')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ amountMl: 500, source: 'quick_500' });
    assert.equal(waterRes.status, 201);

    const hba1cRes = await request(app)
      .post('/api/users/hba1c')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ valuePercent: 6.8, testedAt: new Date().toISOString(), labName: 'City Lab' });
    assert.equal(hba1cRes.status, 201);

    const apptRes = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        doctorName: 'Dr. Rao',
        hospital: 'Care Clinic',
        appointmentAt: new Date(Date.now() + 86400000).toISOString(),
        purpose: 'Routine Checkup'
      });
    assert.equal(apptRes.status, 201);
  });

  it('enforces caretaker invite -> consent approval -> read-only monitoring -> revocation', async () => {
    const careReg = await request(app).post('/api/auth/register').send({
      fullName: 'Arjun Nair',
      email: 'arjun@example.com',
      mobileNumber: '9876543222',
      password: 'Password123!',
      role: 'caretaker'
    });
    assert.equal(careReg.status, 201);
    caretakerToken = careReg.body.token;

    // Caretaker cannot access patient glucose before connection
    const blockedBefore = await request(app)
      .get(`/api/glucose?patientId=${patientId}`)
      .set('Authorization', `Bearer ${caretakerToken}`);
    assert.equal(blockedBefore.status, 403);

    // Patient invites caretaker
    const inviteRes = await request(app)
      .post('/api/caretaker/invite')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ caretakerEmail: 'arjun@example.com', relationship: 'Son' });
    assert.equal(inviteRes.status, 201);
    inviteCode = inviteRes.body.connection.inviteCode;
    connectionId = inviteRes.body.connection._id;

    // Caretaker accepts invite -> still pending patient approval!
    const acceptRes = await request(app)
      .post('/api/caretaker/accept-invite')
      .set('Authorization', `Bearer ${caretakerToken}`)
      .send({ inviteCode });
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.body.connection.status, 'pending_patient_approval');

    const blockedPending = await request(app)
      .get(`/api/caretaker/patients/${patientId}`)
      .set('Authorization', `Bearer ${caretakerToken}`);
    assert.equal(blockedPending.status, 403);

    // Patient approves access
    const approveRes = await request(app)
      .post(`/api/caretaker/approve/${connectionId}`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({});
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.connection.status, 'active');

    // Caretaker can now read patient summary, but CANNOT add or edit prescriptions/readings
    const monitorRes = await request(app)
      .get(`/api/caretaker/patients/${patientId}`)
      .set('Authorization', `Bearer ${caretakerToken}`);
    assert.equal(monitorRes.status, 200);
    assert.equal(monitorRes.body.patient.fullName, 'Meera Nair');

    const forbiddenEdit = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${caretakerToken}`)
      .send({
        medicineName: 'Unauthorized Med',
        dosage: '10 mg',
        frequency: 'Daily',
        schedule: ['09:00'],
        startDate: new Date().toISOString()
      });
    assert.equal(forbiddenEdit.status, 403);

    // Skipped dose sends alert to approved caretaker
    const skipRes = await request(app)
      .post('/api/medication-logs')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ medicineId, scheduledTime: '20:00', status: 'skipped' });
    assert.equal(skipRes.status, 201);
    assert.ok(skipRes.body.safetyMessage.includes('Never double'));

    const caretakerNotifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${caretakerToken}`);
    assert.equal(caretakerNotifs.status, 200);
    assert.ok(caretakerNotifs.body.notifications.some((n) => n.type === 'medicine_missed'));

    // Patient revokes access -> caretaker blocked again
    const revokeRes = await request(app)
      .post(`/api/caretaker/revoke/${connectionId}`)
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(revokeRes.status, 200);

    const blockedAfter = await request(app)
      .get(`/api/caretaker/patients/${patientId}`)
      .set('Authorization', `Bearer ${caretakerToken}`);
    assert.equal(blockedAfter.status, 403);
  });

  it('generates reports and valid PDF consultation export', async () => {
    const weekly = await request(app)
      .get('/api/reports/weekly')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(weekly.status, 200);
    assert.equal(weekly.body.dailySeries.length, 7);

    const pdf = await request(app)
      .get('/api/reports/export/pdf?period=weekly')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(pdf.status, 200);
    assert.equal(pdf.headers['content-type'], 'application/pdf');
    assert.ok(pdf.body.toString('utf8', 0, 4).includes('%PDF'));
  });

  it('deduplicates scheduled reminders across repeated ticks', async () => {
    const now = new Date();
    const tz = 'Asia/Kolkata';
    const localDate = formatLocalDateString(now, tz);

    // Force a medicine scheduled right now by adding one for current local HH:mm
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(now);
    const curHHMM = `${parts.find((p) => p.type === 'hour').value}:${parts.find((p) => p.type === 'minute').value}`;

    const medRes = await request(app)
      .post('/api/medicines')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        medicineName: 'Immediate Reminder Med',
        dosage: '10 mg',
        frequency: 'Daily',
        schedule: [curHHMM],
        startDate: new Date(Date.now() - 86400000).toISOString()
      });
    assert.equal(medRes.status, 201);

    await processRemindersTick(now);
    await processRemindersTick(now);

    const matching = await Notification.find({
      recipientId: patientId,
      dedupeKey: `med_due:${patientId}:${medRes.body.medicine._id}:${localDate}:${curHHMM}`
    });
    assert.equal(matching.length, 1);
  });

  it('persists AI care assistant chat history, respects allergies, and blocks caretaker access', async () => {
    const ctxRes = await request(app)
      .get('/api/ai/context')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(ctxRes.status, 200);
    assert.deepEqual(ctxRes.body.context.allergies, ['dairy', 'peanuts']);

    const chatRes = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ message: 'Plan my breakfast diet today' });
    assert.equal(chatRes.status, 201);
    assert.ok(chatRes.body.assistantMessage.content.length > 20);
    assert.equal(chatRes.body.assistantMessage.content.toLowerCase().includes('curd'), false);

    const historyRes = await request(app)
      .get('/api/ai/context')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(historyRes.body.messages.length, 2);

    const forbiddenAi = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${caretakerToken}`)
      .send({ message: 'Hello' });
    assert.equal(forbiddenAi.status, 403);

    const clearRes = await request(app)
      .delete('/api/ai/history')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(clearRes.status, 200);
  });
});
