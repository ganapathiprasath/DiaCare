import React, { useEffect, useState, useCallback } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { FileDown, FileBarChart2, Info, Loader2 } from 'lucide-react';
import api, { getAuthToken } from '../services/api';

export default function Reports() {
  const [period, setPeriod] = useState('weekly');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/reports/${period}`);
      setReport(data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to generate report.');
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExportPdf = async () => {
    setDownloading(true);
    try {
      const token = getAuthToken();
      const base = import.meta.env.VITE_API_URL || '/api';
      const resp = await fetch(`${base}/reports/export/pdf?period=${period}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!resp.ok) throw new Error('Failed to export PDF');
      const blob = await resp.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `DiaCare-${period}-report.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError('Could not download PDF consultation report.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Reports &amp; Health Analytics</h1>
          <p className="text-xs text-slate-500">
            Daily, weekly, and monthly summaries with PDF export for doctor consultations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            {['daily', 'weekly', 'monthly'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  period === p ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={downloading || loading}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
          >
            <FileDown className="h-4 w-4" />
            <span>{downloading ? 'Exporting PDF...' : 'Export PDF Report'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
        </div>
      ) : (
        report && (
          <>
            <div className="flex items-start gap-2 rounded-2xl border border-teal-100 bg-teal-50/70 p-4 text-xs text-teal-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
              <p>
                <span className="font-bold">Period:</span> {report.startDate} to {report.endDate}.{' '}
                {report.dataCompletenessNote}
              </p>
            </div>

            {/* Summary KPIs */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">Fasting vs Post-Meal Avg</p>
                <p className="mt-2 text-lg font-extrabold text-slate-900">
                  {report.glucoseSummary.fastingAverage ?? 'No data'} /{' '}
                  {report.glucoseSummary.postMealAverage ?? 'No data'}
                </p>
                <p className="text-[11px] text-slate-400">mg/dL ({report.glucoseSummary.totalReadings} readings)</p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">Highest / Lowest</p>
                <p className="mt-2 text-lg font-extrabold text-slate-900">
                  {report.glucoseSummary.highestReading?.value ?? '—'} /{' '}
                  {report.glucoseSummary.lowestReading?.value ?? '—'}
                </p>
                <p className="text-[11px] text-slate-400">mg/dL recorded</p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">Medicine Adherence</p>
                <p className="mt-2 text-lg font-extrabold text-emerald-700">
                  {report.medicationSummary.adherencePercent !== null
                    ? `${report.medicationSummary.adherencePercent}%`
                    : 'No logs'}
                </p>
                <p className="text-[11px] text-slate-400">
                  Taken: {report.medicationSummary.taken} | Missed: {report.medicationSummary.missed}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">Meals &amp; Hydration</p>
                <p className="mt-2 text-lg font-extrabold text-teal-700">
                  {report.mealSummary.totalCompletedMeals} meals
                </p>
                <p className="text-[11px] text-slate-400">
                  Water avg:{' '}
                  {report.waterSummary.averageDailyMlOnTrackedDays !== null
                    ? `${(report.waterSummary.averageDailyMlOnTrackedDays / 1000).toFixed(2)} L/day`
                    : 'No logs'}
                </p>
              </div>
            </div>

            {/* Trend Chart */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <FileBarChart2 className="h-4 w-4 text-teal-600" />
                Glucose Trend ({period})
              </h2>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={report.dailySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="fastingAvg"
                      name="Fasting Avg"
                      stroke="#0d9488"
                      strokeWidth={2}
                      connectNulls={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="postMealAvg"
                      name="Post-Meal Avg"
                      stroke="#10b981"
                      strokeWidth={2}
                      connectNulls={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Daily Table & HbA1c History */}
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
                <h3 className="text-sm font-bold text-slate-900">Day-by-Day Completeness Log</h3>
                <div className="mt-3 max-h-80 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 text-slate-500">
                      <tr>
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Glucose Avg</th>
                        <th className="py-2 pr-3">Meds Taken</th>
                        <th className="py-2 pr-3">Meals</th>
                        <th className="py-2">Water</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.dailySeries.map((d) => (
                        <tr key={d.date}>
                          <td className="py-2 pr-3 font-medium text-slate-800">{d.date}</td>
                          <td className="py-2 pr-3">
                            {d.averageGlucose !== null ? (
                              <span className="font-bold text-slate-900">{d.averageGlucose} mg/dL</span>
                            ) : (
                              <span className="italic text-slate-400">No reading recorded</span>
                            )}
                          </td>
                          <td className="py-2 pr-3">
                            {d.medicinesTaken}/{d.medicinesScheduled}
                          </td>
                          <td className="py-2 pr-3">{d.mealsCompleted}</td>
                          <td className="py-2">{d.waterMl} ml</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-sm font-bold text-slate-900">HbA1c History</h3>
                {report.hba1cHistory.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">No HbA1c lab results recorded yet.</p>
                ) : (
                  <ul className="mt-3 space-y-2.5 text-xs">
                    {report.hba1cHistory.map((h) => (
                      <li key={h._id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                        <div>
                          <p className="font-bold text-slate-900">{h.valuePercent}%</p>
                          <p className="text-[11px] text-slate-500">{h.labName || 'Lab test'}</p>
                        </div>
                        <span className="text-slate-500">{new Date(h.testedAt).toLocaleDateString()}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
}
