const User = require('../models/User');
const PatientProfile = require('../models/PatientProfile');
const GlucoseEntry = require('../models/GlucoseEntry');
const Medicine = require('../models/Medicine');
const MedicationLog = require('../models/MedicationLog');
const DietPlan = require('../models/DietPlan');
const WaterLog = require('../models/WaterLog');
const Appointment = require('../models/Appointment');
const HbA1cRecord = require('../models/HbA1cRecord');
const { formatLocalDateString } = require('../utils/helpers');
const { generateRuleBasedMealPlan, getAlternativesForSlot } = require('./dietEngine');

async function gatherPatientContext(patientId) {
  const user = await User.findById(patientId);
  const profile = await PatientProfile.findOne({ patientId });
  const tz = user?.timezone || 'Asia/Kolkata';
  const todayStr = formatLocalDateString(new Date(), tz);
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    recentGlucose,
    weekGlucose,
    medicines,
    todayMedLogs,
    todayDiet,
    todayWaterLogs,
    upcomingAppointments,
    latestHbA1c
  ] = await Promise.all([
    GlucoseEntry.find({ patientId }).sort({ recordedAt: -1 }).limit(8),
    GlucoseEntry.find({ patientId, recordedAt: { $gte: sevenDaysAgo } }).sort({ recordedAt: -1 }),
    Medicine.find({ patientId, active: true }),
    MedicationLog.find({ patientId, scheduledDate: todayStr }),
    DietPlan.findOne({ patientId, date: todayStr }),
    WaterLog.find({ patientId, date: todayStr }),
    Appointment.find({ patientId, status: 'scheduled', appointmentAt: { $gte: new Date() } })
      .sort({ appointmentAt: 1 })
      .limit(3),
    HbA1cRecord.findOne({ patientId }).sort({ testedAt: -1 })
  ]);

  const latestGlucose = recentGlucose[0] || null;
  const weekAvg =
    weekGlucose.length > 0
      ? Math.round(weekGlucose.reduce((s, e) => s + e.glucoseValue, 0) / weekGlucose.length)
      : null;

  const scheduleStatus = [];
  for (const med of medicines) {
    for (const time of med.schedule) {
      const log = todayMedLogs.find(
        (l) => l.medicineId.toString() === med._id.toString() && l.scheduledTime === time
      );
      scheduleStatus.push({
        medicineName: med.medicineName,
        dosage: med.dosage,
        scheduledTime: time,
        instructions: med.instructions,
        status: log?.status || 'pending'
      });
    }
  }
  scheduleStatus.sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

  const waterConsumedMl = todayWaterLogs.reduce((s, w) => s + w.amountMl, 0);
  const waterTargetMl = profile?.waterTargetMl || 2000;

  return {
    todayStr,
    patientName: user?.fullName || 'Patient',
    age: user?.age || null,
    diabetesType: profile?.diabetesType || 'Type 2',
    weightGoal: profile?.dietaryPreferences?.weightGoal || 'maintain',
    dietStyle: profile?.dietaryPreferences?.dietStyle || 'vegetarian',
    cuisineFocus: profile?.dietaryPreferences?.cuisineFocus || 'balanced_indian',
    allergies: profile?.dietaryPreferences?.allergies || [],
    restrictions: profile?.dietaryPreferences?.restrictions || [],
    clinicianDietaryNotes: profile?.dietaryPreferences?.clinicianDietaryNotes || '',
    targetRanges: profile?.targetRanges || {},
    waterConsumedMl,
    waterTargetMl,
    fluidRestrictionFlag: profile?.fluidRestrictionFlag || false,
    latestGlucose,
    weekAvgGlucose: weekAvg,
    weekReadingsCount: weekGlucose.length,
    todayGlucoseLogged: recentGlucose.some((g) => formatLocalDateString(g.recordedAt, tz) === todayStr),
    todayDiet,
    scheduleStatus,
    upcomingAppointments,
    latestHbA1c,
    profile
  };
}

function buildSystemPrompt(ctx) {
  const allergiesText = ctx.allergies.length > 0 ? ctx.allergies.join(', ') : 'None recorded';
  const restrictionsText = ctx.restrictions.length > 0 ? ctx.restrictions.join(', ') : 'None recorded';
  const latestGlucoseText = ctx.latestGlucose
    ? `${ctx.latestGlucose.glucoseValue} mg/dL (${ctx.latestGlucose.readingType}, status: ${ctx.latestGlucose.rangeStatus})`
    : 'No readings logged yet';
  const medsText =
    ctx.scheduleStatus.length > 0
      ? ctx.scheduleStatus
          .map((m) => `${m.scheduledTime} ${m.medicineName} (${m.dosage}) [${m.status}]`)
          .join('; ')
      : 'No active medicines recorded';
  const dietText = ctx.todayDiet?.meals?.length
    ? ctx.todayDiet.meals
        .map((m) => `${m.slot}: ${m.title} (${m.completed ? 'completed' : 'pending'})`)
        .join('; ')
    : 'No diet plan generated for today yet';

  return `You are DiaCare AI Care Assistant, a supportive, safety-conscious diabetes diet & daily healthcare assistant.

PATIENT LIVE CONTEXT (from MongoDB, today ${ctx.todayStr}):
- Name: ${ctx.patientName}${ctx.age ? `, Age: ${ctx.age}` : ''}
- Diabetes Type: ${ctx.diabetesType}
- Diet Style: ${ctx.dietStyle}, Cuisine Focus: ${ctx.cuisineFocus}, Weight Goal: ${ctx.weightGoal}
- Allergies (MUST STRICTLY AVOID): ${allergiesText}
- Dietary Restrictions: ${restrictionsText}
- Clinician Dietary Notes: ${ctx.clinicianDietaryNotes || 'None'}
- Clinician Glucose Targets: Fasting ${ctx.targetRanges.fastingMin ?? 80}-${ctx.targetRanges.fastingMax ?? 130} mg/dL, Post-Meal ${ctx.targetRanges.postMealMin ?? 90}-${ctx.targetRanges.postMealMax ?? 180} mg/dL, Critical Low <${ctx.targetRanges.criticalLow ?? 70}, Critical High >${ctx.targetRanges.criticalHigh ?? 250}
- Latest Glucose: ${latestGlucoseText}
- 7-Day Average Glucose: ${ctx.weekAvgGlucose !== null ? `${ctx.weekAvgGlucose} mg/dL (${ctx.weekReadingsCount} readings)` : 'Insufficient readings'}
- Today's Glucose Logged?: ${ctx.todayGlucoseLogged ? 'Yes' : 'Not yet today'}
- Today's Medications: ${medsText}
- Today's Meal Plan: ${dietText}
- Hydration Today: ${ctx.waterConsumedMl} ml / ${ctx.waterTargetMl} ml${ctx.fluidRestrictionFlag ? ' (FLUID RESTRICTION ACTIVE)' : ''}
- Latest HbA1c: ${ctx.latestHbA1c ? `${ctx.latestHbA1c.valuePercent}%` : 'None recorded'}
- Upcoming Appointments: ${ctx.upcomingAppointments.length > 0 ? ctx.upcomingAppointments.map((a) => `${a.doctorName} on ${new Date(a.appointmentAt).toDateString()}`).join('; ') : 'None scheduled'}

STRICT MEDICAL SAFETY RULES:
1. Never diagnose diseases or interpret an isolated reading as a diagnosis.
2. Never recommend, prescribe, stop, or adjust any medicine or dosage. Never advise doubling a missed dose.
3. Strictly respect all recorded allergies and dietary restrictions when suggesting Indian/South Indian or general meals. Never claim any food cures diabetes.
4. If the patient mentions severe symptoms (dizziness, confusion, chest pain, vomiting, shortness of breath) or critical glucose (<70 or >250 mg/dL), urge immediate clinician guidance or emergency care.
5. Keep responses warm, practical, structured with short bullet points, and directly grounded in the patient's live metrics above.`;
}

function buildContextualActions(message, ctx) {
  const lower = message.toLowerCase();
  const actions = [];

  if (
    lower.includes('diet') ||
    lower.includes('food') ||
    lower.includes('eat') ||
    lower.includes('meal') ||
    lower.includes('breakfast') ||
    lower.includes('lunch') ||
    lower.includes('dinner') ||
    lower.includes('snack')
  ) {
    actions.push({
      label: 'Generate Fresh Diet Rotation',
      type: 'regenerate_diet',
      target: '/diet',
      payload: {}
    });
    actions.push({
      label: 'Open Daily Diet Plan',
      type: 'navigate',
      target: '/diet',
      payload: {}
    });
  }

  if (lower.includes('water') || lower.includes('hydrat') || ctx.waterConsumedMl < ctx.waterTargetMl) {
    if (!ctx.fluidRestrictionFlag) {
      actions.push({
        label: 'Log +250 ml Water',
        type: 'log_water',
        target: '/water',
        payload: { amountMl: 250 }
      });
    }
  }

  if (!ctx.todayGlucoseLogged || lower.includes('glucose') || lower.includes('sugar')) {
    actions.push({
      label: 'Log Blood Glucose',
      type: 'navigate',
      target: '/glucose',
      payload: {}
    });
  }

  if (
    ctx.scheduleStatus.some((m) => m.status === 'pending' || m.status === 'missed') ||
    lower.includes('med') ||
    lower.includes('pill')
  ) {
    actions.push({
      label: 'Open Medicine Schedule',
      type: 'navigate',
      target: '/medicines',
      payload: {}
    });
  }

  if (
    ctx.latestGlucose?.rangeStatus === 'critical_low' ||
    ctx.latestGlucose?.rangeStatus === 'critical_high' ||
    lower.includes('dizzy') ||
    lower.includes('help') ||
    lower.includes('unwell')
  ) {
    actions.push({
      label: 'Alert Connected Caretaker',
      type: 'request_help',
      target: '/caretaker',
      payload: {}
    });
  }

  return actions.slice(0, 4);
}

function buildRuleBasedReply(message, ctx) {
  const lower = message.toLowerCase();
  const allergiesNote =
    ctx.allergies.length > 0 ? ` (filtered to avoid: ${ctx.allergies.join(', ')})` : '';

  // Urgent symptom or critical glucose check first
  const urgentKeywords = ['dizzy', 'faint', 'chest pain', 'vomit', 'shortness of breath', 'blurred', 'confused'];
  const isUrgentSymptom = urgentKeywords.some((k) => lower.includes(k));
  const isCriticalReading =
    ctx.latestGlucose?.rangeStatus === 'critical_low' || ctx.latestGlucose?.rangeStatus === 'critical_high';

  if (isUrgentSymptom || (isCriticalReading && (lower.includes('glucose') || lower.includes('next') || lower.includes('help')))) {
    return [
      '**Important Health Safety Notice:**',
      isCriticalReading
        ? `• Your latest recorded glucose is **${ctx.latestGlucose.glucoseValue} mg/dL** (${ctx.latestGlucose.rangeStatus.replace('_', ' ')}), which crosses your configured critical threshold.`
        : '• You mentioned symptoms that need prompt medical attention.',
      '• Please follow your clinician’s written action plan, recheck your glucose if safe, and contact your doctor or local medical care immediately if symptoms persist or worsen.',
      '• You can also use **Alert Connected Caretaker** below to notify your caregiver right away.'
    ].join('\n');
  }

  // Diet & meal planning intent
  if (
    lower.includes('diet') ||
    lower.includes('food') ||
    lower.includes('eat') ||
    lower.includes('meal') ||
    lower.includes('breakfast') ||
    lower.includes('lunch') ||
    lower.includes('dinner') ||
    lower.includes('snack') ||
    lower.includes('plan')
  ) {
    const plan =
      ctx.todayDiet ||
      generateRuleBasedMealPlan({ dateStr: ctx.todayStr, profile: ctx.profile });
    const meals = plan.meals || [];

    const slotMatches = [
      { key: 'breakfast', words: ['breakfast', 'morning'] },
      { key: 'mid_morning', words: ['mid-morning', 'fruit'] },
      { key: 'lunch', words: ['lunch', 'afternoon'] },
      { key: 'evening_snack', words: ['evening', 'snack', 'tea'] },
      { key: 'dinner', words: ['dinner', 'night'] }
    ];
    const askedSlot = slotMatches.find((s) => s.words.some((w) => lower.includes(w)));

    if (askedSlot) {
      const meal = meals.find((m) => m.slot === askedSlot.key);
      const alts = getAlternativesForSlot({
        slot: askedSlot.key,
        currentMealId: meal?.mealId,
        profile: ctx.profile
      }).slice(0, 2);

      const lines = [
        `**Tailored ${askedSlot.key.replace('_', ' ').toUpperCase()} Recommendation${allergiesNote}:**`,
        meal
          ? `• **Primary Option:** ${meal.title} — ${meal.foods.join(', ')} (${meal.portionGuidance})`
          : '• Balanced high-fibre portion with non-starchy vegetables and plant protein.',
        meal ? `• **Why this helps:** ${meal.whyThisFood}` : ''
      ];
      if (alts.length > 0) {
        lines.push('• **Healthy Alternatives:**');
        for (const a of alts) {
          lines.push(`  - ${a.title} (${a.nutrition?.calories || 0} kcal, ${a.nutrition?.fibreG || 0}g fibre)`);
        }
      }
      lines.push('• *Reminder: Pair meals with steady hydration and follow any specific guidance from your clinician/dietitian.*');
      return lines.filter(Boolean).join('\n');
    }

    const lines = [
      `**Your Diabetes-Conscious Daily Meal Plan (${ctx.dietStyle.replace('_', ' ')}${allergiesNote}):**`
    ];
    for (const m of meals) {
      lines.push(
        `• **${m.slot.replace('_', ' ').toUpperCase()}:** ${m.title} — ${m.portionGuidance} (${m.nutrition?.calories || 0} kcal, ${m.nutrition?.carbsG || 0}g carbs)`
      );
    }
    if (ctx.clinicianDietaryNotes) {
      lines.push(`• **Clinician Note Applied:** ${ctx.clinicianDietaryNotes}`);
    }
    lines.push('• Click **Generate Fresh Diet Rotation** below anytime you want a new set of safe Indian/South Indian options.');
    return lines.join('\n');
  }

  // Glucose & trend intent
  if (lower.includes('glucose') || lower.includes('sugar') || lower.includes('trend') || lower.includes('hba1c')) {
    if (!ctx.latestGlucose) {
      return [
        '**Blood Glucose Check-In:**',
        '• You have not logged a blood glucose reading yet.',
        `• Your configured clinician targets are Fasting **${ctx.targetRanges.fastingMin ?? 80}–${ctx.targetRanges.fastingMax ?? 130} mg/dL** and Post-Meal **${ctx.targetRanges.postMealMin ?? 90}–${ctx.targetRanges.postMealMax ?? 180} mg/dL**.`,
        '• Tap **Log Blood Glucose** below to record your fasting or post-meal value so we can track your trend accurately.'
      ].join('\n');
    }

    return [
      '**Your Blood Glucose Snapshot:**',
      `• **Latest Reading:** ${ctx.latestGlucose.glucoseValue} mg/dL (${ctx.latestGlucose.readingType.replace('_', ' ')}) — **${ctx.latestGlucose.rangeStatus.replace('_', ' ')}**.`,
      ctx.weekAvgGlucose !== null
        ? `• **7-Day Average:** ${ctx.weekAvgGlucose} mg/dL across ${ctx.weekReadingsCount} recorded reading(s).`
        : '• Log readings over several days to build your 7-day trend.',
      ctx.latestHbA1c ? `• **Latest HbA1c:** ${ctx.latestHbA1c.valuePercent}%` : '• No HbA1c lab record logged yet.',
      '• **Next Healthcare Step:** Consistent pairing of pre-meal and 2-hour post-meal checks helps your doctor evaluate how meals and prescribed medicines are working. Never alter medication doses from a single reading.'
    ].join('\n');
  }

  // Medicine or hydration intent
  if (lower.includes('med') || lower.includes('pill') || lower.includes('dose') || lower.includes('insulin')) {
    const pending = ctx.scheduleStatus.filter((m) => m.status === 'pending');
    const missed = ctx.scheduleStatus.filter((m) => m.status === 'missed' || m.status === 'skipped');
    const lines = ['**Today’s Prescribed Medication Status:**'];
    if (ctx.scheduleStatus.length === 0) {
      lines.push('• No active prescribed medicines are entered in DiaCare yet.');
    } else {
      for (const m of ctx.scheduleStatus) {
        lines.push(`• **${m.scheduledTime}** — ${m.medicineName} (${m.dosage}): **${m.status.toUpperCase()}**`);
      }
    }
    if (missed.length > 0) {
      lines.push('• **Safety Reminder:** For skipped/missed doses, never double your next dose—follow your prescribing doctor’s advice.');
    } else if (pending.length > 0) {
      lines.push(`• You have **${pending.length}** upcoming dose(s) remaining today.`);
    }
    return lines.join('\n');
  }

  // General "what should I do next / daily healthcare plan"
  const pendingMeds = ctx.scheduleStatus.filter((m) => m.status === 'pending').length;
  const remainingWaterMl = Math.max(0, ctx.waterTargetMl - ctx.waterConsumedMl);
  const completedMeals = (ctx.todayDiet?.meals || []).filter((m) => m.completed).length;
  const totalMeals = (ctx.todayDiet?.meals || []).length || 6;

  return [
    `**Today's Personalized Healthcare Checklist for ${ctx.patientName}:**`,
    `• **Blood Glucose:** ${
      ctx.todayGlucoseLogged && ctx.latestGlucose
        ? `Logged today (${ctx.latestGlucose.glucoseValue} mg/dL — ${ctx.latestGlucose.rangeStatus.replace('_', ' ')}).`
        : 'Not logged yet today — consider taking your scheduled check.'
    }`,
    `• **Medicines:** ${
      ctx.scheduleStatus.length === 0
        ? 'Add your doctor-prescribed medicines in Medicine Manager.'
        : `${ctx.scheduleStatus.filter((m) => m.status === 'taken').length}/${ctx.scheduleStatus.length} taken today (${pendingMeds} pending).`
    }`,
    `• **Nutrition:** ${completedMeals}/${totalMeals} meals marked completed today${allergiesNote}.`,
    `• **Hydration:** ${(ctx.waterConsumedMl / 1000).toFixed(2)} L / ${(ctx.waterTargetMl / 1000).toFixed(2)} L (${remainingWaterMl} ml remaining${ctx.fluidRestrictionFlag ? ' — follow fluid restriction' : ''}).`,
    ctx.upcomingAppointments.length > 0
      ? `• **Next Doctor Visit:** ${ctx.upcomingAppointments[0].doctorName} on ${new Date(ctx.upcomingAppointments[0].appointmentAt).toLocaleDateString()}.`
      : '• **Routine Tip:** Keep your next clinic checkup scheduled in Appointments and export a weekly PDF report before your visit.'
  ].join('\n');
}

async function callGeminiApi(systemPrompt, history, userMessage) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const contents = [
    ...history.slice(-8).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    })),
    { role: 'user', parts: [{ text: userMessage }] }
  ];

  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 700
        }
      })
    }
  );

  if (!resp.ok) {
    throw new Error(`Gemini API returned status ${resp.status}`);
  }
  const data = await resp.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  return text ? { text: text.trim(), engineMode: 'gemini' } : null;
}

async function callOpenAiApi(systemPrompt, history, userMessage) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.slice(-8).map((m) => ({
      role: m.role,
      content: m.content
    })),
    { role: 'user', content: userMessage }
  ];

  const resp = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.4,
      max_tokens: 700
    })
  });

  if (!resp.ok) {
    throw new Error(`OpenAI API returned status ${resp.status}`);
  }
  const data = await resp.json();
  const text = data?.choices?.[0]?.message?.content;
  return text ? { text: text.trim(), engineMode: 'openai' } : null;
}

async function generateAssistantReply({ patientId, message, history = [] }) {
  const ctx = await gatherPatientContext(patientId);
  const systemPrompt = buildSystemPrompt(ctx);
  const actions = buildContextualActions(message, ctx);

  let llmResult = null;
  try {
    if (process.env.GEMINI_API_KEY) {
      llmResult = await callGeminiApi(systemPrompt, history, message);
    } else if (process.env.OPENAI_API_KEY) {
      llmResult = await callOpenAiApi(systemPrompt, history, message);
    }
  } catch (err) {
    console.warn('External AI fallback triggered:', err.message);
  }

  if (llmResult?.text) {
    return {
      reply: llmResult.text,
      engineMode: llmResult.engineMode,
      actions,
      contextSummary: {
        diabetesType: ctx.diabetesType,
        allergies: ctx.allergies,
        latestGlucose: ctx.latestGlucose,
        waterConsumedMl: ctx.waterConsumedMl,
        waterTargetMl: ctx.waterTargetMl
      }
    };
  }

  return {
    reply: buildRuleBasedReply(message, ctx),
    engineMode: 'clinical_rule_engine',
    actions,
    contextSummary: {
      diabetesType: ctx.diabetesType,
      allergies: ctx.allergies,
      latestGlucose: ctx.latestGlucose,
      waterConsumedMl: ctx.waterConsumedMl,
      waterTargetMl: ctx.waterTargetMl
    }
  };
}

module.exports = {
  gatherPatientContext,
  generateAssistantReply
};
