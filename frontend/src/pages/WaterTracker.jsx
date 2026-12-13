import React, { useEffect, useState, useCallback } from 'react';
import { GlassWater, Plus, Trash2, Info, Loader2 } from 'lucide-react';
import api from '../services/api';

export default function WaterTracker() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [customMl, setCustomMl] = useState('');
  const [newTargetMl, setNewTargetMl] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const loadWater = useCallback(async () => {
    try {
      const res = await api.get('/water');
      setData(res.data);
      setNewTargetMl(String(res.data.targetMl));
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load water logs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWater();
  }, [loadWater]);

  const addWater = async (amountMl, source) => {
    setError('');
    try {
      await api.post('/water', { amountMl: Number(amountMl), source });
      setToast(`Logged ${amountMl} ml water.`);
      setCustomMl('');
      setTimeout(() => setToast(''), 3000);
      await loadWater();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to log water.');
    }
  };

  const handleUpdateTarget = async (e) => {
    e.preventDefault();
    try {
      await api.put('/users/profile', { waterTargetMl: Number(newTargetMl) });
      setToast('Daily water target updated.');
      setTimeout(() => setToast(''), 3000);
      await loadWater();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not update water target.');
    }
  };

  const handleDeleteLog = async (id) => {
    await api.delete(`/water/${id}`);
    await loadWater();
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
      <div>
        <h1 className="text-xl font-bold text-slate-900">Water Intake Tracker</h1>
        <p className="text-xs text-slate-500">
          Stay hydrated throughout the day with a configurable daily target.
        </p>
      </div>

      {data?.fluidRestrictionFlag && (
        <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <span className="font-bold">Fluid Restriction Active:</span> {data.fluidRestrictionNotes || 'Follow your clinician’s fluid limit.'}
          </p>
        </div>
      )}

      {toast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900">
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GlassWater className="h-5 w-5 text-teal-600" />
              <h2 className="text-base font-bold text-slate-900">Today&apos;s Hydration ({data?.todayDate})</h2>
            </div>
            <span className="text-sm font-bold text-teal-700">{data?.percent || 0}%</span>
          </div>

          <p className="text-2xl font-extrabold text-slate-900">
            {((data?.consumedMl || 0) / 1000).toFixed(2)} L{' '}
            <span className="text-sm font-medium text-slate-500">
              consumed out of {((data?.targetMl || 2000) / 1000).toFixed(2)} L target
            </span>
          </p>

          <div className="h-4 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all"
              style={{ width: `${data?.percent || 0}%` }}
            />
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => addWater(250, 'quick_250')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <Plus className="h-4 w-4" /> Add 250 ml
            </button>
            <button
              type="button"
              onClick={() => addWater(500, 'quick_500')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" /> Add 500 ml
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (customMl) addWater(customMl, 'custom');
              }}
              className="flex gap-2"
            >
              <input
                type="number"
                min={10}
                max={3000}
                value={customMl}
                onChange={(e) => setCustomMl(e.target.value)}
                placeholder="Custom ml"
                className="w-28 rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
              >
                Add
              </button>
            </form>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h3 className="text-sm font-bold text-slate-900">Today&apos;s Entries</h3>
            {data?.todayLogs?.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No water entries logged today yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-100">
                {data.todayLogs.map((log) => (
                  <li key={log._id} className="flex items-center justify-between py-2 text-xs">
                    <span className="font-semibold text-slate-800">{log.amountMl} ml</span>
                    <div className="flex items-center gap-3">
                      <span className="text-slate-400">
                        {new Date(log.loggedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteLog(log._id)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Configure Target & 7-day History */}
        <div className="space-y-6">
          <form
            onSubmit={handleUpdateTarget}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h3 className="text-sm font-bold text-slate-900">Configure Daily Water Target</h3>
            <p className="text-xs text-slate-500">
              Adjust if your doctor recommended a specific fluid target or fluid restriction.
            </p>
            <input
              type="number"
              min={500}
              max={6000}
              value={newTargetMl}
              onChange={(e) => setNewTargetMl(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-teal-600 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              Update Target (ml)
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900">7-Day Hydration History</h3>
            <ul className="mt-3 space-y-2 text-xs">
              {(data?.dailyHistory || []).map((d) => (
                <li key={d.date} className="flex items-center justify-between">
                  <span className="text-slate-600">{d.date}</span>
                  <span className="font-bold text-slate-900">
                    {(d.totalMl / 1000).toFixed(2)} L / {(d.targetMl / 1000).toFixed(2)} L
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
