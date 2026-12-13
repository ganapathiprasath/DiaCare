import React, { useEffect, useState, useCallback } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { Droplets, Plus, Pencil, Trash2, AlertTriangle, Loader2 } from 'lucide-react';
import api from '../services/api';
import StatusBadge from '../components/StatusBadge';

const READING_TYPE_OPTIONS = [
  { value: 'fasting', label: 'Fasting' },
  { value: 'before_breakfast', label: 'Before Breakfast' },
  { value: 'after_breakfast', label: 'After Breakfast' },
  { value: 'before_lunch', label: 'Before Lunch' },
  { value: 'after_lunch', label: 'After Lunch' },
  { value: 'before_dinner', label: 'Before Dinner' },
  { value: 'after_dinner', label: 'After Dinner' },
  { value: 'bedtime', label: 'Bedtime' }
];

function toLocalInputValue(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function GlucoseMonitor() {
  const [range, setRange] = useState('weekly');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [guidance, setGuidance] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [glucoseValue, setGlucoseValue] = useState('');
  const [readingType, setReadingType] = useState('fasting');
  const [recordedAt, setRecordedAt] = useState(toLocalInputValue());
  const [symptoms, setSymptoms] = useState('');
  const [notes, setNotes] = useState('');

  const loadGlucose = useCallback(async () => {
    try {
      const res = await api.get(`/glucose?range=${range}`);
      setData(res.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load glucose data.');
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    loadGlucose();
  }, [loadGlucose]);

  const resetForm = () => {
    setEditingId(null);
    setGlucoseValue('');
    setReadingType('fasting');
    setRecordedAt(toLocalInputValue());
    setSymptoms('');
    setNotes('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setGuidance('');
    try {
      const payload = {
        glucoseValue: Number(glucoseValue),
        readingType,
        recordedAt: new Date(recordedAt).toISOString(),
        symptoms: symptoms.split(',').map((s) => s.trim()).filter(Boolean),
        notes
      };
      const res = editingId
        ? await api.put(`/glucose/${editingId}`, payload)
        : await api.post('/glucose', payload);

      setGuidance(res.data.safetyGuidance || 'Reading saved.');
      resetForm();
      await loadGlucose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save reading.');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (entry) => {
    setEditingId(entry._id);
    setGlucoseValue(String(entry.glucoseValue));
    setReadingType(entry.readingType);
    setRecordedAt(toLocalInputValue(new Date(entry.recordedAt)));
    setSymptoms((entry.symptoms || []).join(', '));
    setNotes(entry.notes || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this glucose reading? Reports will update automatically.')) return;
    try {
      await api.delete(`/glucose/${id}`);
      await loadGlucose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to delete reading.');
    }
  };

  const analytics = data?.analytics || {};
  const chartSeries = data?.chartSeries || [];
  const entries = data?.entries || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Blood Glucose Monitoring</h1>
          <p className="text-xs text-slate-500">
            Record readings throughout the day and track fasting vs. post-meal trends against your clinician targets.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          {['daily', 'weekly', 'monthly'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                range === r ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Health Safety Notice */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-teal-100 bg-teal-50/70 p-4 text-xs text-teal-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
        <div>
          <span className="font-bold">Health Safety:</span> Categories reflect your clinician-configured thresholds (Fasting{' '}
          {data?.targetRanges?.fastingMin ?? 80}–{data?.targetRanges?.fastingMax ?? 130} mg/dL, Post-meal{' '}
          {data?.targetRanges?.postMealMin ?? 90}–{data?.targetRanges?.postMealMax ?? 180} mg/dL). Do not self-diagnose from a single reading; seek urgent medical attention for severe symptoms or critical readings.
        </div>
      </div>

      {guidance && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
          {guidance}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Entry Form + Analytics Summary */}
      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Droplets className="h-4 w-4 text-teal-600" />
              {editingId ? 'Edit Glucose Reading' : 'Log New Reading'}
            </h2>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-xs font-semibold text-slate-500">
                Cancel Edit
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Glucose Value (mg/dL) *</label>
            <input
              type="number"
              required
              min={20}
              max={900}
              value={glucoseValue}
              onChange={(e) => setGlucoseValue(e.target.value)}
              placeholder="e.g. 125"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Reading Type *</label>
            <select
              value={readingType}
              onChange={(e) => setReadingType(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              {READING_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Date &amp; Time *</label>
            <input
              type="datetime-local"
              required
              value={recordedAt}
              onChange={(e) => setRecordedAt(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Symptoms (Optional, comma separated)</label>
            <input
              type="text"
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              placeholder="e.g. Fatigue, dizziness"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Notes (Optional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Meal context or activity notes..."
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            <span>{editingId ? 'Update Reading' : 'Save Reading'}</span>
          </button>
        </form>

        {/* Analytics & Charts */}
        <div className="space-y-4 lg:col-span-2">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-semibold text-slate-500">Average Glucose</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {analytics.averageGlucose !== null && analytics.averageGlucose !== undefined
                  ? `${analytics.averageGlucose}`
                  : '—'}
              </p>
              <p className="text-[10px] text-slate-400">mg/dL ({analytics.totalReadings || 0} logs)</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-semibold text-slate-500">Within Target</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-600">
                {analytics.withinTargetPercent !== null && analytics.withinTargetPercent !== undefined
                  ? `${analytics.withinTargetPercent}%`
                  : '—'}
              </p>
              <p className="text-[10px] text-slate-400">
                {analytics.withinTargetCount || 0} of {analytics.totalReadings || 0}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-semibold text-slate-500">Highest</p>
              <p className="mt-1 text-2xl font-extrabold text-amber-600">
                {analytics.highestReading ? analytics.highestReading.glucoseValue : '—'}
              </p>
              <p className="text-[10px] capitalize text-slate-400">
                {analytics.highestReading?.readingType?.replace('_', ' ') || 'No data'}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[11px] font-semibold text-slate-500">Lowest</p>
              <p className="mt-1 text-2xl font-extrabold text-teal-700">
                {analytics.lowestReading ? analytics.lowestReading.glucoseValue : '—'}
              </p>
              <p className="text-[10px] capitalize text-slate-400">
                {analytics.lowestReading?.readingType?.replace('_', ' ') || 'No data'}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Fasting vs. Post-Meal Comparison ({range})
              </h3>
              <span className="text-[11px] text-slate-500">
                Fasting avg: {analytics.fastingAverage ?? '—'} | Post-meal avg: {analytics.postMealAverage ?? '—'} mg/dL
              </span>
            </div>
            {loading ? (
              <div className="flex h-56 items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
              </div>
            ) : chartSeries.length === 0 ? (
              <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
                No glucose readings logged for this period yet.
              </div>
            ) : (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {range === 'daily' ? (
                    <AreaChart data={chartSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Area type="monotone" dataKey="average" name="Avg Glucose" stroke="#0d9488" fill="#99f6e4" />
                    </AreaChart>
                  ) : (
                    <BarChart data={chartSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="fasting" name="Fasting (mg/dL)" fill="#0d9488" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="postMeal" name="Post-Meal (mg/dL)" fill="#10b981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* History Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Recorded Glucose History</h2>
        {entries.length === 0 ? (
          <p className="mt-4 text-center text-sm text-slate-500">No readings recorded in this range.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Date &amp; Time</th>
                  <th className="py-2.5 pr-4">Value</th>
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Notes / Symptoms</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((entry) => (
                  <tr key={entry._id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-medium text-slate-700">
                      {new Date(entry.recordedAt).toLocaleString()}
                    </td>
                    <td className="py-3 pr-4 font-bold text-slate-900">{entry.glucoseValue} mg/dL</td>
                    <td className="py-3 pr-4 capitalize text-slate-600">
                      {entry.readingType.replace('_', ' ')}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={entry.rangeStatus} />
                    </td>
                    <td className="py-3 pr-4 text-slate-500">
                      {[entry.notes, ...(entry.symptoms || [])].filter(Boolean).join(' • ') || '—'}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => startEdit(entry)}
                        className="mr-2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-700"
                        title="Edit"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(entry._id)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
