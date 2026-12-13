const AuditLog = require('../models/AuditLog');

async function recordAudit({ actorId, patientId = null, action, entityType, entityId = '', details = '' }) {
  try {
    await AuditLog.create({
      actorId,
      patientId,
      action,
      entityType,
      entityId: entityId ? String(entityId) : '',
      details
    });
  } catch {
    // Non-blocking audit logging
  }
}

function formatLocalDateString(date = new Date(), timeZone = 'Asia/Kolkata') {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fallback below
  }
  return date.toISOString().slice(0, 10);
}

function formatLocalHHMM(date = new Date(), timeZone = 'Asia/Kolkata') {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(date);
    const h = parts.find((p) => p.type === 'hour')?.value;
    const min = parts.find((p) => p.type === 'minute')?.value;
    if (h && min) return `${h}:${min}`;
  } catch {
    // fallback below
  }
  return date.toISOString().slice(11, 16);
}

function classifyGlucoseReading(glucoseValue, readingType, targetRanges = {}) {
  const criticalLow = targetRanges.criticalLow ?? 70;
  const criticalHigh = targetRanges.criticalHigh ?? 250;

  let min = targetRanges.fastingMin ?? 80;
  let max = targetRanges.fastingMax ?? 130;

  if (['after_breakfast', 'after_lunch', 'after_dinner'].includes(readingType)) {
    min = targetRanges.postMealMin ?? 90;
    max = targetRanges.postMealMax ?? 180;
  } else if (readingType === 'bedtime') {
    min = targetRanges.bedtimeMin ?? 90;
    max = targetRanges.bedtimeMax ?? 150;
  } else if (['before_breakfast', 'before_lunch', 'before_dinner'].includes(readingType)) {
    min = targetRanges.fastingMin ?? 80;
    max = targetRanges.fastingMax ?? 130;
  }

  if (glucoseValue < criticalLow) {
    return { rangeStatus: 'critical_low', targetMin: min, targetMax: max };
  }
  if (glucoseValue > criticalHigh) {
    return { rangeStatus: 'critical_high', targetMin: min, targetMax: max };
  }
  if (glucoseValue < min) {
    return { rangeStatus: 'below_target', targetMin: min, targetMax: max };
  }
  if (glucoseValue > max) {
    return { rangeStatus: 'above_target', targetMin: min, targetMax: max };
  }
  return { rangeStatus: 'within_target', targetMin: min, targetMax: max };
}

module.exports = {
  recordAudit,
  formatLocalDateString,
  formatLocalHHMM,
  classifyGlucoseReading
};
