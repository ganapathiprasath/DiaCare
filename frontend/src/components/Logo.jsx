import React from 'react';
import { Activity } from 'lucide-react';

export default function Logo({ compact = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-500 text-white shadow-sm">
        <Activity className="h-5 w-5" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <span className="text-lg font-bold tracking-tight text-slate-900">
            Dia<span className="text-teal-600">Care</span>
          </span>
          <p className="text-[11px] font-medium text-slate-500">Smart Diabetes Care</p>
        </div>
      )}
    </div>
  );
}
