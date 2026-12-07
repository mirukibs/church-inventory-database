import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeftRight, Plus, CheckCircle, RotateCcw, Clock } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { useReferenceData } from '../lib/useReferenceData';
import { formatDate, type EquipmentRow } from '../lib/types';
import { ConditionBadge, StatusBadge } from '../components/Badges';
import { Drawer } from '../components/Drawer';
import { useToast } from '../components/ToastProvider';

interface MovementRow {
  movement_id: string;
  equipment_id: string;
  asset_number: string;
  equipment_name: string;
  department_name: string | null;
  movement_type: string;
  movement_status: string;
  from_location_name: string | null;
  to_location_name: string | null;
  destination_name: string;
  moved_by_name: string;
  authorized_by_name: string | null;
  purpose: string | null;
  checkout_date: string;
  expected_return_date: string | null;
  actual_return_date: string | null;
  condition_out: string | null;
  condition_in: string | null;
  is_overdue: boolean;
}

export function MovementsPage() {
  const { canWrite, canManage } = useAuth();
  const { notify } = useToast();
  const qc = useQueryClient();
  const { data: refs } = useReferenceData();

  const [tab, setTab] = useState<'active' | 'requests' | 'history'>('active');
  const [createOpen, setCreateOpen] = useState(false);
  const [returnTarget, setReturnTarget] = useState<MovementRow | null>(null);
  const [returnCondition, setReturnCondition] = useState('GOOD');
  const [returnLocationId, setReturnLocationId] = useState('');
  const [returnNotes, setReturnNotes] = useState('');

  const [form, setForm] = useState({
    equipmentId: '',
    movementType: 'EXTERNAL_CHECKOUT',
    toLocationId: '',
    destinationName: '',
    movedByPersonId: '',
    authorizedByPersonId: '',
    expectedReturnDate: '',
    purpose: '',
  });

  const { data: movementsData, isLoading } = useQuery({
    queryKey: ['movements'],
    queryFn: () => apiFetch<{ items: MovementRow[] }>('/api/movements'),
  });

  const { data: eqList } = useQuery({
    queryKey: ['equipment-select'],
    queryFn: () => apiFetch<{ items: EquipmentRow[] }>('/api/equipment?limit=200'),
    enabled: createOpen,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['movements'] });
    qc.invalidateQueries({ queryKey: ['equipment'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/movements', {
        method: 'POST',
        body: JSON.stringify({
          equipmentId: form.equipmentId,
          movementType: form.movementType,
          toLocationId: form.toLocationId || null,
          destinationName: form.destinationName || null,
          movedByPersonId: form.movedByPersonId,
          authorizedByPersonId: form.authorizedByPersonId || null,
          expectedReturnDate: form.expectedReturnDate || null,
          purpose: form.purpose || null,
        }),
      }),
    onSuccess: () => {
      notify('Equipment movement logged');
      setCreateOpen(false);
      refresh();
    },
    onError: (e) => notify(e instanceof ApiError ? e.message : 'Failed to log movement', 'error'),
  });

  const returnMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/movements/${returnTarget!.movement_id}/return`, {
        method: 'POST',
        body: JSON.stringify({
          conditionIn: returnCondition,
          returnLocationId: returnLocationId || null,
          notes: returnNotes || null,
        }),
      }),
    onSuccess: () => {
      notify('Equipment returned and inspected');
      setReturnTarget(null);
      refresh();
    },
    onError: (e) => notify(e instanceof ApiError ? e.message : 'Return failed', 'error'),
  });

  const workflowAction = async (id: string, action: 'approve' | 'issue' | 'cancel') => {
    try {
      await apiFetch(`/api/movements/${id}/${action}`, { method: 'POST', body: JSON.stringify({}) });
      notify(`Movement ${action}ed`);
      refresh();
    } catch (e) {
      notify(e instanceof ApiError ? e.message : `Failed to ${action}`, 'error');
    }
  };

  const all = movementsData?.items ?? [];
  const filtered =
    tab === 'active'
      ? all.filter((m) => m.movement_status === 'CHECKED_OUT' && !m.actual_return_date)
      : tab === 'requests'
        ? all.filter((m) => m.movement_status === 'REQUESTED' || m.movement_status === 'APPROVED')
        : all;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Equipment Movements & Checkouts</h1>
          <p className="text-sm text-slate-500">
            Track internal room transfers, external ministry checkouts, borrow approvals, and return inspections.
          </p>
        </div>
        {canWrite && (
          <button
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
          >
            <Plus className="h-4 w-4" /> Log Movement / Checkout
          </button>
        )}
      </div>

      <div className="flex gap-2 border-b border-slate-200 text-xs font-semibold">
        {[
          { key: 'active', label: `Active Checkouts (${all.filter((m) => m.movement_status === 'CHECKED_OUT').length})` },
          { key: 'requests', label: `Borrow Requests (${all.filter((m) => m.movement_status === 'REQUESTED' || m.movement_status === 'APPROVED').length})` },
          { key: 'history', label: `All History (${all.length})` },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as typeof tab)}
            className={`px-4 py-2.5 border-b-2 ${
              tab === t.key ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="p-3">Equipment</th>
                <th className="p-3">Type</th>
                <th className="p-3">Route / Destination</th>
                <th className="p-3">Moved By</th>
                <th className="p-3">Dates</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr><td colSpan={7} className="p-8 text-center text-slate-400">Loading movements...</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-slate-500">
                    <ArrowLeftRight className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                    No movements in this view.
                  </td>
                </tr>
              ) : (
                filtered.map((m) => (
                  <tr key={m.movement_id} className="hover:bg-slate-50/70">
                    <td className="p-3">
                      <div className="font-mono font-semibold text-indigo-600">{m.asset_number}</div>
                      <div className="font-semibold text-slate-900">{m.equipment_name}</div>
                    </td>
                    <td className="p-3 text-slate-600">{m.movement_type.replace(/_/g, ' ')}</td>
                    <td className="p-3">
                      <div className="font-medium text-slate-800">{m.destination_name}</div>
                      {m.from_location_name && (
                        <div className="text-[11px] text-slate-400">From: {m.from_location_name}</div>
                      )}
                      {m.purpose && <div className="text-[11px] text-slate-500">{m.purpose}</div>}
                    </td>
                    <td className="p-3">
                      <div className="font-medium text-slate-800">{m.moved_by_name}</div>
                      {m.authorized_by_name && (
                        <div className="text-[11px] text-slate-400">Auth: {m.authorized_by_name}</div>
                      )}
                    </td>
                    <td className="p-3">
                      <div>Out: {formatDate(m.checkout_date)}</div>
                      {m.actual_return_date ? (
                        <div className="text-emerald-700">Returned: {formatDate(m.actual_return_date)}</div>
                      ) : m.expected_return_date ? (
                        <div className={m.is_overdue ? 'text-rose-600 font-semibold flex items-center gap-1' : 'text-slate-500'}>
                          {m.is_overdue && <Clock className="h-3 w-3" />}
                          Due: {formatDate(m.expected_return_date)}
                        </div>
                      ) : null}
                    </td>
                    <td className="p-3">
                      <StatusBadge value={m.movement_status} />
                      {m.condition_in && (
                        <div className="mt-1">
                          <ConditionBadge value={m.condition_in} />
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      {canWrite && m.movement_status === 'CHECKED_OUT' && (
                        <button
                          onClick={() => {
                            setReturnTarget(m);
                            setReturnCondition(m.condition_out ?? 'GOOD');
                            setReturnLocationId('');
                            setReturnNotes('');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Return
                        </button>
                      )}
                      {canManage && m.movement_status === 'REQUESTED' && (
                        <button
                          onClick={() => workflowAction(m.movement_id, 'approve')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-semibold mr-1"
                        >
                          <CheckCircle className="h-3.5 w-3.5" /> Approve
                        </button>
                      )}
                      {canWrite && m.movement_status === 'APPROVED' && (
                        <button
                          onClick={() => workflowAction(m.movement_id, 'issue')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 text-white font-semibold mr-1"
                        >
                          Issue Out
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Movement Drawer */}
      <Drawer open={createOpen} onClose={() => setCreateOpen(false)} title="Log Equipment Movement">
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
                  {eq.asset_number} — {eq.equipment_name} ({eq.location_name ?? 'No location'})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Movement Type *</label>
              <select
                value={form.movementType}
                onChange={(e) => setForm((f) => ({ ...f, movementType: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                <option value="EXTERNAL_CHECKOUT">External Checkout</option>
                <option value="INTERNAL_TRANSFER">Internal Room Transfer</option>
                <option value="BORROW_REQUEST">Borrow Request (Needs Approval)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Moved / Requested By *</label>
              <select
                required
                value={form.movedByPersonId}
                onChange={(e) => setForm((f) => ({ ...f, movedByPersonId: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                <option value="">Select person...</option>
                {refs?.people.map((p) => (
                  <option key={p.person_id} value={p.person_id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Destination Church Location</label>
            <select
              value={form.toLocationId}
              onChange={(e) => setForm((f) => ({ ...f, toLocationId: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
            >
              <option value="">None / External Venue</option>
              {refs?.locations.map((l) => (
                <option key={l.location_id} value={l.location_id}>
                  {l.name} ({l.location_type})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Destination Name / Event</label>
            <input
              value={form.destinationName}
              onChange={(e) => setForm((f) => ({ ...f, destinationName: e.target.value }))}
              placeholder="e.g. Dodoma Youth Crusade, Main Sanctuary"
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Authorized By</label>
              <select
                value={form.authorizedByPersonId}
                onChange={(e) => setForm((f) => ({ ...f, authorizedByPersonId: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                <option value="">Optional</option>
                {refs?.people.map((p) => (
                  <option key={p.person_id} value={p.person_id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Expected Return Date</label>
              <input
                type="date"
                value={form.expectedReturnDate}
                onChange={(e) => setForm((f) => ({ ...f, expectedReturnDate: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Purpose</label>
            <textarea
              rows={2}
              value={form.purpose}
              onChange={(e) => setForm((f) => ({ ...f, purpose: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
          >
            {createMutation.isPending ? 'Recording...' : 'Record Movement'}
          </button>
        </form>
      </Drawer>

      {/* Return Inspection Drawer */}
      <Drawer
        open={Boolean(returnTarget)}
        onClose={() => setReturnTarget(null)}
        title={`Return Inspection — ${returnTarget?.asset_number ?? ''}`}
        subtitle={returnTarget?.equipment_name}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            returnMutation.mutate();
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Condition on Return *</label>
            <select
              value={returnCondition}
              onChange={(e) => setReturnCondition(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
            >
              <option value="GOOD">GOOD</option>
              <option value="NEEDS_REPAIR">NEEDS REPAIR</option>
              <option value="BROKEN">BROKEN</option>
              <option value="UNKNOWN">UNKNOWN</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Return Storage Location</label>
            <select
              value={returnLocationId}
              onChange={(e) => setReturnLocationId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
            >
              <option value="">Restore original location</option>
              {refs?.locations.map((l) => (
                <option key={l.location_id} value={l.location_id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Inspection Notes</label>
            <textarea
              rows={3}
              value={returnNotes}
              onChange={(e) => setReturnNotes(e.target.value)}
              placeholder="Note any missing accessories or wear..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={returnMutation.isPending}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
          >
            {returnMutation.isPending ? 'Completing Return...' : 'Complete Return Check-In'}
          </button>
        </form>
      </Drawer>
    </div>
  );
}

