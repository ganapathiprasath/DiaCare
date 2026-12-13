/**
 * Clearly labelled demonstration account seeder.
 * Populates a demo Patient + Caretaker pair in MongoDB ONLY when explicitly invoked.
 * Never overwrites non-demo accounts.
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { connectDB } = require('../config/db');
const User = require('../models/User');
const PatientProfile = require('../models/PatientProfile');
const GlucoseEntry = require('../models/GlucoseEntry');
const Medicine = require('../models/Medicine');
const MedicationLog = require('../models/MedicationLog');
const WaterLog = require('../models/WaterLog');
const HbA1cRecord = require('../models/HbA1cRecord');
const Appointment = require('../models/Appointment');
const CaretakerConnection = require('../models/CaretakerConnection');
const DietPlan = require('../models/DietPlan');
const { classifyGlucoseReading, formatLocalDateString } = require('../utils/helpers');
const { generateRuleBasedMealPlan } = require('../services/dietEngine');

async function seedDemoData() {
  const existingDemo = await User.findOne({ email: 'demo.patient@diacare.app' });
  if (existingDemo) {
    console.log('Demo accounts already exist in MongoDB. Skipping overwrite.');
    return;
  }

  const passwordHash = await bcrypt.hash('DemoPass123!', 12);

  const patient = await User.create({
    fullName: 'Ananya Sharma (Demo Patient)',
    email: 'demo.patient@diacare.app',
    mobileNumber: '+91 98765 43210',
    passwordHash,
    role: 'patient',
    age: 52,
    gender: 'female',
    emergencyContact: {
      name: 'Rajesh Sharma',
      relationship: 'Spouse',
      phone: '+91 98765 43211'
    },
    timezone: 'Asia/Kolkata',
    isDemo: true
  });

  const caretaker = await User.create({
    fullName: 'Rajesh Sharma (Demo Caretaker)',
    email: 'demo.caretaker@diacare.app',
    mobileNumber: '+91 98765 43211',
    passwordHash,
    role: 'caretaker',
    age: 55,
    gender: 'male',
    timezone: 'Asia/Kolkata',
    isDemo: true
  });

  const profile = await PatientProfile.create({
    patientId: patient._id,
    diabetesType: 'Type 2',
    heightCm: 162,
    weightKg: 68,
    existingConditions: ['Mild Hypertension'],
    targetRanges: {
      fastingMin: 80,
      fastingMax: 130,
      postMealMin: 90,
      postMealMax: 180,
      bedtimeMin: 90,
      bedtimeMax: 150,
      criticalLow: 70,
      criticalHigh: 250
    },
    clinicianVerifiedTargets: true,
    dietaryPreferences: {
      dietStyle: 'vegetarian',
      cuisineFocus: 'south_indian',
      allergies: ['peanuts'],
      restrictions: ['low_sodium'],
      weightGoal: 'lose_weight',
      clinicianDietaryNotes: 'Prefer high-fibre whole grains and moderate portion of brown rice or millets.'
    },
    waterTargetMl: 2000,
    primaryDoctor: {
      name: 'Dr. Kavitha Iyer',
      hospital: 'City Endocrine & Diabetes Care',
      phone: '+91 44 2815 9000',
      specialization: 'Endocrinologist'
    },
    setupCompleted: true
  });

  // Sample glucose readings across past 7 days
  const now = new Date();
  const sampleReadings = [
    { daysAgo: 6, hour: 7, val: 128, type: 'fasting', notes: 'Morning fasting check' },
    { daysAgo: 6, hour: 14, val: 168, type: 'after_lunch', notes: '2h post lunch' },
    { daysAgo: 5, hour: 7, val: 122, type: 'fasting', notes: '' },
    { daysAgo: 5, hour: 21, val: 142, type: 'bedtime', notes: '' },
    { daysAgo: 4, hour: 7, val: 134, type: 'fasting', notes: 'Slightly elevated' },
    { daysAgo: 4, hour: 10, val: 174, type: 'after_breakfast', notes: '' },
    { daysAgo: 3, hour: 7, val: 118, type: 'fasting', notes: '' },
    { daysAgo: 3, hour: 14, val: 160, type: 'after_lunch', notes: '' },
    { daysAgo: 2, hour: 7, val: 115, type: 'fasting', notes: 'Walked 25 mins' },
    { daysAgo: 2, hour: 20, val: 152, type: 'after_dinner', notes: '' },
    { daysAgo: 1, hour: 7, val: 119, type: 'fasting', notes: '' },
    { daysAgo: 1, hour: 14, val: 156, type: 'after_lunch', notes: '' },
    { daysAgo: 0, hour: 7, val: 114, type: 'fasting', notes: 'Morning reading' }
  ];

  for (const r of sampleReadings) {
    const dt = new Date(now.getTime() - r.daysAgo * 24 * 60 * 60 * 1000);
    dt.setUTCHours(r.hour - 5, 30, 0, 0);
    const { rangeStatus } = classifyGlucoseReading(r.val, r.type, profile.targetRanges);
    await GlucoseEntry.create({
      patientId: patient._id,
      glucoseValue: r.val,
      readingType: r.type,
      recordedAt: dt,
      notes: r.notes,
      rangeStatus
    });
  }

  // Sample prescribed medicines (demonstration placeholders)
  const med1 = await Medicine.create({
    patientId: patient._id,
    medicineName: 'Sample Oral Medication A',
    dosage: 'As prescribed',
    medicineType: 'Tablet',
    frequency: 'Twice daily',
    schedule: ['08:00', '20:00'],
    startDate: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
    instructions: 'After breakfast and dinner (Demo)',
    prescribingDoctor: 'Dr. Kavitha Iyer',
    active: true
  });

  const med2 = await Medicine.create({
    patientId: patient._id,
    medicineName: 'Sample Morning Support B',
    dosage: 'As prescribed',
    medicineType: 'Tablet',
    frequency: 'Once daily',
    schedule: ['07:00'],
    startDate: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
    instructions: 'Before breakfast (Demo)',
    prescribingDoctor: 'Dr. Kavitha Iyer',
    active: true
  });

  const todayStr = formatLocalDateString(now, 'Asia/Kolkata');
  await MedicationLog.create({
    patientId: patient._id,
    medicineId: med2._id,
    medicineNameSnapshot: med2.medicineName,
    dosageSnapshot: med2.dosage,
    scheduledDate: todayStr,
    scheduledTime: '07:00',
    status: 'taken',
    actualTakenAt: new Date()
  });

  await WaterLog.create({
    patientId: patient._id,
    date: todayStr,
    amountMl: 500,
    source: 'quick_500'
  });

  await HbA1cRecord.create([
    {
      patientId: patient._id,
      valuePercent: 7.4,
      testedAt: new Date(now.getTime() - 95 * 24 * 60 * 60 * 1000),
      labName: 'Metro Diagnostics (Demo)'
    },
    {
      patientId: patient._id,
      valuePercent: 6.9,
      testedAt: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000),
      labName: 'Metro Diagnostics (Demo)'
    }
  ]);

  await Appointment.create({
    patientId: patient._id,
    doctorName: 'Dr. Kavitha Iyer',
    hospital: 'City Endocrine & Diabetes Care',
    specialization: 'Endocrinologist',
    contactNumber: '+91 44 2815 9000',
    appointmentAt: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000),
    purpose: 'Quarterly diabetes & HbA1c review',
    notes: 'Bring 30-day DiaCare PDF report'
  });

  const generatedDiet = generateRuleBasedMealPlan({ dateStr: todayStr, profile });
  await DietPlan.create({
    patientId: patient._id,
    date: todayStr,
    meals: generatedDiet.meals,
    engineMode: generatedDiet.engineMode,
    safetyNotice: generatedDiet.safetyNotice
  });

  await CaretakerConnection.create({
    patientId: patient._id,
    caretakerId: caretaker._id,
    caretakerEmail: caretaker.email,
    relationship: 'Spouse',
    inviteCode: 'DC-DEMO01',
    status: 'active',
    approvedAt: new Date()
  });

  console.log('Seeded Demo Patient (demo.patient@diacare.app / DemoPass123!) and Demo Caretaker (demo.caretaker@diacare.app / DemoPass123!).');
}

if (require.main === module) {
  (async () => {
    await connectDB();
    await seedDemoData();
    process.exit(0);
  })();
}

module.exports = { seedDemoData };
