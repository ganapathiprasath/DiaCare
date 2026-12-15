import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Droplets,
  Utensils,
  Pill,
  Users,
  GlassWater,
  FileBarChart2,
  CalendarClock,
  UserCircle,
  Settings,
  LogOut,
  Bell,
  Menu,
  X,
  AlertTriangle,
  Bot
} from 'lucide-react';
import Logo from '../components/Logo';
import AiChatWidget from '../components/AiChatWidget';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../hooks/useNotifications';
import api from '../services/api';

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [helpSending, setHelpSending] = useState(false);
  const [helpFeedback, setHelpFeedback] = useState('');

  const isCaretaker = user?.role === 'caretaker';

  const patientLinks = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/glucose', label: 'Blood Glucose', icon: Droplets },
    { to: '/diet', label: 'Daily Diet Plan', icon: Utensils },
    { to: '/ai-assistant', label: 'AI Care Assistant', icon: Bot },
    { to: '/medicines', label: 'Medicine & Reminders', icon: Pill },
    { to: '/caretaker', label: 'Caretaker', icon: Users },
    { to: '/water', label: 'Water Tracker', icon: GlassWater },
    { to: '/reports', label: 'Reports & Analytics', icon: FileBarChart2 },
    { to: '/appointments', label: 'Appointments', icon: CalendarClock },
    { to: '/profile', label: 'My Profile', icon: UserCircle },
    { to: '/settings', label: 'Settings', icon: Settings }
  ];

  const caretakerLinks = [
    { to: '/caretaker-dashboard', label: 'Caretaker Monitor', icon: Users },
    { to: '/profile', label: 'My Profile', icon: UserCircle },
    { to: '/settings', label: 'Settings', icon: Settings }
  ];

  const navLinks = isCaretaker ? caretakerLinks : patientLinks;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleRequestHelp = async () => {
    setHelpSending(true);
    setHelpFeedback('');
    try {
      const { data } = await api.post('/caretaker/request-help', {
        message: 'I need assistance checking in today. Please call or check my DiaCare dashboard.'
      });
      setHelpFeedback(data.message);
    } catch (err) {
      setHelpFeedback(err.response?.data?.error || 'Could not send help alert.');
    } finally {
      setHelpSending(false);
      setTimeout(() => setHelpFeedback(''), 5000);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
          <Logo />
        </div>

        <div className="px-4 py-3">
          <div className="rounded-xl bg-teal-50/80 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-teal-800">
            {isCaretaker ? 'Caretaker View' : 'Patient View'}
          </div>
          {user?.isDemo && (
            <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
              Demonstration Account
            </div>
          )}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {navLinks.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-600 transition hover:bg-rose-50"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 flex w-72 flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
              <Logo />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {navLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                        isActive
                          ? 'bg-teal-600 text-white'
                          : 'text-slate-600 hover:bg-teal-50 hover:text-teal-800'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="border-t border-slate-100 p-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-xs font-medium text-slate-500">
                {new Date().toLocaleDateString(undefined, {
                  weekday: 'long',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric'
                })}
              </p>
              <p className="text-sm font-semibold text-slate-800">
                Welcome, {user?.fullName || 'User'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {!isCaretaker && (
              <button
                type="button"
                onClick={handleRequestHelp}
                disabled={helpSending}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                title="Alert connected caretaker for assistance"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{helpSending ? 'Sending...' : 'Request Help'}</span>
              </button>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl sm:w-96">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                    <h3 className="text-sm font-bold text-slate-900">Notifications</h3>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs font-semibold text-teal-600 hover:text-teal-700"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 space-y-2 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-500">
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <div
                          key={n._id}
                          onClick={() => {
                            if (!n.read) markRead(n._id);
                            if (n.actionUrl) navigate(n.actionUrl);
                            setNotifOpen(false);
                          }}
                          className={`cursor-pointer rounded-xl border p-2.5 transition ${
                            n.read
                              ? 'border-slate-100 bg-slate-50/50'
                              : 'border-teal-100 bg-teal-50/50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                            {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-teal-600" />}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600">{n.message}</p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            {new Date(n.createdAt).toLocaleString()}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {helpFeedback && (
          <div className="border-b border-teal-100 bg-teal-50 px-6 py-2 text-xs font-medium text-teal-800">
            {helpFeedback}
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 pb-24 sm:p-6 lg:pb-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation for quick access */}
      {!isCaretaker && (
        <>
          <AiChatWidget />
          <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white py-2 lg:hidden">
          {[
            { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
            { to: '/glucose', label: 'Glucose', icon: Droplets },
            { to: '/diet', label: 'Diet', icon: Utensils },
            { to: '/medicines', label: 'Meds', icon: Pill },
            { to: '/reports', label: 'Reports', icon: FileBarChart2 }
          ].map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 text-[11px] font-medium ${
                    isActive ? 'text-teal-600' : 'text-slate-500'
                  }`
                }
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
        </>
      )}
    </div>
  );
}
