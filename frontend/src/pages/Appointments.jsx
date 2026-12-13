import React, { useEffect, useState, useCallback } from 'react';
import { CalendarClock, Plus, CheckCircle2, Trash2, Phone, Loader2 } from 'lucide-react';
import api from '../services/api';

export default function Appointments() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    doctorName: '',
    hospital: '',
    specialization: 'Diabetologist',
    contactNumber: '',
    appointmentAt: '',
    purpose: '',
    notes: ''
  });

  const loadAppointments = useCallback(async () => {
    try {
      const { data } = await api.get('/appointments');
      setAppointments(data.appointments || []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load appointments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const handleAdd = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/appointments', {
        ...form,
        appointmentAt: new Date(form.appointmentAt).toISOString()
      });
      setForm({
        doctorName: '',
        hospital: '',
        specialization: 'Diabetologist',
        contactNumber: '',
        appointmentAt: '',
        purpose: '',
        notes: ''
      });
      await loadAppointments();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to add appointment.');
    } finally {
      setSaving(false);
    }
  };

  const markCompleted = async (id) => {
    await api.put(`/appointments/${id}`, { status: 'completed' });
    await loadAppointments();
  };

  const handleDelete = async (id) => {
    await api.delete(`/appointments/${id}`);
    await loadAppointments();
  };

  const now = new Date();
  const upcoming = appointments.filter((a) => a.status === 'scheduled' && new Date(a.appointmentAt) >= now);
  const history = appointments.filter((a) => a.status !== 'scheduled' || new Date(a.appointmentAt) < now);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Doctor &amp; Appointment Management</h1>
        <p className="text-xs text-slate-500">
          Schedule consultations, keep clinic details handy, and receive automated reminders before visits.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleAdd}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <CalendarClock className="h-4 w-4 text-teal-600" />
            Schedule Appointment
          </h2>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Doctor Name *</label>
            <input
              type="text"
              required
              value={form.doctorName}
              onChange={(e) => setForm({ ...form, doctorName: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Hospital / Clinic *</label>
            <input
              type="text"
              required
              value={form.hospital}
              onChange={(e) => setForm({ ...form, hospital: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Specialization</label>
              <input
                type="text"
                value={form.specialization}
                onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Phone</label>
              <input
                type="tel"
                value={form.contactNumber}
                onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Date &amp; Time *</label>
            <input
              type="datetime-local"
              required
              value={form.appointmentAt}
              onChange={(e) => setForm({ ...form, appointmentAt: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Purpose *</label>
            <input
              type="text"
              required
              value={form.purpose}
              onChange={(e) => setForm({ ...form, purpose: e.target.value })}
              placeholder="e.g. Quarterly HbA1c review"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Add Appointment'}</span>
          </button>
        </form>

        <div className="space-y-6 lg:col-span-2">
          {loading ? (
            <div className="flex h-48 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">Upcoming Appointments</h2>
                {upcoming.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500">No upcoming doctor visits scheduled.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {upcoming.map((a) => (
                      <div key={a._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-100 bg-teal-50/40 p-4">
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {a.doctorName} <span className="text-xs font-normal text-slate-500">({a.specialization})</span>
                          </p>
                          <p className="text-xs text-slate-600">{a.hospital} • {a.purpose}</p>
                          <p className="mt-1 text-xs font-semibold text-teal-700">
                            {new Date(a.appointmentAt).toLocaleString()}
                          </p>
                          {a.notes && <p className="mt-1 text-xs text-slate-500">{a.notes}</p>}
                        </div>
                        <div className="flex items-center gap-2">
                          {a.contactNumber && (
                            <a
                              href={`tel:${a.contactNumber}`}
                              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:text-teal-700"
                              title="Call Clinic"
                            >
                              <Phone className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => markCompleted(a._id)}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Mark Done
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(a._id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">Previous Appointment History</h2>
                {history.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">No past appointments recorded.</p>
                ) : (
                  <div className="mt-3 divide-y divide-slate-100">
                    {history.map((a) => (
                      <div key={a._id} className="flex items-center justify-between py-3 text-xs">
                        <div>
                          <p className="font-bold text-slate-900">{a.doctorName} — {a.purpose}</p>
                          <p className="text-slate-500">
                            {a.hospital} • {new Date(a.appointmentAt).toLocaleString()}
                          </p>
                        </div>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold capitalize text-slate-600">
                          {a.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
