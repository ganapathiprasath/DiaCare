import React, { useEffect, useState, useCallback } from 'react';
import { UserCircle, Plus, Trash2, Save, Loader2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Profile() {
  const { user, refreshUser } = useAuth();
  const isPatient = user?.role === 'patient';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    fullName: '',
    age: '',
    mobileNumber: '',
    gender: '',
    emergencyName: '',
    emergencyRelationship: '',
    emergencyPhone: '',
    diabetesType: 'Type 2',
    heightCm: '',
    weightKg: '',
    fastingMin: 80,
    fastingMax: 130,
    postMealMax: 180,
    criticalLow: 70,
    criticalHigh: 250,
    dietStyle: 'vegetarian',
    allergies: '',
    restrictions: '',
    doctorName: '',
    doctorHospital: '',
    doctorPhone: ''
  });

  const [hba1cRecords, setHba1cRecords] = useState([]);
  const [newHba1c, setNewHba1c] = useState({ valuePercent: '', testedAt: '', labName: '' });

  const loadProfile = useCallback(async () => {
    try {
      const { data } = await api.get('/users/profile');
      const u = data.user;
      const p = data.patientProfile;
      setForm({
        fullName: u.fullName || '',
        age: u.age || '',
        mobileNumber: u.mobileNumber || '',
        gender: u.gender || '',
        emergencyName: u.emergencyContact?.name || '',
        emergencyRelationship: u.emergencyContact?.relationship || '',
        emergencyPhone: u.emergencyContact?.phone || '',
        diabetesType: p?.diabetesType || 'Type 2',
        heightCm: p?.heightCm || '',
        weightKg: p?.weightKg || '',
        fastingMin: p?.targetRanges?.fastingMin ?? 80,
        fastingMax: p?.targetRanges?.fastingMax ?? 130,
        postMealMax: p?.targetRanges?.postMealMax ?? 180,
        criticalLow: p?.targetRanges?.criticalLow ?? 70,
        criticalHigh: p?.targetRanges?.criticalHigh ?? 250,
        dietStyle: p?.dietaryPreferences?.dietStyle || 'vegetarian',
        allergies: (p?.dietaryPreferences?.allergies || []).join(', '),
        restrictions: (p?.dietaryPreferences?.restrictions || []).join(', '),
        doctorName: p?.primaryDoctor?.name || '',
        doctorHospital: p?.primaryDoctor?.hospital || '',
        doctorPhone: p?.primaryDoctor?.phone || ''
      });
      setHba1cRecords(data.hba1cRecords || []);
    } catch {
      setError('Failed to load profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.put('/users/profile', {
        fullName: form.fullName,
        age: form.age ? Number(form.age) : undefined,
        mobileNumber: form.mobileNumber,
        gender: form.gender,
        emergencyContact: {
          name: form.emergencyName,
          relationship: form.emergencyRelationship,
          phone: form.emergencyPhone
        },
        ...(isPatient
          ? {
              diabetesType: form.diabetesType,
              heightCm: form.heightCm ? Number(form.heightCm) : undefined,
              weightKg: form.weightKg ? Number(form.weightKg) : undefined,
              targetRanges: {
                fastingMin: Number(form.fastingMin),
                fastingMax: Number(form.fastingMax),
                postMealMax: Number(form.postMealMax),
                criticalLow: Number(form.criticalLow),
                criticalHigh: Number(form.criticalHigh)
              },
              dietaryPreferences: {
                dietStyle: form.dietStyle,
                allergies: form.allergies.split(',').map((s) => s.trim()).filter(Boolean),
                restrictions: form.restrictions.split(',').map((s) => s.trim()).filter(Boolean)
              },
              primaryDoctor: {
                name: form.doctorName,
                hospital: form.doctorHospital,
                phone: form.doctorPhone
              }
            }
          : {})
      });
      await refreshUser();
      setToast('Profile saved to MongoDB.');
      setTimeout(() => setToast(''), 3500);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddHbA1c = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users/hba1c', {
        valuePercent: Number(newHba1c.valuePercent),
        testedAt: newHba1c.testedAt,
        labName: newHba1c.labName
      });
      setNewHba1c({ valuePercent: '', testedAt: '', labName: '' });
      await loadProfile();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to add HbA1c record.');
    }
  };

  const handleDeleteHbA1c = async (id) => {
    await api.delete(`/users/hba1c/${id}`);
    await loadProfile();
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
        <h1 className="text-xl font-bold text-slate-900">My Health Profile</h1>
        <p className="text-xs text-slate-500">
          Manage your personal information, diabetes targets, allergies, primary doctor, and HbA1c lab history.
        </p>
      </div>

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
        <form
          onSubmit={handleSave}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2"
        >
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <UserCircle className="h-5 w-5 text-teal-600" />
            Personal &amp; Health Details
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Full Name</label>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Mobile Number</label>
              <input
                type="text"
                value={form.mobileNumber}
                onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Age</label>
              <input
                type="number"
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Emergency Contact Phone</label>
              <input
                type="text"
                value={form.emergencyPhone}
                onChange={(e) => setForm({ ...form, emergencyPhone: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            {isPatient && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Diabetes Type</label>
                  <select
                    value={form.diabetesType}
                    onChange={(e) => setForm({ ...form, diabetesType: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="Type 1">Type 1</option>
                    <option value="Type 2">Type 2</option>
                    <option value="Gestational">Gestational</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Height (cm)</label>
                    <input
                      type="number"
                      value={form.heightCm}
                      onChange={(e) => setForm({ ...form, heightCm: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Weight (kg)</label>
                    <input
                      type="number"
                      value={form.weightKg}
                      onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Fasting Target (Min–Max mg/dL)</label>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      value={form.fastingMin}
                      onChange={(e) => setForm({ ...form, fastingMin: e.target.value })}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                    <input
                      type="number"
                      value={form.fastingMax}
                      onChange={(e) => setForm({ ...form, fastingMax: e.target.value })}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Post-Meal Max (mg/dL)</label>
                  <input
                    type="number"
                    value={form.postMealMax}
                    onChange={(e) => setForm({ ...form, postMealMax: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">Food Allergies (comma separated)</label>
                  <input
                    type="text"
                    value={form.allergies}
                    onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Primary Doctor Name</label>
                  <input
                    type="text"
                    value={form.doctorName}
                    onChange={(e) => setForm({ ...form, doctorName: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Clinic / Hospital</label>
                  <input
                    type="text"
                    value={form.doctorHospital}
                    onChange={(e) => setForm({ ...form, doctorHospital: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Save Profile Changes'}</span>
          </button>
        </form>

        {/* HbA1c Records */}
        {isPatient && (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">HbA1c Records</h2>
            <form onSubmit={handleAddHbA1c} className="space-y-2.5">
              <input
                type="number"
                step="0.1"
                min={3}
                max={20}
                required
                placeholder="HbA1c % (e.g. 6.9)"
                value={newHba1c.valuePercent}
                onChange={(e) => setNewHba1c({ ...newHba1c, valuePercent: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                type="date"
                required
                value={newHba1c.testedAt}
                onChange={(e) => setNewHba1c({ ...newHba1c, testedAt: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Lab Name (Optional)"
                value={newHba1c.labName}
                onChange={(e) => setNewHba1c({ ...newHba1c, labName: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1 rounded-xl bg-teal-600 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                <Plus className="h-3.5 w-3.5" /> Add HbA1c Result
              </button>
            </form>

            <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
              {hba1cRecords.length === 0 ? (
                <p className="py-3 text-xs text-slate-500">No HbA1c records saved yet.</p>
              ) : (
                hba1cRecords.map((r) => (
                  <div key={r._id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{r.valuePercent}%</p>
                      <p className="text-[11px] text-slate-500">
                        {new Date(r.testedAt).toLocaleDateString()} {r.labName ? `• ${r.labName}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteHbA1c(r._id)}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
