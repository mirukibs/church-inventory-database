import React from 'react';

const CONDITION_STYLES: Record<string, string> = {
  GOOD: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  NEEDS_REPAIR: 'bg-amber-50 text-amber-700 border-amber-200',
  BROKEN: 'bg-rose-50 text-rose-700 border-rose-200',
  UNKNOWN: 'bg-slate-100 text-slate-600 border-slate-200',
};

const STATUS_STYLES: Record<string, string> = {
  IN_USE: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  IN_STORAGE: 'bg-slate-100 text-slate-700 border-slate-200',
  CHECKED_OUT: 'bg-sky-50 text-sky-700 border-sky-200',
  UNDER_MAINTENANCE: 'bg-amber-50 text-amber-700 border-amber-200',
  LOST: 'bg-rose-50 text-rose-700 border-rose-200',
  RETIRED: 'bg-zinc-100 text-zinc-600 border-zinc-200',
  DISPOSED: 'bg-zinc-200 text-zinc-700 border-zinc-300',
  REQUESTED: 'bg-purple-50 text-purple-700 border-purple-200',
  APPROVED: 'bg-teal-50 text-teal-700 border-teal-200',
  RETURNED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-slate-100 text-slate-500 border-slate-200',
  SCHEDULED: 'bg-sky-50 text-sky-700 border-sky-200',
  IN_PROGRESS: 'bg-amber-50 text-amber-700 border-amber-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REPORTED: 'bg-rose-50 text-rose-700 border-rose-200',
  INVESTIGATING: 'bg-amber-50 text-amber-700 border-amber-200',
  RESOLVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CLOSED: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function ConditionBadge({ value }: { value: string | null | undefined }) {
  const key = value ?? 'UNKNOWN';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
        CONDITION_STYLES[key] ?? CONDITION_STYLES.UNKNOWN
      }`}
    >
      {key.replace(/_/g, ' ')}
    </span>
  );
}

export function StatusBadge({ value }: { value: string | null | undefined }) {
  if (!value) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border bg-slate-50 text-slate-500 border-slate-200">
        UNVERIFIED
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
        STATUS_STYLES[value] ?? 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {value.replace(/_/g, ' ')}
    </span>
  );
}

