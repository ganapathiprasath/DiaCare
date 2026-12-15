import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Utensils,
  RefreshCw,
  CheckCircle2,
  Sparkles,
  ArrowLeftRight,
  Info,
  Loader2,
  Bot
} from 'lucide-react';
import api from '../services/api';

const SLOT_LABELS = {
  early_morning: 'Early Morning',
  breakfast: 'Breakfast',
  mid_morning: 'Mid-Morning Snack',
  lunch: 'Lunch',
  evening_snack: 'Evening Snack',
  dinner: 'Dinner'
};

export default function DietPlanner() {
  const [dietPlan, setDietPlan] = useState(null);
  const [historyData, setHistoryData] = useState({ logs: [], weeklySummary: [] });
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [replaceModal, setReplaceModal] = useState({ open: false, slot: null, alternatives: [] });

  const loadDiet = useCallback(async () => {
    try {
      const [todayRes, histRes] = await Promise.all([
        api.get('/diet/today'),
        api.get('/meals/history')
      ]);
      setDietPlan(todayRes.data.dietPlan);
      setHistoryData(histRes.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load daily diet plan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDiet();
  }, [loadDiet]);

  const handleGenerateNew = async () => {
    setGenerating(true);
    setError('');
    try {
      const { data } = await api.post('/diet/generate');
      setDietPlan(data.dietPlan);
      setToast('Generated a fresh daily meal rotation adapted to your profile and allergies.');
      setTimeout(() => setToast(''), 4000);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not regenerate diet plan.');
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleMeal = async (meal) => {
    try {
      const nextCompleted = !meal.completed;
      const { data } = await api.post('/meals/log', {
        slot: meal.slot,
        mealTitle: meal.title,
        foods: meal.foods,
        completed: nextCompleted
      });
      setDietPlan(data.dietPlan);
      const histRes = await api.get('/meals/history');
      setHistoryData(histRes.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not update meal status.');
    }
  };

  const openReplaceModal = async (slot) => {
    try {
      const { data } = await api.get(`/diet/alternatives/${slot}`);
      setReplaceModal({ open: true, slot, alternatives: data.alternatives || [] });
    } catch (err) {
      setError('Could not load meal alternatives.');
    }
  };

  const handleSelectAlternative = async (altMealId) => {
    try {
      const { data } = await api.post('/diet/replace-meal', {
        slot: replaceModal.slot,
        newMealId: altMealId
      });
      setDietPlan(data.dietPlan);
      setReplaceModal({ open: false, slot: null, alternatives: [] });
      setToast('Meal option updated.');
      setTimeout(() => setToast(''), 3000);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not replace meal.');
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  const meals = dietPlan?.meals || [];
  const totalNutrition = meals.reduce(
    (acc, m) => ({
      calories: acc.calories + (m.nutrition?.calories || 0),
      carbsG: acc.carbsG + (m.nutrition?.carbsG || 0),
      proteinG: acc.proteinG + (m.nutrition?.proteinG || 0),
      fibreG: acc.fibreG + (m.nutrition?.fibreG || 0)
    }),
    { calories: 0, carbsG: 0, proteinG: 0, fibreG: 0 }
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Daily Diet Recommendation System</h1>
          <p className="text-xs text-slate-500">
            Rotating Indian &amp; South Indian meals filtered for your allergies, diet style, and recent meal history.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/ai-assistant"
            className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-semibold text-teal-800 shadow-xs hover:bg-teal-100"
          >
            <Bot className="h-4 w-4" />
            <span>Ask AI Diet Assistant</span>
          </Link>
          <button
            type="button"
            onClick={handleGenerateNew}
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${generating ? 'animate-spin' : ''}`} />
            <span>{generating ? 'Rotating Plan...' : 'Generate New Daily Plan'}</span>
          </button>
        </div>
      </div>

      {/* Safety Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-teal-100 bg-teal-50/70 p-4 text-xs text-teal-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
        <p>{dietPlan?.safetyNotice}</p>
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

      {/* Daily Estimated Totals */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-semibold text-slate-500">Estimated Calories</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{Math.round(totalNutrition.calories)} kcal</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-semibold text-slate-500">Carbohydrates</p>
          <p className="mt-1 text-2xl font-extrabold text-teal-700">{Math.round(totalNutrition.carbsG)} g</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-semibold text-slate-500">Protein</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">{Math.round(totalNutrition.proteinG)} g</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-semibold text-slate-500">Dietary Fibre</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{Math.round(totalNutrition.fibreG)} g</p>
        </div>
      </div>

      {/* Meal Slots Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {meals.map((meal) => (
          <div
            key={meal.slot}
            className={`flex flex-col justify-between rounded-2xl border p-5 shadow-sm transition ${
              meal.completed ? 'border-emerald-200 bg-emerald-50/30' : 'border-slate-200 bg-white'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-teal-800">
                  <Utensils className="h-3 w-3" />
                  {SLOT_LABELS[meal.slot] || meal.slot}
                </span>
                <span className="text-[11px] font-medium text-slate-500">
                  {meal.nutrition?.calories || 0} kcal • {meal.nutrition?.carbsG || 0}g carbs •{' '}
                  {meal.nutrition?.fibreG || 0}g fibre
                </span>
              </div>

              <h3 className="mt-3 text-base font-bold text-slate-900">{meal.title}</h3>
              <ul className="mt-2 space-y-1 text-xs text-slate-700">
                {meal.foods.map((food, idx) => (
                  <li key={idx}>• {food}</li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] font-medium text-slate-500">
                <span className="font-semibold text-slate-700">Portion guidance:</span> {meal.portionGuidance}
              </p>

              {/* Special Feature: Why this food? */}
              <div className="mt-3 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-900">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                  Why this food?
                </p>
                <p className="mt-1 text-xs leading-relaxed text-emerald-900/90">{meal.whyThisFood}</p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => openReplaceModal(meal.slot)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-teal-600" />
                Replace Meal
              </button>

              <button
                type="button"
                onClick={() => handleToggleMeal(meal)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  meal.completed
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-teal-600 text-white hover:bg-teal-700'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{meal.completed ? 'Completed (Undo)' : 'Mark Completed'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Weekly Food Consumption Summary */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Weekly Food Consumption Summary</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 text-slate-500">
              <tr>
                <th className="py-2 pr-4">Date</th>
                <th className="py-2 pr-4">Meals Completed</th>
                <th className="py-2 pr-4">Calories</th>
                <th className="py-2 pr-4">Carbs</th>
                <th className="py-2 pr-4">Protein</th>
                <th className="py-2">Fibre</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {historyData.weeklySummary.map((day) => (
                <tr key={day.date}>
                  <td className="py-2.5 pr-4 font-semibold text-slate-800">{day.date}</td>
                  <td className="py-2.5 pr-4">{day.mealsCompleted}</td>
                  <td className="py-2.5 pr-4">{Math.round(day.calories)} kcal</td>
                  <td className="py-2.5 pr-4">{Math.round(day.carbsG)} g</td>
                  <td className="py-2.5 pr-4">{Math.round(day.proteinG)} g</td>
                  <td className="py-2.5">{Math.round(day.fibreG)} g</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Replace Meal Modal */}
      {replaceModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              Healthier Alternatives for {SLOT_LABELS[replaceModal.slot]}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              All options shown are filtered against your recorded allergies and dietary restrictions.
            </p>
            <div className="mt-4 max-h-80 space-y-3 overflow-y-auto">
              {replaceModal.alternatives.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No additional alternatives match your current strict allergy filters.
                </p>
              ) : (
                replaceModal.alternatives.map((alt) => (
                  <div
                    key={alt.mealId}
                    className="rounded-xl border border-slate-200 p-3.5 transition hover:border-teal-400"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{alt.title}</p>
                        <p className="mt-1 text-xs text-slate-600">{alt.foods.join(', ')}</p>
                        <p className="mt-1 text-[11px] text-emerald-700">{alt.whyThisFood}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectAlternative(alt.mealId)}
                        className="shrink-0 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                      >
                        Choose
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setReplaceModal({ open: false, slot: null, alternatives: [] })}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
