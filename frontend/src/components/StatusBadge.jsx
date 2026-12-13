import React from 'react';

const STATUS_STYLES = {
  within_target: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  above_target: 'bg-amber-50 text-amber-700 border-amber-200',
  below_target: 'bg-amber-50 text-amber-700 border-amber-200',
  critical_low: 'bg-rose-50 text-rose-700 border-rose-200',
  critical_high: 'bg-rose-50 text-rose-700 border-rose-200',
  taken: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-sky-50 text-sky-700 border-sky-200',
  skipped: 'bg-amber-50 text-amber-700 border-amber-200',
  missed: 'bg-rose-50 text-rose-700 border-rose-200',
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  revoked: 'bg-slate-100 text-slate-600 border-slate-200',
  pending_caretaker: 'bg-amber-50 text-amber-700 border-amber-200',
  pending_patient_approval: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  no_data: 'bg-slate-100 text-slate-600 border-slate-200'
};

const LABELS = {
  within_target: 'Within Target',
  above_target: 'Above Target',
  below_target: 'Below Target',
  critical_low: 'Critical Low',
  critical_high: 'Critical High',
  taken: 'Taken',
  pending: 'Pending',
  skipped: 'Skipped',
  missed: 'Missed',
  active: 'Active',
  revoked: 'Revoked',
  pending_caretaker: 'Awaiting Caretaker',
  pending_patient_approval: 'Needs Your Approval',
  no_data: 'No Readings Yet'
};

export default function StatusBadge({ status, label }) {
  const cls = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  const text = label || LABELS[status] || String(status || '').replace(/_/g, ' ');
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {text}
    </span>
  );
}
