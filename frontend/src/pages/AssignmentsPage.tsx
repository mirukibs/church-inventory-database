import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserCheck, Plus } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { useReferenceData } from '../lib/useReferenceData';
import { formatDate, type EquipmentRow } from '../lib/types';
import { ConditionBadge, StatusBadge } from '../components/Badges';
import { Drawer } from '../components/Drawer';
import { useToast } from '../components/ToastProvider';

interface AssignmentRow {
  assignment_id: string;
  equipment_id: string;
  asset_number: string;
  equipment_name: string;
  department_name: string;
  custodian_name: string | null;
  assigned_date: string;
  released_date: string | null;
  condition_on_assign: string | null;
  condition_on_release: string | null;
  notes: string | null;
}

export function AssignmentsPage() {
  const { canWrite } = useAuth();
  const { notify } = useToast();
  const qc = useQueryClient();
  const { data: refs } = useReferenceData();
  const [activeOnly, setActiveOnly] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ equipmentId: '', departmentId: '', custodianPersonId: '', notes: '' });

  const { data, isLoading } = useQuery({
    queryKey: ['assignments', activeOnly],
    queryFn: () => apiFetch<{ items: AssignmentRow[] }>(`/api/assignments?activeOnly=${activeOnly}`),
  });

  const { data: eqList } = useQuery({
    queryKey: ['equipment-select'],
    queryFn: () => apiFetch<{ items: EquipmentRow[] }>('/api/equipment?limit=200'),
    enabled: open,
  });

  const assignMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/assignments', {
        method: 'POST',
        body: JSON.stringify({
          equipmentId: form.equipmentId,
          departmentId: form.departmentId,
          custodianPersonId: form.custodianPersonId || null,
          notes: form.notes || null,
        }),
      }),
    onSuccess: () => {
      notify('Custody assigned and previous assignment archived');
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['assignments'] });
      qc.invalidateQueries({ queryKey: ['equipment'] });
    },
    onError: (e) => notify(e instanceof ApiError ? e.message : 'Assignment failed', 'error'),
  });

  const releaseMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/assignments/${id}/release`, { method: 'POST', body: JSON.stringify({}) }),
    onSuccess: () => {
      notify('Custody released');
      qc.invalidateQueries({ queryKey: ['assignments'] });
      qc.invalidateQueries({ queryKey: ['equipment'] });
    },
    onError: (e) => notify(e instanceof ApiError ? e.message : 'Release failed', 'error'),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Custody & Department Assignments</h1>
          <p className="text-sm text-slate-500">
            Full historical ledger of which department and individual custodian holds responsibility for each asset.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 bg-white px-3 py-2 rounded-xl border border-slate-200">
            <input
              type="checkbox"
              checked={activeOnly}
              onChange={(e) => setActiveOnly(e.target.checked)}
            />
            Active only
          </label>
          {canWrite && (
            <button
              onClick={() => setOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
            >
              <Plus className="h-4 w-4" /> Assign / Reassign Custody
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <th className="p-3">Equipment</th>
              <th className="p-3">Department</th>
              <th className="p-3">Custodian</th>
              <th className="p-3">Assigned</th>
              <th className="p-3">Released</th>
              <th className="p-3">Condition</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr><td colSpan={7} className="p-8 text-center text-slate-400">Loading assignments...</td></tr>
            ) : (data?.items.length ?? 0) === 0 ? (
              <tr>
                <td colSpan={7} className="p-10 text-center text-slate-500">
                  <UserCheck className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                  No custody assignments found.
                </td>
              </tr>
            ) : (
              data?.items.map((a) => (
                <tr key={a.assignment_id} className="hover:bg-slate-50/70">
                  <td className="p-3">
                    <span className="font-mono font-semibold text-indigo-600 mr-1.5">{a.asset_number}</span>
                    <span className="font-semibold text-slate-900">{a.equipment_name}</span>
                  </td>
                  <td className="p-3 font-medium text-slate-800">{a.department_name}</td>
                  <td className="p-3 text-slate-700">{a.custodian_name ?? 'Department Pool'}</td>
                  <td className="p-3 text-slate-600">{formatDate(a.assigned_date)}</td>
                  <td className="p-3">
                    {a.released_date ? formatDate(a.released_date) : <StatusBadge value="IN_USE" />}
                  </td>
                  <td className="p-3">
                    <ConditionBadge value={a.condition_on_release ?? a.condition_on_assign} />
                  </td>
                  <td className="p-3 text-right">
                    {canWrite && !a.released_date && (
                      <button
                        onClick={() => releaseMutation.mutate(a.assignment_id)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 font-semibold text-slate-700"
                      >
                        Release
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Drawer open={open} onClose={() => setOpen(false)} title="Assign or Transfer Custody">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            assignMutation.mutate();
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
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Responsible Department *</label>
            <select
              required
              value={form.departmentId}
              onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
            >
              <option value="">Select department...</option>
              {refs?.departments.map((d) => (
                <option key={d.department_id} value={d.department_id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Custodian Person</label>
            <select
              value={form.custodianPersonId}
              onChange={(e) => setForm((f) => ({ ...f, custodianPersonId: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
            >
              <option value="">Department Pool (No specific person)</option>
              {refs?.people.map((p) => (
                <option key={p.person_id} value={p.person_id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Assignment Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={assignMutation.isPending}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
          >
            {assignMutation.isPending ? 'Assigning...' : 'Confirm Assignment'}
          </button>
        </form>
      </Drawer>
    </div>
  );
}

