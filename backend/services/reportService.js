const PDFDocument = require('pdfkit');
const GlucoseEntry = require('../models/GlucoseEntry');
const MedicationLog = require('../models/MedicationLog');
const MealLog = require('../models/MealLog');
const WaterLog = require('../models/WaterLog');
const HbA1cRecord = require('../models/HbA1cRecord');
const PatientProfile = require('../models/PatientProfile');
const User = require('../models/User');
const { formatLocalDateString } = require('../utils/helpers');

function computeGlucoseSummary(entries) {
  if (!entries || entries.length === 0) {
    return {
      totalReadings: 0,
      averageGlucose: null,
      fastingAverage: null,
      postMealAverage: null,
      highestReading: null,
      lowestReading: null,
      withinTargetCount: 0,
      withinTargetPercent: null,
      hasData: false
    };
  }

  const values = entries.map((e) => e.glucoseValue);
  const sum = values.reduce((a, b) => a + b, 0);

  const fastingEntries = entries.filter((e) =>
    ['fasting', 'before_breakfast'].includes(e.readingType)
  );
  const postMealEntries = entries.filter((e) =>
    ['after_breakfast', 'after_lunch', 'after_dinner'].includes(e.readingType)
  );

  const highest = entries.reduce((max, e) => (e.glucoseValue > max.glucoseValue ? e : max), entries[0]);
  const lowest = entries.reduce((min, e) => (e.glucoseValue < min.glucoseValue ? e : min), entries[0]);
  const withinTargetCount = entries.filter((e) => e.rangeStatus === 'within_target').length;

  return {
    totalReadings: entries.length,
    averageGlucose: Math.round(sum / entries.length),
    fastingAverage:
      fastingEntries.length > 0
        ? Math.round(fastingEntries.reduce((a, b) => a + b.glucoseValue, 0) / fastingEntries.length)
        : null,
    postMealAverage:
      postMealEntries.length > 0
        ? Math.round(postMealEntries.reduce((a, b) => a + b.glucoseValue, 0) / postMealEntries.length)
        : null,
    highestReading: {
      value: highest.glucoseValue,
      readingType: highest.readingType,
      recordedAt: highest.recordedAt
    },
    lowestReading: {
      value: lowest.glucoseValue,
      readingType: lowest.readingType,
      recordedAt: lowest.recordedAt
    },
    withinTargetCount,
    withinTargetPercent: Math.round((withinTargetCount / entries.length) * 100),
    hasData: true
  };
}

function computeMedicationSummary(logs) {
  const taken = logs.filter((l) => l.status === 'taken').length;
  const skipped = logs.filter((l) => l.status === 'skipped').length;
  const missed = logs.filter((l) => l.status === 'missed').length;
  const pending = logs.filter((l) => l.status === 'pending').length;
  const decidedTotal = taken + skipped + missed;

  return {
    totalScheduled: logs.length,
    taken,
    skipped,
    missed,
    pending,
    adherencePercent: decidedTotal > 0 ? Math.round((taken / decidedTotal) * 100) : null
  };
}

async function generateReportData(patientId, period = 'weekly') {
  const user = await User.findById(patientId);
  const profile = await PatientProfile.findOne({ patientId });
  const tz = user?.timezone || 'Asia/Kolkata';

  const now = new Date();
  let days = 7;
  if (period === 'daily') days = 1;
  if (period === 'monthly') days = 30;

  const endDateStr = formatLocalDateString(now, tz);
  const startMs = now.getTime() - (days - 1) * 24 * 60 * 60 * 1000;
  const startDate = new Date(startMs);
  const startDateStr = formatLocalDateString(startDate, tz);

  const queryStart = new Date(`${startDateStr}T00:00:00.000Z`);
  // Pad by 1 day on both ends for UTC/timezone boundary, then filter or use date strings where stored
  const paddedStart = new Date(queryStart.getTime() - 24 * 60 * 60 * 1000);

  const [glucoseEntriesRaw, medLogs, mealLogs, waterLogs, hba1cRecords] = await Promise.all([
    GlucoseEntry.find({
      patientId,
      recordedAt: { $gte: paddedStart, $lte: now }
    }).sort({ recordedAt: 1 }),
    MedicationLog.find({
      patientId,
      scheduledDate: { $gte: startDateStr, $lte: endDateStr }
    }).sort({ scheduledDate: 1, scheduledTime: 1 }),
    MealLog.find({
      patientId,
      date: { $gte: startDateStr, $lte: endDateStr }
    }).sort({ date: 1, completedAt: 1 }),
    WaterLog.find({
      patientId,
      date: { $gte: startDateStr, $lte: endDateStr }
    }).sort({ date: 1 }),
    HbA1cRecord.find({ patientId }).sort({ testedAt: -1 }).limit(12)
  ]);

  const glucoseEntries = glucoseEntriesRaw.filter((entry) => {
    const d = formatLocalDateString(entry.recordedAt, tz);
    return d >= startDateStr && d <= endDateStr;
  });

  // Build explicit day-by-day series distinguishing missing readings from actual measurements
  const dailySeries = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const dStr = formatLocalDateString(d, tz);

    const dayGlucose = glucoseEntries.filter((g) => formatLocalDateString(g.recordedAt, tz) === dStr);
    const dayFasting = dayGlucose.filter((g) => ['fasting', 'before_breakfast'].includes(g.readingType));
    const dayPostMeal = dayGlucose.filter((g) =>
      ['after_breakfast', 'after_lunch', 'after_dinner'].includes(g.readingType)
    );
    const dayWater = waterLogs.filter((w) => w.date === dStr).reduce((acc, w) => acc + w.amountMl, 0);
    const dayMeals = mealLogs.filter((m) => m.date === dStr).length;
    const dayMedLogs = medLogs.filter((l) => l.scheduledDate === dStr);
    const dayMedTaken = dayMedLogs.filter((l) => l.status === 'taken').length;

    dailySeries.push({
      date: dStr,
      readingsCount: dayGlucose.length,
      averageGlucose:
        dayGlucose.length > 0
          ? Math.round(dayGlucose.reduce((a, b) => a + b.glucoseValue, 0) / dayGlucose.length)
          : null,
      fastingAvg:
        dayFasting.length > 0
          ? Math.round(dayFasting.reduce((a, b) => a + b.glucoseValue, 0) / dayFasting.length)
          : null,
      postMealAvg:
        dayPostMeal.length > 0
          ? Math.round(dayPostMeal.reduce((a, b) => a + b.glucoseValue, 0) / dayPostMeal.length)
          : null,
      waterMl: dayWater,
      mealsCompleted: dayMeals,
      medicinesTaken: dayMedTaken,
      medicinesScheduled: dayMedLogs.length,
      missingGlucoseData: dayGlucose.length === 0
    });
  }

  const totalWaterMl = waterLogs.reduce((acc, w) => acc + w.amountMl, 0);
  const daysWithWater = new Set(waterLogs.map((w) => w.date)).size;

  return {
    period,
    startDate: startDateStr,
    endDate: endDateStr,
    patient: {
      fullName: user?.fullName || 'Patient',
      diabetesType: profile?.diabetesType || 'Not specified',
      targetRanges: profile?.targetRanges || {},
      waterTargetMl: profile?.waterTargetMl || 2000
    },
    glucoseSummary: computeGlucoseSummary(glucoseEntries),
    glucoseEntries,
    medicationSummary: computeMedicationSummary(medLogs),
    medicationLogs: medLogs,
    mealSummary: {
      totalCompletedMeals: mealLogs.length,
      daysTracked: new Set(mealLogs.map((m) => m.date)).size
    },
    waterSummary: {
      totalWaterMl,
      averageDailyMlOnTrackedDays: daysWithWater > 0 ? Math.round(totalWaterMl / daysWithWater) : null,
      daysTracked: daysWithWater,
      dailyTargetMl: profile?.waterTargetMl || 2000
    },
    hba1cHistory: hba1cRecords,
    dailySeries,
    dataCompletenessNote:
      'Null or "No reading recorded" entries indicate days/slots without logged data and are never estimated or fabricated.'
  };
}

function buildReportPdfBuffer(report) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 45, size: 'A4' });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header
    doc
      .fontSize(20)
      .fillColor('#0f766e')
      .text('DiaCare — Consultation Health Report', { align: 'left' });
    doc
      .fontSize(10)
      .fillColor('#475569')
      .text(
        `Report Period: ${report.period.toUpperCase()} (${report.startDate} to ${report.endDate})   |   Generated: ${new Date().toISOString().slice(0, 10)}`
      );
    doc.moveDown(0.8);

    // Patient Info
    doc.fontSize(12).fillColor('#0f172a').text('Patient Summary');
    doc
      .fontSize(10)
      .fillColor('#334155')
      .text(`Name: ${report.patient.fullName}`)
      .text(`Diabetes Type: ${report.patient.diabetesType}`)
      .text(
        `Clinician Target Range: Fasting ${report.patient.targetRanges.fastingMin ?? 80}-${report.patient.targetRanges.fastingMax ?? 130} mg/dL | Post-Meal ${report.patient.targetRanges.postMealMin ?? 90}-${report.patient.targetRanges.postMealMax ?? 180} mg/dL`
      );
    doc.moveDown(0.8);

    // Glucose Summary
    const g = report.glucoseSummary;
    doc.fontSize(12).fillColor('#0f766e').text('Blood Glucose Summary');
    if (!g.hasData) {
      doc.fontSize(10).fillColor('#64748b').text('No blood glucose readings recorded during this period.');
    } else {
      doc
        .fontSize(10)
        .fillColor('#334155')
        .text(`Total Recorded Readings: ${g.totalReadings}`)
        .text(`Overall Average Glucose: ${g.averageGlucose} mg/dL`)
        .text(
          `Fasting Average: ${g.fastingAverage !== null ? `${g.fastingAverage} mg/dL` : 'No fasting readings recorded'}`
        )
        .text(
          `Post-Meal Average: ${g.postMealAverage !== null ? `${g.postMealAverage} mg/dL` : 'No post-meal readings recorded'}`
        )
        .text(`Highest Reading: ${g.highestReading.value} mg/dL (${g.highestReading.readingType})`)
        .text(`Lowest Reading: ${g.lowestReading.value} mg/dL (${g.lowestReading.readingType})`)
        .text(`Within Target Range: ${g.withinTargetPercent}% (${g.withinTargetCount}/${g.totalReadings})`);
    }
    doc.moveDown(0.8);

    // Medication Summary
    const m = report.medicationSummary;
    doc.fontSize(12).fillColor('#0f766e').text('Medication Adherence');
    doc
      .fontSize(10)
      .fillColor('#334155')
      .text(
        `Scheduled Doses: ${m.totalScheduled} | Taken: ${m.taken} | Skipped: ${m.skipped} | Missed: ${m.missed} | Pending: ${m.pending}`
      )
      .text(
        `Adherence Rate: ${m.adherencePercent !== null ? `${m.adherencePercent}%` : 'No completed/missed dose logs recorded'}`
      );
    doc.moveDown(0.8);

    // Meals & Water
    doc.fontSize(12).fillColor('#0f766e').text('Nutrition & Hydration');
    doc
      .fontSize(10)
      .fillColor('#334155')
      .text(`Meals Logged Completed: ${report.mealSummary.totalCompletedMeals} across ${report.mealSummary.daysTracked} day(s)`)
      .text(
        `Water Logged: ${(report.waterSummary.totalWaterMl / 1000).toFixed(2)} L total (Daily target: ${(report.waterSummary.dailyTargetMl / 1000).toFixed(2)} L)`
      );
    doc.moveDown(0.8);

    // HbA1c History
    doc.fontSize(12).fillColor('#0f766e').text('HbA1c History');
    if (report.hba1cHistory.length === 0) {
      doc.fontSize(10).fillColor('#64748b').text('No HbA1c lab records entered.');
    } else {
      for (const rec of report.hba1cHistory.slice(0, 6)) {
        doc
          .fontSize(10)
          .fillColor('#334155')
          .text(
            `• ${new Date(rec.testedAt).toISOString().slice(0, 10)}: ${rec.valuePercent}% ${rec.labName ? `(${rec.labName})` : ''}`
          );
      }
    }
    doc.moveDown(0.8);

    // Daily Breakdown Table
    doc.fontSize(12).fillColor('#0f766e').text('Daily Log Breakdown');
    doc.fontSize(9).fillColor('#475569').text('Date | Readings | Avg (mg/dL) | Fasting | Post-Meal | Meds Taken | Water (ml)');
    for (const day of report.dailySeries.slice(-14)) {
      doc
        .fontSize(9)
        .fillColor('#1e293b')
        .text(
          `${day.date} | ${day.readingsCount} | ${day.averageGlucose ?? 'No data'} | ${day.fastingAvg ?? '—'} | ${day.postMealAvg ?? '—'} | ${day.medicinesTaken}/${day.medicinesScheduled} | ${day.waterMl} ml`
        );
    }

    doc.moveDown(1);
    doc
      .fontSize(8)
      .fillColor('#64748b')
      .text(
        'Disclaimer: DiaCare is a patient tracking and support platform, not a medical device or substitute for clinician judgment. Missing readings are explicitly marked and never interpolated.'
      );

    doc.end();
  });
}

module.exports = {
  generateReportData,
  buildReportPdfBuffer
};
