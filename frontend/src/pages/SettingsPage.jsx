import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellRing, Lock, Trash2, CheckCircle2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../hooks/useNotifications';

export default function SettingsPage() {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const { permissionState, enableBrowserNotifications } = useNotifications();

  const [prefs, setPrefs] = useState({
    inApp: user?.notificationPreferences?.inApp ?? true,
    webPush: user?.notificationPreferences?.webPush ?? true,
    medicineReminders: user?.notificationPreferences?.medicineReminders ?? true,
    mealReminders: user?.notificationPreferences?.mealReminders ?? true,
    waterReminders: user?.notificationPreferences?.waterReminders ?? true,
    waterIntervalMinutes: user?.notificationPreferences?.waterIntervalMinutes ?? 120,
    appointmentReminders: user?.notificationPreferences?.appointmentReminders ?? true
  });

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [deletePassword, setDeletePassword] = useState('');
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const handleSavePrefs = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.put('/users/profile', { notificationPreferences: prefs });
      await refreshUser();
      showToast('Notification preferences updated.');
    } catch {
      setError('Failed to save preferences.');
    }
  };

  const handleEnablePush = async () => {
    const res = await enableBrowserNotifications();
    if (res.ok) {
      showToast('Browser notifications enabled.');
    } else {
      setError(res.reason || 'Could not enable browser notifications.');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.put('/users/password', passwords);
      setPasswords({ currentPassword: '', newPassword: '' });
      showToast('Password updated successfully.');
    } catch (err) {
      setError(err.response?.data?.error || 'Password update failed.');
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    if (!window.confirm('Permanently delete your account and all MongoDB health records? This cannot be undone.')) {
      return;
    }
    try {
      await api.delete('/users/account', { data: { password: deletePassword } });
      logout();
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Could not delete account.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Settings &amp; Privacy</h1>
        <p className="text-xs text-slate-500">
          Configure browser/Web Push reminders, update your password, or manage your account.
        </p>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4" />
          <span>{toast}</span>
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Notifications */}
        <form
          onSubmit={handleSavePrefs}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <BellRing className="h-4 w-4 text-teal-600" />
              Reminder &amp; Push Preferences
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-slate-600">
              Browser: {permissionState}
            </span>
          </div>

          <button
            type="button"
            onClick={handleEnablePush}
            className="w-full rounded-xl border border-teal-200 bg-teal-50 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
          >
            Enable Browser &amp; Web Push Notifications
          </button>

          <div className="space-y-2.5 text-xs">
            {[
              ['medicineReminders', 'Medicine schedule reminders'],
              ['mealReminders', 'Breakfast, lunch & dinner reminders'],
              ['waterReminders', 'Water intake interval reminders'],
              ['appointmentReminders', 'Doctor appointment reminders']
            ].map(([key, label]) => (
              <label key={key} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
                <span className="font-medium text-slate-700">{label}</span>
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={(e) => setPrefs({ ...prefs, [key]: e.target.checked })}
                  className="h-4 w-4 accent-teal-600"
                />
              </label>
            ))}

            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
              <span className="font-medium text-slate-700">Water reminder interval (minutes)</span>
              <input
                type="number"
                min={30}
                max={360}
                value={prefs.waterIntervalMinutes}
                onChange={(e) => setPrefs({ ...prefs, waterIntervalMinutes: Number(e.target.value) })}
                className="w-20 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            className="rounded-xl bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
          >
            Save Preferences
          </button>
        </form>

        {/* Password & Account Deletion */}
        <div className="space-y-6">
          <form
            onSubmit={handleChangePassword}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Lock className="h-4 w-4 text-teal-600" />
              Change Password
            </h2>
            <input
              type="password"
              required
              placeholder="Current Password"
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="New Password (min 8 chars)"
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              Update Password
            </button>
          </form>

          <form
            onSubmit={handleDeleteAccount}
            className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50/40 p-6 shadow-sm"
          >
            <h2 className="flex items-center gap-2 text-base font-bold text-rose-800">
              <Trash2 className="h-4 w-4" />
              Privacy &amp; Account Deletion
            </h2>
            <p className="text-xs text-rose-700">
              Deleting your account permanently removes all personal and health records from MongoDB.
            </p>
            <input
              type="password"
              required
              placeholder="Enter password to confirm deletion"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              className="w-full rounded-xl border border-rose-200 bg-white px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-rose-600 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Delete My Account Permanently
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
