import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Package,
  Coins,
  ArrowLeftRight,
  AlertTriangle,
  Wrench,
  Boxes,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatDate, formatTzs } from '../lib/types';
import { ConditionBadge, StatusBadge } from '../components/Badges';

interface DashboardData {
  summary: {
    total_assets: number;
    total_units: number;
    total_valuation_tzs: string;
    in_use_count: number;
    checked_out_count: number;
    under_maintenance_count: number;
    needs_repair_or_broken_count: number;
    active_checkouts_count: number;
    overdue_checkouts_count: number;
    open_maintenance_count: number;
    open_incidents_count: number;
    low_stock_consumables_count: number;
    total_maintenance_spend_tzs: string;
  } | null;
  departmentValuation: {
    department_id: string;
    department_name: string;
    asset_count: number;
    total_units: number;
    total_valuation_tzs: string;
    attention_needed_count: number;
  }[];
  conditionBreakdown: { condition: string; count: number }[];
  activeCheckouts: {
    movement_id: string;
    asset_number: string;
    equipment_name: string;
    destination_name: string;
    moved_by: string;
    checkout_date: string;
    expected_return_date: string | null;
    is_overdue: boolean;
    days_overdue: number;
  }[];
  recentAudit: {
    audit_id: string;
    asset_number: string;
    equipment_name: string;
    changed_field: string;
    old_value: string | null;
    new_value: string | null;
    changed_at: string;
    actor_name: string | null;
  }[];
}

export function DashboardPage({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => apiFetch<DashboardData>('/api/dashboard'),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const s = data?.summary;
  const maxDeptVal = Math.max(
    1,
    ...(data?.departmentValuation.map((d) => Number(d.total_valuation_tzs) || 0) ?? [1]),
  );

  const kpis = [
    {
      label: 'Tracked Asset Records',
      value: s?.total_assets ?? 0,
      sub: `${s?.total_units ?? 0} total physical units`,
      icon: Package,
      color: 'bg-indigo-50 text-indigo-600',
      tab: 'equipment',
    },
    {
      label: 'Total Asset Valuation',
      value: formatTzs(s?.total_valuation_tzs),
      sub: `Maint. spend: ${formatTzs(s?.total_maintenance_spend_tzs)}`,
      icon: Coins,
      color: 'bg-emerald-50 text-emerald-600',
      tab: 'equipment',
    },
    {
      label: 'Active Checkouts',
      value: s?.active_checkouts_count ?? 0,
      sub: `${s?.overdue_checkouts_count ?? 0} overdue returns`,
      icon: ArrowLeftRight,
      color: 'bg-sky-50 text-sky-600',
      tab: 'movements',
    },
    {
      label: 'Attention Needed',
      value: s?.needs_repair_or_broken_count ?? 0,
      sub: `${s?.open_incidents_count ?? 0} open incident reports`,
      icon: AlertTriangle,
      color: 'bg-amber-50 text-amber-600',
      tab: 'incidents',
    },
    {
      label: 'Open Maintenance',
      value: s?.open_maintenance_count ?? 0,
      sub: `${s?.under_maintenance_count ?? 0} assets currently in repair`,
      icon: Wrench,
      color: 'bg-purple-50 text-purple-600',
      tab: 'maintenance',
    },
    {
      label: 'Low-Stock Consumables',
      value: s?.low_stock_consumables_count ?? 0,
      sub: 'Items at or below reorder threshold',
      icon: Boxes,
      color: 'bg-rose-50 text-rose-600',
      tab: 'consumables',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Executive Asset Overview</h1>
          <p className="text-sm text-slate-500">
            Real-time custody, valuation, movement alerts, and operational health across church departments.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onNavigate('equipment')}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-all"
          >
            Manage Equipment
          </button>
          <button
            onClick={() => onNavigate('movements')}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-all"
          >
            Log Movement
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <button
              key={k.label}
              onClick={() => onNavigate(k.tab)}
              className="text-left bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft hover:-translate-y-0.5 hover:shadow-md transition-all"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500">{k.label}</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">{k.value}</div>
                  <div className="text-xs text-slate-500 mt-1">{k.sub}</div>
                </div>
                <div className={`p-2.5 rounded-xl ${k.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Department Asset Distribution & Valuation</h2>
            <span className="text-xs text-slate-400">Excludes disposed assets</span>
          </div>
          <div className="space-y-4">
            {data?.departmentValuation.map((dept) => {
              const val = Number(dept.total_valuation_tzs) || 0;
              const pct = Math.max(4, Math.round((val / maxDeptVal) * 100));
              return (
                <div key={dept.department_id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="font-semibold text-slate-800">
                      {dept.department_name}{' '}
                      <span className="text-slate-400 font-normal">
                        ({dept.asset_count} records • {dept.total_units} units)
                      </span>
                    </div>
                    <div className="font-semibold text-slate-900">{formatTzs(dept.total_valuation_tzs)}</div>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Condition Health Breakdown</h2>
          <div className="space-y-3">
            {data?.conditionBreakdown.map((item) => (
              <div
                key={item.condition}
                className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100"
              >
                <ConditionBadge value={item.condition} />
                <span className="text-sm font-bold text-slate-800">{item.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Active Checkouts & Overdue Alerts</h2>
            <button
              onClick={() => onNavigate('movements')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {data?.activeCheckouts.length === 0 ? (
            <div className="text-xs text-slate-500 py-8 text-center">
              All equipment is currently inside church custody.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data?.activeCheckouts.map((c) => (
                <div key={c.movement_id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      <span className="font-mono text-indigo-600 mr-1.5">{c.asset_number}</span>
                      {c.equipment_name}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      To: {c.destination_name} • By: {c.moved_by}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    {c.is_overdue ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                        <Clock className="h-3 w-3" /> {c.days_overdue}d overdue
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-500">
                        Due {formatDate(c.expected_return_date)}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Recent Audit Activity</h2>
            <button
              onClick={() => onNavigate('audit')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              Full trail <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {data?.recentAudit.length === 0 ? (
            <div className="text-xs text-slate-500 py-8 text-center">No audit events recorded yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data?.recentAudit.slice(0, 8).map((a) => (
                <div key={a.audit_id} className="py-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-800 truncate">
                      <span className="font-mono text-indigo-600 mr-1">{a.asset_number}</span>
                      <span className="font-semibold">{a.changed_field}</span>:{' '}
                      <span className="text-slate-400">{a.old_value ?? '—'}</span> →{' '}
                      <StatusBadge value={a.new_value} />
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {a.actor_name ?? 'System'} • {new Date(a.changed_at).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

