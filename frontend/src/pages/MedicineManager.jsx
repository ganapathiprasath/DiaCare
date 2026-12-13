import React, { useEffect, useState, useCallback } from 'react';
import { Pill, Plus, Check, XCircle, PowerOff, AlertTriangle, Loader2 } from 'lucide-react';
import api from '../services/api';
import StatusBadge from '../components/StatusBadge';

export default function MedicineManager() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [safetyMsg, setSafetyMsg] = useState('');

  const [form, setForm] = useState({
    medicineName: '',
    dosage: '',
    medicineType: 'Tablet',
    frequency: 'Once daily',
    scheduleTimes: '08:00',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    instructions: 'After food',
    prescribingDoctor: '',
    notes: ''
  });

  const loadMedicines = useCallback(async () => {
    try {
      const res = await api.get('/medicines');
      setData(res.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load medicines.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMedicines();
  }, [loadMedicines]);

  const handleAddMedicine = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const schedule = form.scheduleTimes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await api.post('/medicines', {
        medicineName: form.medicineName,
        dosage: form.dosage,
        medicineType: form.medicineType,
        frequency: form.frequency,
        schedule,
        startDate: form.startDate,
        endDate: form.endDate || null,
        instructions: form.instructions,
        prescribingDoctor: form.prescribingDoctor,
        notes: form.notes
      });

      setForm({
        medicineName: '',
        dosage: '',
        medicineType: 'Tablet',
        frequency: 'Once daily',
        scheduleTimes: '08:00',
        startDate: new Date().toISOString().slice(0, 10),
        endDate: '',
        instructions: 'After food',
        prescribingDoctor: '',
        notes: ''
      });
      await loadMedicines();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to add prescribed medicine.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogDose = async (item, status) => {
    setError('');
    setSafetyMsg('');
    try {
      const res = await api.post('/medication-logs', {
        medicineId: item.medicineId,
        scheduledDate: item.scheduledDate,
        scheduledTime: item.scheduledTime,
        status
      });
      if (res.data.safetyMessage) setSafetyMsg(res.data.safetyMessage);
      await loadMedicines();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not update dose log.');
    }
  };

  const handleDeactivate = async (id) => {
    if (!window.confirm('Deactivate this medicine? Past logs will still be preserved in reports.')) return;
    try {
      await api.delete(`/medicines/${id}`);
      await loadMedicines();
    } catch (err) {
      setError('Failed to deactivate medicine.');
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Medicine Management &amp; Reminders</h1>
          <p className="text-xs text-slate-500">
            Track doctor-prescribed medications, mark doses taken or skipped, and monitor adherence.
          </p>
        </div>
        <div className="rounded-2xl border border-teal-200 bg-teal-50 px-4 py-2 text-right">
          <p className="text-[11px] font-semibold text-teal-800">Overall Adherence</p>
          <p className="text-lg font-extrabold text-teal-900">
            {data?.adherencePercent !== null && data?.adherencePercent !== undefined
              ? `${data.adherencePercent}%`
              : 'No logs yet'}
          </p>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <p>
          <span className="font-bold">Prescription Safety:</span> Enter only medicines prescribed by your doctor. DiaCare never recommends new medicines, adjusts doses, or advises doubling a missed dose.
        </p>
      </div>

      {safetyMsg && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-medium text-amber-900">
          {safetyMsg}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Add Prescribed Medicine Form */}
        <form
          onSubmit={handleAddMedicine}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Pill className="h-4 w-4 text-teal-600" />
            Add Prescribed Medicine
          </h2>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Medicine Name *</label>
            <input
              type="text"
              required
              value={form.medicineName}
              onChange={(e) => setForm({ ...form, medicineName: e.target.value })}
              placeholder="Prescribed medicine name"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Dosage *</label>
              <input
                type="text"
                required
                value={form.dosage}
                onChange={(e) => setForm({ ...form, dosage: e.target.value })}
                placeholder="e.g. 500 mg"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Type</label>
              <select
                value={form.medicineType}
                onChange={(e) => setForm({ ...form, medicineType: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="Tablet">Tablet</option>
                <option value="Insulin">Insulin</option>
                <option value="Capsule">Capsule</option>
                <option value="Injection">Injection</option>
                <option value="Liquid">Liquid</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Frequency *</label>
            <input
              type="text"
              required
              value={form.frequency}
              onChange={(e) => setForm({ ...form, frequency: e.target.value })}
              placeholder="e.g. Twice daily"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Scheduled Time(s) in 24h HH:mm (comma separated) *
            </label>
            <input
              type="text"
              required
              value={form.scheduleTimes}
              onChange={(e) => setForm({ ...form, scheduleTimes: e.target.value })}
              placeholder="08:00, 20:00"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Start Date *</label>
              <input
                type="date"
                required
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">End Date (Optional)</label>
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Instructions</label>
            <input
              type="text"
              value={form.instructions}
              onChange={(e) => setForm({ ...form, instructions: e.target.value })}
              placeholder="Before food / After food"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Prescribing Doctor</label>
            <input
              type="text"
              value={form.prescribingDoctor}
              onChange={(e) => setForm({ ...form, prescribingDoctor: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Save Medicine'}</span>
          </button>
        </form>

        {/* Right: Today's Schedule + Active List */}
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">
              Today&apos;s Dose Schedule ({data?.todayDate})
            </h2>
            {data?.todaySchedule?.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No active doses scheduled for today.</p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {data.todaySchedule.map((item) => (
                  <div
                    key={`${item.medicineId}_${item.scheduledTime}`}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                          {item.scheduledTime}
                        </span>
                        <span className="text-sm font-bold text-slate-900">{item.medicineName}</span>
                        <span className="text-xs text-slate-500">{item.dosage}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.instructions}
                        {item.actualTakenAt &&
                          ` • Taken at ${new Date(item.actualTakenAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={item.status} />
                      {item.status !== 'taken' && (
                        <button
                          type="button"
                          onClick={() => handleLogDose(item, 'taken')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5" /> Taken
                        </button>
                      )}
                      {item.status !== 'skipped' && item.status !== 'taken' && (
                        <button
                          type="button"
                          onClick={() => handleLogDose(item, 'skipped')}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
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

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">Prescribed Medicine List</h2>
            {data?.medicines?.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No medicines added yet.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {data.medicines.map((m) => (
                  <div
                    key={m._id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                      m.active ? 'border-slate-200 bg-white' : 'border-slate-100 bg-slate-50 opacity-70'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-900">{m.medicineName}</p>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {m.dosage} • {m.medicineType}
                        </span>
                        {!m.active && (
                          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            Inactive
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Schedule: {m.schedule.join(', ')} • {m.instructions}
                        {m.prescribingDoctor ? ` • Dr. ${m.prescribingDoctor}` : ''}
                      </p>
                    </div>
                    {m.active && (
                      <button
                        type="button"
                        onClick={() => handleDeactivate(m._id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <PowerOff className="h-3.5 w-3.5" /> Deactivate
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
