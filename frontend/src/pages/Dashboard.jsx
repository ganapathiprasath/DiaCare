import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Droplets,
  Pill,
  Utensils,
  GlassWater,
  Users,
  Plus,
  Check,
  XCircle,
  TrendingDown,
  TrendingUp,
  Activity,
  CalendarClock,
  Loader2,
  AlertCircle,
  Bot
} from 'lucide-react';
import api from '../services/api';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Quick Add Glucose Modal
  const [glucoseModalOpen, setGlucoseModalOpen] = useState(false);
  const [gValue, setGValue] = useState('');
  const [gType, setGType] = useState('fasting');
  const [gNotes, setGNotes] = useState('');
  const [savingGlucose, setSavingGlucose] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await api.get('/users/dashboard');
      setData(res.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const handleQuickGlucose = async (e) => {
    e.preventDefault();
    setSavingGlucose(true);
    try {
      const res = await api.post('/glucose', {
        glucoseValue: Number(gValue),
        readingType: gType,
        recordedAt: new Date().toISOString(),
        notes: gNotes
      });
      setGlucoseModalOpen(false);
      setGValue('');
      setGNotes('');
      showToast(res.data.safetyGuidance || 'Glucose reading saved.');
      await loadDashboard();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save glucose reading.');
    } finally {
      setSavingGlucose(false);
    }
  };

  const handleDoseAction = async (item, status) => {
    try {
      const res = await api.post('/medication-logs', {
        medicineId: item.medicineId,
        scheduledTime: item.scheduledTime,
        status
      });
      showToast(res.data.safetyMessage || `${item.medicineName} marked ${status}.`);
      await loadDashboard();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not update dose status.');
    }
  };

  const handleQuickWater = async (ml) => {
    try {
      await api.post('/water', {
        amountMl: ml,
        source: ml === 250 ? 'quick_250' : 'quick_500'
      });
      showToast(`Added ${ml} ml water.`);
      await loadDashboard();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not log water.');
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  const latest = data?.glucose?.latest;
  const fasting = data?.glucose?.latestFasting;
  const postMeal = data?.glucose?.latestPostMeal;
  const avgLast7 = data?.glucose?.avgLast7;
  const avgPrev7 = data?.glucose?.avgPrev7;
  const delta7 = avgLast7 !== null && avgPrev7 !== null ? avgLast7 - avgPrev7 : null;

  const keyMeals = (data?.todayDiet?.meals || []).filter((m) =>
    ['breakfast', 'lunch', 'dinner'].includes(m.slot)
  );

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-600">
            Daily Care Summary • {data?.todayDate}
          </p>
          <h1 className="mt-1 text-xl font-bold text-slate-900">
            Good morning, {user?.fullName?.split(' ')[0] || 'Patient'}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Check your glucose status, today&apos;s meals, scheduled medicines, and caretaker connection below.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setGlucoseModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            Quick Add Glucose
          </button>
          <Link
            to="/medicines"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Pill className="h-4 w-4 text-teal-600" />
            Add Medicine
          </Link>
          <Link
            to="/diet"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
          >
            <Utensils className="h-4 w-4" />
            View Diet Plan
          </Link>
          <Link
            to="/ai-assistant"
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
          >
            <Bot className="h-4 w-4" />
            Ask AI Assistant
          </Link>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-medium text-teal-900">
          {toast}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Top Key Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Latest Glucose</span>
            <Droplets className="h-4 w-4 text-teal-600" />
          </div>
          {latest ? (
            <>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-slate-900">{latest.glucoseValue}</span>
                <span className="text-xs font-medium text-slate-500">mg/dL</span>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <StatusBadge status={latest.rangeStatus} />
                <span className="text-[11px] capitalize text-slate-400">
                  {latest.readingType.replace('_', ' ')}
                </span>
              </div>
            </>
          ) : (
            <div className="mt-3">
              <p className="text-sm font-medium text-slate-500">No readings logged yet</p>
              <button
                type="button"
                onClick={() => setGlucoseModalOpen(true)}
                className="mt-2 text-xs font-semibold text-teal-600 hover:underline"
              >
                + Record first reading
              </button>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Fasting &amp; Post-Meal</span>
            <Activity className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-slate-50 p-2.5">
              <p className="text-[11px] text-slate-500">Fasting</p>
              <p className="mt-0.5 text-lg font-bold text-slate-900">
                {fasting ? `${fasting.glucoseValue}` : '—'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <p className="text-[11px] text-slate-500">Post-Meal</p>
              <p className="mt-0.5 text-lg font-bold text-slate-900">
                {postMeal ? `${postMeal.glucoseValue}` : '—'}
              </p>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            {delta7 !== null ? (
              <span className="inline-flex items-center gap-1">
                {delta7 <= 0 ? (
                  <TrendingDown className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <TrendingUp className="h-3.5 w-3.5 text-amber-600" />
                )}
                7-day avg {avgLast7} mg/dL ({delta7 <= 0 ? `${Math.abs(delta7)} lower` : `${delta7} higher`} vs prior week)
              </span>
            ) : (
              'Log readings across days to view weekly trend.'
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Medications Today</span>
            <Pill className="h-4 w-4 text-teal-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">
              {data?.medications?.completedCount || 0}
            </span>
            <span className="text-xs text-slate-500">
              completed • {data?.medications?.pendingCount || 0} pending
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {data?.medications?.missedCount > 0 ? (
              <span className="font-semibold text-rose-600">
                {data.medications.missedCount} missed dose(s) today
              </span>
            ) : (
              'Stay on schedule with your prescribed doses'
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Latest HbA1c &amp; Caretaker</span>
            <Users className="h-4 w-4 text-teal-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <div>
              <span className="text-2xl font-extrabold text-slate-900">
                {data?.latestHbA1c ? `${data.latestHbA1c.valuePercent}%` : '—'}
              </span>
              <p className="text-[11px] text-slate-500">
                {data?.latestHbA1c
                  ? `Tested ${new Date(data.latestHbA1c.testedAt).toLocaleDateString()}`
                  : 'No HbA1c logged'}
              </p>
            </div>
            <div className="text-right">
              <StatusBadge
                status={data?.caretakers?.length > 0 ? 'active' : 'no_data'}
                label={data?.caretakers?.length > 0 ? `${data.caretakers.length} Caretaker` : 'No Caretaker'}
              />
              {data?.caretakers?.[0] && (
                <p className="mt-1 text-[11px] text-slate-500">
                  {data.caretakers[0].caretaker?.fullName}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Section */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Today's Medicines + Today's Diet */}
        <div className="space-y-6 lg:col-span-2">
          {/* Today's Medications */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Today&apos;s Medicine Schedule</h2>
              <Link to="/medicines" className="text-xs font-semibold text-teal-600 hover:underline">
                Manage Medicines
              </Link>
            </div>

            {data?.medications?.todaySchedule?.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center">
                <p className="text-sm text-slate-500">No active prescribed medicines added yet.</p>
                <Link
                  to="/medicines"
                  className="mt-2 inline-block text-xs font-semibold text-teal-600 hover:underline"
                >
                  + Add Doctor-Prescribed Medicine
                </Link>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {data.medications.todaySchedule.map((item) => (
                  <div
                    key={`${item.medicineId}_${item.scheduledTime}`}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                          {item.scheduledTime}
                        </span>
                        <span className="text-sm font-semibold text-slate-900">
                          {item.medicineName}
                        </span>
                        <span className="text-xs text-slate-500">({item.dosage})</span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">{item.instructions}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={item.status} />
                      {item.status !== 'taken' && (
                        <button
                          type="button"
                          onClick={() => handleDoseAction(item, 'taken')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5" /> Taken
                        </button>
                      )}
                      {item.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => handleDoseAction(item, 'skipped')}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Skip
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Today's Diet Highlights */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Today&apos;s Diet Plan (Key Meals)</h2>
              <Link to="/diet" className="text-xs font-semibold text-teal-600 hover:underline">
                Full 6-Slot Plan
              </Link>
            </div>
            {keyMeals.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center">
                <p className="text-sm text-slate-500">Visit Daily Diet Plan to generate today&apos;s meals.</p>
                <Link to="/diet" className="mt-2 inline-block text-xs font-semibold text-teal-600 hover:underline">
                  Open Daily Diet Plan
                </Link>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {keyMeals.map((meal) => (
                  <div key={meal.slot} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                        {meal.slot}
                      </span>
                      {meal.completed && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          Done
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-slate-900">{meal.title}</p>
                    <p className="mt-1 text-xs text-slate-600">{meal.foods.join(', ')}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Water, Appointments, Recent Activity */}
        <div className="space-y-6">
          {/* Water Intake Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GlassWater className="h-4 w-4 text-teal-600" />
                <h2 className="text-base font-bold text-slate-900">Water Intake</h2>
              </div>
              <Link to="/water" className="text-xs font-semibold text-teal-600 hover:underline">
                Details
              </Link>
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-800">
              {((data?.water?.consumedMl || 0) / 1000).toFixed(2)} L consumed out of{' '}
              {((data?.water?.targetMl || 2000) / 1000).toFixed(2)} L target
            </p>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all"
                style={{ width: `${data?.water?.percent || 0}%` }}
              />
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => handleQuickWater(250)}
                className="flex-1 rounded-xl border border-teal-200 bg-teal-50 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
              >
                + 250 ml
              </button>
              <button
                type="button"
                onClick={() => handleQuickWater(500)}
                className="flex-1 rounded-xl border border-teal-200 bg-teal-50 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
              >
                + 500 ml
              </button>
            </div>
          </div>

          {/* Upcoming Appointments */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-teal-600" />
                <h2 className="text-base font-bold text-slate-900">Upcoming Visits</h2>
              </div>
              <Link to="/appointments" className="text-xs font-semibold text-teal-600 hover:underline">
                View All
              </Link>
            </div>
            {data?.upcomingAppointments?.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">No upcoming appointments scheduled.</p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {data.upcomingAppointments.map((a) => (
                  <div key={a._id} className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs font-bold text-slate-900">{a.doctorName}</p>
                    <p className="text-[11px] text-slate-600">{a.hospital} • {a.purpose}</p>
                    <p className="mt-1 text-[11px] font-semibold text-teal-700">
                      {new Date(a.appointmentAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Activity */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">Recent Activity</h2>
            {data?.recentActivities?.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                Your glucose readings, completed meals, and medication logs will appear here.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {data.recentActivities.map((act) => (
                  <li key={act.id} className="flex items-start justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-700">{act.title}</span>
                    <span className="shrink-0 text-[10px] text-slate-400">
                      {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Quick Add Glucose Modal */}
      {glucoseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Quick Add Blood Glucose</h3>
            <p className="mt-1 text-xs text-slate-500">
              Readings are saved immediately to MongoDB and evaluated against your clinician-configured target range.
            </p>
            <form onSubmit={handleQuickGlucose} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Glucose Value (mg/dL)</label>
                <input
                  type="number"
                  required
                  min={20}
                  max={900}
                  value={gValue}
                  onChange={(e) => setGValue(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Reading Type</label>
                <select
                  value={gType}
                  onChange={(e) => setGType(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="fasting">Fasting</option>
                  <option value="before_breakfast">Before Breakfast</option>
                  <option value="after_breakfast">After Breakfast</option>
                  <option value="before_lunch">Before Lunch</option>
                  <option value="after_lunch">After Lunch</option>
                  <option value="before_dinner">Before Dinner</option>
                  <option value="after_dinner">After Dinner</option>
                  <option value="bedtime">Bedtime</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Notes (Optional)</label>
                <input
                  type="text"
                  value={gNotes}
                  onChange={(e) => setGNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGlucoseModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingGlucose}
                  className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  {savingGlucose ? 'Saving...' : 'Save Reading'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
