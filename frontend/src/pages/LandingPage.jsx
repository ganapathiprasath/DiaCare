import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Droplets,
  Utensils,
  Pill,
  Users,
  FileBarChart2,
  ShieldCheck,
  BellRing,
  ArrowRight,
  Phone,
  Mail,
  MapPin
} from 'lucide-react';
import Logo from '../components/Logo';

export default function LandingPage() {
  const features = [
    {
      icon: Droplets,
      title: 'Blood Glucose Monitoring',
      desc: 'Log fasting, pre-meal, post-meal, and bedtime readings in mg/dL with clinician-configured targets and clear trend analytics.'
    },
    {
      icon: Utensils,
      title: 'Daily Diabetes-Friendly Diet',
      desc: 'Rotating Indian & South Indian meal recommendations tailored to allergies, restrictions, and weight goals—with "Why this food?" insights.'
    },
    {
      icon: Pill,
      title: 'Medicine Scheduling & Reminders',
      desc: 'Track doctor-prescribed medicines, mark doses taken or skipped with exact timestamps, and get timely server-backed reminders.'
    },
    {
      icon: Users,
      title: 'Consent-Based Caretaker Access',
      desc: 'Invite family caretakers via secure code, approve granular permissions, and send automatic alerts for missed doses or out-of-range readings.'
    },
    {
      icon: FileBarChart2,
      title: 'Daily, Weekly & Monthly Reports',
      desc: 'Review fasting vs. post-meal averages, HbA1c history, and adherence—and export clean PDF reports for doctor consultations.'
    },
    {
      icon: BellRing,
      title: 'Reliable Reminder Architecture',
      desc: 'Web Notifications and Service Worker Web Push paired with MongoDB-persisted reminder logs so no duplicate alerts fire.'
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#home" className="hover:text-teal-600">Home</a>
            <a href="#features" className="hover:text-teal-600">Features</a>
            <a href="#about" className="hover:text-teal-600">About Us</a>
            <a href="#contact" className="hover:text-teal-600">Contact</a>
          </nav>
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="rounded-xl px-4 py-2 text-sm font-semibold text-teal-700 transition hover:bg-teal-50"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
            >
              Register
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="home" className="relative overflow-hidden bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-600 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold tracking-wide text-teal-50">
              <ShieldCheck className="h-4 w-4" />
              Database-Driven Diabetes Care &amp; Caretaker Platform
            </span>
            <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-5xl">
              Monitor glucose. Manage medicines. Eat healthier. Stay connected.
            </h1>
            <p className="mt-4 max-w-xl text-base text-teal-50/90 sm:text-lg">
              Open DiaCare every morning to see what diabetes-friendly food fits your profile, which prescribed doses are due, how your glucose is trending, and whether your caretaker is connected.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-teal-700 shadow-md transition hover:bg-teal-50"
              >
                Get Started Free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Sign In to Dashboard
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-white/20 bg-white/10 p-6 backdrop-blur-md">
            <div className="rounded-2xl bg-white p-5 text-slate-900 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <p className="text-xs font-medium text-slate-500">Morning Care Overview</p>
                  <p className="text-base font-bold text-slate-900">Your Daily Diabetes Snapshot</p>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  Illustrative Preview
                </span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-teal-50 p-3.5">
                  <p className="text-xs font-medium text-teal-800">Fasting Glucose</p>
                  <p className="mt-1 text-2xl font-extrabold text-teal-900">114 mg/dL</p>
                  <p className="mt-0.5 text-[11px] text-emerald-700">Within personal target</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3.5">
                  <p className="text-xs font-medium text-emerald-800">Today&apos;s Breakfast</p>
                  <p className="mt-1 text-sm font-bold text-emerald-950">Steamed Idli &amp; Sambar</p>
                  <p className="mt-0.5 text-[11px] text-emerald-700">High fibre &amp; plant protein</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3.5">
                  <p className="text-xs font-medium text-slate-600">Morning Medicine</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">08:00 AM Scheduled</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">Reminder armed</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3.5">
                  <p className="text-xs font-medium text-slate-600">Caretaker Link</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">Consent-Protected</p>
                  <p className="mt-0.5 text-[11px] text-teal-700">Read-only alerts active</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-teal-600">Platform Modules</p>
          <h2 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Everything needed for structured daily diabetes care
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600">
            Built with secure MongoDB persistence, role-based access control, and clinician-aligned safety boundaries.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* About & Safety */}
      <section id="about" className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-teal-600">About DiaCare</p>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-900">
              Designed for patients and family caretakers together
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              Managing diabetes daily requires coordinating blood sugar checks, doctor-prescribed medications, balanced meals, hydration, and regular clinic visits. DiaCare brings these routines into one database-backed workspace so patients stay confident and approved caretakers stay informed.
            </p>
          </div>
          <div className="rounded-2xl border border-teal-100 bg-teal-50/70 p-6">
            <div className="flex items-center gap-2 text-teal-800">
              <Activity className="h-5 w-5" />
              <h3 className="text-base font-bold">Medical Safety Commitment</h3>
            </div>
            <ul className="mt-3 space-y-2 text-sm text-teal-900/90">
              <li>• DiaCare is a health tracking and support tool, not a replacement for your doctor.</li>
              <li>• Target glucose ranges and medicines follow your clinician’s prescriptions.</li>
              <li>• The system never automatically prescribes or alters medication dosages.</li>
              <li>• Diet suggestions respect recorded allergies and never claim to cure diabetes.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Footer / Contact */}
      <footer id="contact" className="bg-slate-900 py-12 text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2 text-white">
              <Activity className="h-5 w-5 text-teal-400" />
              <span className="text-lg font-bold">DiaCare</span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              Smart Diabetes Management &amp; Caretaker Monitoring System built on MongoDB, Express, React, and Node.js.
            </p>
          </div>
          <div>
            <h4 className="text-sm font-bold text-white">Contact Support</h4>
            <ul className="mt-3 space-y-2 text-xs text-slate-400">
              <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-teal-400" /> support@diacare.health</li>
              <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-teal-400" /> +91 44 4000 2200</li>
              <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-teal-400" /> Healthcare Innovation Wing, Chennai</li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-bold text-white">Quick Access</h4>
            <div className="mt-3 flex flex-col space-y-2 text-xs">
              <Link to="/login" className="text-slate-400 hover:text-teal-400">Sign In</Link>
              <Link to="/register" className="text-slate-400 hover:text-teal-400">Create Account</Link>
            </div>
          </div>
        </div>
        <div className="mx-auto mt-8 max-w-7xl border-t border-slate-800 px-4 pt-6 text-center text-xs text-slate-500 sm:px-6">
          © {new Date().getFullYear()} DiaCare. For tracking and support only — always consult a qualified clinician for medical decisions.
        </div>
      </footer>
    </div>
  );
}
