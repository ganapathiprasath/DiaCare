import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HeartPulse, Users, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import Logo from '../components/Logo';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export default function RoleSetup() {
  const { user, patientProfile, selectRole, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(user?.role === 'patient' ? 'wizard' : 'role');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [wizard, setWizard] = useState({
    fastingMin: patientProfile?.targetRanges?.fastingMin ?? 80,
    fastingMax: patientProfile?.targetRanges?.fastingMax ?? 130,
    postMealMin: patientProfile?.targetRanges?.postMealMin ?? 90,
    postMealMax: patientProfile?.targetRanges?.postMealMax ?? 180,
    criticalLow: patientProfile?.targetRanges?.criticalLow ?? 70,
    criticalHigh: patientProfile?.targetRanges?.criticalHigh ?? 250,
    clinicianVerifiedTargets: patientProfile?.clinicianVerifiedTargets ?? false,
    dietStyle: patientProfile?.dietaryPreferences?.dietStyle || 'vegetarian',
    cuisineFocus: patientProfile?.dietaryPreferences?.cuisineFocus || 'balanced_indian',
    allergies: (patientProfile?.dietaryPreferences?.allergies || []).join(', '),
    restrictions: (patientProfile?.dietaryPreferences?.restrictions || []).join(', '),
    weightGoal: patientProfile?.dietaryPreferences?.weightGoal || 'maintain',
    clinicianDietaryNotes: patientProfile?.dietaryPreferences?.clinicianDietaryNotes || '',
    waterTargetMl: patientProfile?.waterTargetMl ?? 2000,
    doctorName: patientProfile?.primaryDoctor?.name || '',
    doctorHospital: patientProfile?.primaryDoctor?.hospital || '',
    doctorPhone: patientProfile?.primaryDoctor?.phone || '',
    // Optional first prescribed medicine
    medName: '',
    medDosage: '',
    medTime: '08:00',
    medInstructions: 'After breakfast'
  });

  const handleChooseRole = async (role) => {
    setError('');
    setLoading(true);
    try {
      await selectRole(role);
      if (role === 'caretaker') {
        navigate('/caretaker-dashboard');
      } else {
        setStep('wizard');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Could not assign role.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveWizard = async (e) => {
    e.preventDefault();
    setError('');
    if (!wizard.clinicianVerifiedTargets) {
      setError('Please confirm that your glucose targets reflect clinician-provided values.');
      return;
    }

    setLoading(true);
    try {
      await api.put('/users/profile', {
        targetRanges: {
          fastingMin: Number(wizard.fastingMin),
          fastingMax: Number(wizard.fastingMax),
          postMealMin: Number(wizard.postMealMin),
          postMealMax: Number(wizard.postMealMax),
          criticalLow: Number(wizard.criticalLow),
          criticalHigh: Number(wizard.criticalHigh)
        },
        clinicianVerifiedTargets: true,
        dietaryPreferences: {
          dietStyle: wizard.dietStyle,
          cuisineFocus: wizard.cuisineFocus,
          allergies: wizard.allergies.split(',').map((s) => s.trim()).filter(Boolean),
          restrictions: wizard.restrictions.split(',').map((s) => s.trim()).filter(Boolean),
          weightGoal: wizard.weightGoal,
          clinicianDietaryNotes: wizard.clinicianDietaryNotes
        },
        waterTargetMl: Number(wizard.waterTargetMl),
        primaryDoctor: {
          name: wizard.doctorName,
          hospital: wizard.doctorHospital,
          phone: wizard.doctorPhone
        },
        setupCompleted: true
      });

      if (wizard.medName.trim() && wizard.medDosage.trim()) {
        await api.post('/medicines', {
          medicineName: wizard.medName.trim(),
          dosage: wizard.medDosage.trim(),
          medicineType: 'Tablet',
          frequency: 'Daily',
          schedule: [wizard.medTime || '08:00'],
          startDate: new Date().toISOString().slice(0, 10),
          instructions: wizard.medInstructions,
          prescribingDoctor: wizard.doctorName
        });
      }

      await refreshUser();
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save health profile.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {step === 'role' ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h1 className="text-xl font-bold text-slate-900">Select Your Role</h1>
            <p className="mt-1 text-sm text-slate-500">
              Choose how you will use DiaCare. Patients manage their own health; caretakers monitor connected patients with consent.
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleChooseRole('patient')}
                className="flex flex-col items-start rounded-2xl border-2 border-teal-100 bg-teal-50/40 p-5 text-left transition hover:border-teal-500 hover:bg-teal-50"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-600 text-white">
                  <HeartPulse className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-base font-bold text-slate-900">I am a Patient</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Log blood glucose, get daily diet suggestions, manage prescribed medicines, track water, and invite caretakers.
                </p>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => handleChooseRole('caretaker')}
                className="flex flex-col items-start rounded-2xl border-2 border-emerald-100 bg-emerald-50/40 p-5 text-left transition hover:border-emerald-500 hover:bg-emerald-50"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white">
                  <Users className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-base font-bold text-slate-900">I am a Caretaker</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Connect using a patient&apos;s invite code, monitor readings &amp; medication adherence, and receive alerts.
                </p>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSaveWizard} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Patient Health Profile Setup</h1>
              <p className="mt-1 text-sm text-slate-500">
                Enter your clinician-provided glucose targets, dietary restrictions, and optional prescribed medicine.
              </p>
            </div>

            <div>
              <h2 className="text-sm font-bold text-teal-800">1. Clinician-Configured Glucose Targets (mg/dL)</h2>
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Fasting Min</label>
                  <input
                    type="number"
                    value={wizard.fastingMin}
                    onChange={(e) => setWizard({ ...wizard, fastingMin: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Fasting Max</label>
                  <input
                    type="number"
                    value={wizard.fastingMax}
                    onChange={(e) => setWizard({ ...wizard, fastingMax: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Post-Meal Max</label>
                  <input
                    type="number"
                    value={wizard.postMealMax}
                    onChange={(e) => setWizard({ ...wizard, postMealMax: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Critical Low Alert (&lt;)</label>
                  <input
                    type="number"
                    value={wizard.criticalLow}
                    onChange={(e) => setWizard({ ...wizard, criticalLow: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Critical High Alert (&gt;)</label>
                  <input
                    type="number"
                    value={wizard.criticalHigh}
                    onChange={(e) => setWizard({ ...wizard, criticalHigh: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Daily Water Target (ml)</label>
                  <input
                    type="number"
                    min={500}
                    max={6000}
                    value={wizard.waterTargetMl}
                    onChange={(e) => setWizard({ ...wizard, waterTargetMl: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <label className="mt-3 flex items-start gap-2 rounded-xl bg-teal-50/70 p-3 text-xs text-teal-900">
                <input
                  type="checkbox"
                  checked={wizard.clinicianVerifiedTargets}
                  onChange={(e) => setWizard({ ...wizard, clinicianVerifiedTargets: e.target.checked })}
                  className="mt-0.5 h-4 w-4 accent-teal-600"
                />
                <span>
                  I confirm these target values are entered or verified according to my clinician&apos;s guidance.
                </span>
              </label>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h2 className="text-sm font-bold text-teal-800">2. Diet Preferences &amp; Allergies</h2>
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Diet Style</label>
                  <select
                    value={wizard.dietStyle}
                    onChange={(e) => setWizard({ ...wizard, dietStyle: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="vegetarian">Vegetarian</option>
                    <option value="eggetarian">Eggetarian</option>
                    <option value="non_vegetarian">Non-Vegetarian</option>
                    <option value="vegan">Vegan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Cuisine Preference</label>
                  <select
                    value={wizard.cuisineFocus}
                    onChange={(e) => setWizard({ ...wizard, cuisineFocus: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="balanced_indian">Balanced Indian</option>
                    <option value="south_indian">South Indian Focus</option>
                    <option value="north_indian">North Indian Focus</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Weight Goal</label>
                  <select
                    value={wizard.weightGoal}
                    onChange={(e) => setWizard({ ...wizard, weightGoal: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="maintain">Maintain Weight</option>
                    <option value="lose_weight">Gradual Weight Loss</option>
                    <option value="gain_weight">Healthy Weight Gain</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700">Allergies (comma separated)</label>
                  <input
                    type="text"
                    value={wizard.allergies}
                    onChange={(e) => setWizard({ ...wizard, allergies: e.target.value })}
                    placeholder="e.g. peanuts, dairy, gluten, soy"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700">Clinician Dietary Instructions (Optional)</label>
                  <input
                    type="text"
                    value={wizard.clinicianDietaryNotes}
                    onChange={(e) => setWizard({ ...wizard, clinicianDietaryNotes: e.target.value })}
                    placeholder="e.g. Limit sodium, prefer high-fibre millets"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h2 className="text-sm font-bold text-teal-800">3. Primary Doctor &amp; First Prescribed Medicine (Optional)</h2>
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder="Doctor Name"
                  value={wizard.doctorName}
                  onChange={(e) => setWizard({ ...wizard, doctorName: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Hospital / Clinic"
                  value={wizard.doctorHospital}
                  onChange={(e) => setWizard({ ...wizard, doctorHospital: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Doctor Phone"
                  value={wizard.doctorPhone}
                  onChange={(e) => setWizard({ ...wizard, doctorPhone: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Prescribed Medicine Name"
                  value={wizard.medName}
                  onChange={(e) => setWizard({ ...wizard, medName: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Dosage (as prescribed)"
                  value={wizard.medDosage}
                  onChange={(e) => setWizard({ ...wizard, medDosage: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="time"
                  value={wizard.medTime}
                  onChange={(e) => setWizard({ ...wizard, medTime: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              <span>{loading ? 'Saving Profile...' : 'Complete Setup & Open Dashboard'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
