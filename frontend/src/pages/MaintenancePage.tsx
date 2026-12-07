import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Wrench, Plus, CheckCircle2 } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { formatDate, formatTzs, type EquipmentRow } from '../lib/types';
import { ConditionBadge, StatusBadge } from '../components/Badges';
import { Drawer } from '../components/Drawer';
import { useToast } from '../components/ToastProvider';

interface MaintenanceRow {
  maintenance_id: string;
  asset_number: string;
  equipment_name: string;
  maintenance_type: string;
  status: string;
  reported_date: string;
  completed_date: string | null;
  problem_description: string;
  service_provider: string | null;
  cost_tzs: string;
  condition_after: string | null;
}

export function MaintenancePage() {
  const { canWrite } = useAuth();
  const { notify } = useToast();
  const qc = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const [completeTarget, setCompleteTarget] = useState<MaintenanceRow | null>(null);
  const [form, setForm] = useState({
    equipmentId: '',
    maintenanceType: 'CORRECTIVE',
    status: 'IN_PROGRESS',
    problemDescription: '',
    serviceProvider: '',
    costTzs: '0',
  });
  const [completeForm, setCompleteForm] = useState({
    workPerformed: '',
    serviceProvider: '',
    costTzs: '0',
    conditionAfter: 'GOOD',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['maintenance'],
    queryFn: () => apiFetch<{ items: MaintenanceRow[] }>('/api/maintenance'),
  });

  const { data: eqList } = useQuery({
    queryKey: ['equipment-select'],
    queryFn: () => apiFetch<{ items: EquipmentRow[] }>('/api/equipment?limit=200'),
    enabled: createOpen,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['maintenance'] });
    qc.invalidateQueries({ queryKey: ['equipment'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/maintenance', {
        method: 'POST',
        body: JSON.stringify({
          equipmentId: form.equipmentId,
          maintenanceType: form.maintenanceType,
          status: form.status,
          problemDescription: form.problemDescription,
          serviceProvider: form.serviceProvider || null,
          costTzs: Number(form.costTzs) || 0,
        }),
      }),
    onSuccess: () => {
      notify('Maintenance ticket logged');
      setCreateOpen(false);
      refresh();
    },
    onError: (e) => notify(e instanceof ApiError ? e.message : 'Failed to log maintenance', 'error'),
  });

  const completeMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/maintenance/${completeTarget!.maintenance_id}/complete`, {
        method: 'POST',
        body: JSON.stringify({
          workPerformed: completeForm.workPerformed,
          serviceProvider: completeForm.serviceProvider || null,
          costTzs: Number(completeForm.costTzs) || 0,
          conditionAfter: completeForm.conditionAfter,
        }),
      }),
    onSuccess: () => {
      notify('Maintenance completed and equipment condition updated');
      setCompleteTarget(null);
      refresh();
    },
    onError: (e) => notify(e instanceof ApiError ? e.message : 'Failed to complete', 'error'),
  });

  const totalSpend = (data?.items ?? []).reduce((sum, r) => sum + (Number(r.cost_tzs) || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Maintenance & Repairs</h1>
          <p className="text-sm text-slate-500">
            Total logged repair spend: <span className="font-semibold text-slate-800">{formatTzs(totalSpend)}</span>
          </p>
        </div>
        {canWrite && (
          <button
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
          >
            <Plus className="h-4 w-4" /> Log Maintenance
          </button>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <th className="p-3">Equipment</th>
              <th className="p-3">Type</th>
              <th className="p-3">Problem / Technician</th>
              <th className="p-3">Reported</th>
              <th className="p-3">Cost (TZS)</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr><td colSpan={7} className="p-8 text-center text-slate-400">Loading maintenance records...</td></tr>
            ) : (data?.items.length ?? 0) === 0 ? (
              <tr>
                <td colSpan={7} className="p-10 text-center text-slate-500">
                  <Wrench className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                  No maintenance tickets logged yet.
                </td>
              </tr>
            ) : (
              data?.items.map((m) => (
                <tr key={m.maintenance_id} className="hover:bg-slate-50/70">
                  <td className="p-3">
                    <div className="font-mono font-semibold text-indigo-600">{m.asset_number}</div>
                    <div className="font-semibold text-slate-900">{m.equipment_name}</div>
                  </td>
                  <td className="p-3 text-slate-600">{m.maintenance_type}</td>
                  <td className="p-3">
                    <div className="text-slate-800 font-medium">{m.problem_description}</div>
                    {m.service_provider && (
                      <div className="text-[11px] text-slate-400">Provider: {m.service_provider}</div>
                    )}
                  </td>
                  <td className="p-3 text-slate-600">{formatDate(m.reported_date)}</td>
                  <td className="p-3 font-semibold text-slate-800">{formatTzs(m.cost_tzs)}</td>
                  <td className="p-3">
                    <StatusBadge value={m.status} />
                    {m.condition_after && (
                      <div className="mt-1">
                        <ConditionBadge value={m.condition_after} />
                      </div>
                    )}
                  </td>
                  <td className="p-3 text-right">
                    {canWrite && m.status !== 'COMPLETED' && m.status !== 'CANCELLED' && (
                      <button
                        onClick={() => {
                          setCompleteTarget(m);
                          setCompleteForm({
                            workPerformed: '',
                            serviceProvider: m.service_provider ?? '',
                            costTzs: String(m.cost_tzs ?? 0),
                            conditionAfter: 'GOOD',
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Drawer open={createOpen} onClose={() => setCreateOpen(false)} title="Log Maintenance / Repair">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Equipment *</label>
            <select
              required
              value={form.equipmentId}
              onChange={(e) => setForm((f) => ({ ...f, equipmentId: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
            >
              <option value="">Select equipment...</option>
              {eqList?.items.map((eq) => (
                <option key={eq.equipment_id} value={eq.equipment_id}>
                  {eq.asset_number} — {eq.equipment_name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Type</label>
              <select
                value={form.maintenanceType}
                onChange={(e) => setForm((f) => ({ ...f, maintenanceType: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                <option value="CORRECTIVE">CORRECTIVE</option>
                <option value="PREVENTIVE">PREVENTIVE</option>
                <option value="INSPECTION">INSPECTION</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Initial Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                <option value="IN_PROGRESS">IN PROGRESS</option>
                <option value="SCHEDULED">SCHEDULED</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Problem / Work Needed *</label>
            <textarea
              required
              rows={3}
              value={form.problemDescription}
              onChange={(e) => setForm((f) => ({ ...f, problemDescription: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Technician / Provider</label>
              <input
                value={form.serviceProvider}
                onChange={(e) => setForm((f) => ({ ...f, serviceProvider: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Estimated Cost (TZS)</label>
              <input
                type="number"
                min="0"
                value={form.costTzs}
                onChange={(e) => setForm((f) => ({ ...f, costTzs: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="w-full py-2.5 rounded-xl bg-indigo-600 text-white font-semibold"
          >
            {createMutation.isPending ? 'Saving...' : 'Create Maintenance Ticket'}
          </button>
        </form>
      </Drawer>

      <Drawer
        open={Boolean(completeTarget)}
        onClose={() => setCompleteTarget(null)}
        title={`Complete Maintenance — ${completeTarget?.asset_number ?? ''}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            completeMutation.mutate();
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Work Performed *</label>
            <textarea
              required
              rows={3}
              value={completeForm.workPerformed}
              onChange={(e) => setCompleteForm((f) => ({ ...f, workPerformed: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Service Provider</label>
            <input
              value={completeForm.serviceProvider}
              onChange={(e) => setCompleteForm((f) => ({ ...f, serviceProvider: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Final Cost (TZS)</label>
              <input
                type="number"
                min="0"
                value={completeForm.costTzs}
                onChange={(e) => setCompleteForm((f) => ({ ...f, costTzs: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Post-Repair Condition *</label>
              <select
                value={completeForm.conditionAfter}
                onChange={(e) => setCompleteForm((f) => ({ ...f, conditionAfter: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                <option value="GOOD">GOOD</option>
                <option value="NEEDS_REPAIR">NEEDS REPAIR</option>
                <option value="BROKEN">BROKEN</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={completeMutation.isPending}
            className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-semibold"
          >
            {completeMutation.isPending ? 'Completing...' : 'Complete & Restore Asset'}
          </button>
        </form>
      </Drawer>
    </div>
  );
}

