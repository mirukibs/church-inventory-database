import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Boxes, Plus, ArrowUpDown, AlertCircle, History } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { useReferenceData } from '../lib/useReferenceData';
import { formatTzs } from '../lib/types';
import { Drawer } from '../components/Drawer';
import { useToast } from '../components/ToastProvider';

interface ConsumableRow {
  consumable_id: string;
  sku: string;
  item_name: string;
  category_name: string | null;
  unit_of_measure: string;
  current_quantity: number;
  reorder_level: number;
  unit_cost_tzs: string | null;
  location_name: string | null;
  department_name: string | null;
  is_low_stock: boolean;
}

interface StockMoveRow {
  stock_movement_id: string;
  movement_type: string;
  quantity_delta: number;
  resulting_quantity: number;
  department_name: string | null;
  person_name: string | null;
  recorded_by_name: string | null;
  reference_note: string | null;
  movement_date: string;
}

export function ConsumablesPage() {
  const { canWrite } = useAuth();
  const { notify } = useToast();
  const qc = useQueryClient();
  const { data: refs } = useReferenceData();

  const [createOpen, setCreateOpen] = useState(false);
  const [moveTarget, setMoveTarget] = useState<ConsumableRow | null>(null);
  const [ledgerTarget, setLedgerTarget] = useState<ConsumableRow | null>(null);

  const [newForm, setNewForm] = useState({
    sku: '',
    itemName: '',
    unitOfMeasure: 'pcs',
    initialQuantity: '0',
    reorderLevel: '5',
    unitCostTzs: '',
    locationId: '',
    departmentId: '',
  });
  const [moveForm, setMoveForm] = useState({
    movementType: 'ISSUE',
    quantity: '1',
    departmentId: '',
    personId: '',
    referenceNote: '',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['consumables'],
    queryFn: () => apiFetch<{ items: ConsumableRow[] }>('/api/consumables'),
  });

  const { data: ledgerData } = useQuery({
    queryKey: ['stock-ledger', ledgerTarget?.consumable_id],
    queryFn: () =>
      apiFetch<{ items: StockMoveRow[] }>(`/api/consumables/${ledgerTarget!.consumable_id}/movements`),
    enabled: Boolean(ledgerTarget),
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['consumables'] });
    qc.invalidateQueries({ queryKey: ['stock-ledger'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/consumables', {
        method: 'POST',
        body: JSON.stringify({
          sku: newForm.sku.trim(),
          itemName: newForm.itemName.trim(),
          unitOfMeasure: newForm.unitOfMeasure.trim() || 'pcs',
          initialQuantity: Number(newForm.initialQuantity) || 0,
          reorderLevel: Number(newForm.reorderLevel) || 5,
          unitCostTzs: newForm.unitCostTzs ? Number(newForm.unitCostTzs) : null,
          locationId: newForm.locationId || null,
          departmentId: newForm.departmentId || null,
        }),
      }),
    onSuccess: () => {
      notify('Consumable stock item created');
      setCreateOpen(false);
      refresh();
    },
    onError: (e) => notify(e instanceof ApiError ? e.message : 'Failed to create consumable', 'error'),
  });

  const moveMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/consumables/${moveTarget!.consumable_id}/movements`, {
        method: 'POST',
        body: JSON.stringify({
          movementType: moveForm.movementType,
          quantity: Number(moveForm.quantity),
          departmentId: moveForm.departmentId || null,
          personId: moveForm.personId || null,
          referenceNote: moveForm.referenceNote || null,
        }),
      }),
    onSuccess: () => {
      notify('Stock ledger updated');
      setMoveTarget(null);
      refresh();
    },
    onError: (e) => notify(e instanceof ApiError ? e.message : 'Stock movement failed', 'error'),
  });

  const lowCount = (data?.items ?? []).filter((c) => c.is_low_stock).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Consumables & Stock Ledger</h1>
          <p className="text-sm text-slate-500">
            Track batteries, cables, tape, cartridges, and supplies with an append-only stock movement ledger.
          </p>
        </div>
        {canWrite && (
          <button
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
          >
            <Plus className="h-4 w-4" /> Add Consumable Item
          </button>
        )}
      </div>

      {lowCount > 0 && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 flex items-center gap-2.5 text-xs font-medium text-rose-900">
          <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
          <span>{lowCount} consumable item(s) are at or below their reorder level and require replenishment.</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <th className="p-3">SKU</th>
              <th className="p-3">Item</th>
              <th className="p-3">Location / Dept</th>
              <th className="p-3">Stock On Hand</th>
              <th className="p-3">Reorder At</th>
              <th className="p-3">Unit Cost</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr><td colSpan={7} className="p-8 text-center text-slate-400">Loading stock...</td></tr>
            ) : (data?.items.length ?? 0) === 0 ? (
              <tr>
                <td colSpan={7} className="p-10 text-center text-slate-500">
                  <Boxes className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                  No consumables found.
                </td>
              </tr>
            ) : (
              data?.items.map((c) => (
                <tr key={c.consumable_id} className="hover:bg-slate-50/70">
                  <td className="p-3 font-mono font-semibold text-indigo-600">{c.sku}</td>
                  <td className="p-3">
                    <div className="font-semibold text-slate-900">{c.item_name}</div>
                    {c.is_low_stock && (
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                        LOW STOCK
                      </span>
                    )}
                  </td>
                  <td className="p-3 text-slate-600">
                    <div>{c.location_name ?? '—'}</div>
                    <div className="text-[11px] text-slate-400">{c.department_name ?? ''}</div>
                  </td>
                  <td className="p-3 font-bold text-slate-900">
                    {c.current_quantity} {c.unit_of_measure}
                  </td>
                  <td className="p-3 text-slate-500">
                    {c.reorder_level} {c.unit_of_measure}
                  </td>
                  <td className="p-3 text-slate-700">{formatTzs(c.unit_cost_tzs)}</td>
                  <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                    <button
                      onClick={() => setLedgerTarget(c)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 font-semibold"
                    >
                      <History className="h-3.5 w-3.5" /> Ledger
                    </button>
                    {canWrite && (
                      <button
                        onClick={() => {
                          setMoveTarget(c);
                          setMoveForm({
                            movementType: 'ISSUE',
                            quantity: '1',
                            departmentId: '',
                            personId: '',
                            referenceNote: '',
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-semibold"
                      >
                        <ArrowUpDown className="h-3.5 w-3.5" /> Adjust / Issue
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Drawer open={createOpen} onClose={() => setCreateOpen(false)} title="Add Consumable Stock Item">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4 text-xs"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">SKU *</label>
              <input required value={newForm.sku} onChange={(e) => setNewForm((f) => ({ ...f, sku: e.target.value }))} placeholder="CON-0006" className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Unit of Measure *</label>
              <input required value={newForm.unitOfMeasure} onChange={(e) => setNewForm((f) => ({ ...f, unitOfMeasure: e.target.value }))} placeholder="pcs, packs, rolls" className="w-full rounded-xl border border-slate-200 px-3 py-2" />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Item Name *</label>
            <input required value={newForm.itemName} onChange={(e) => setNewForm((f) => ({ ...f, itemName: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Initial Qty</label>
              <input type="number" min="0" value={newForm.initialQuantity} onChange={(e) => setNewForm((f) => ({ ...f, initialQuantity: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reorder Level</label>
              <input type="number" min="0" value={newForm.reorderLevel} onChange={(e) => setNewForm((f) => ({ ...f, reorderLevel: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Unit Cost (TZS)</label>
              <input type="number" min="0" value={newForm.unitCostTzs} onChange={(e) => setNewForm((f) => ({ ...f, unitCostTzs: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select value={newForm.locationId} onChange={(e) => setNewForm((f) => ({ ...f, locationId: e.target.value }))} className="rounded-xl border border-slate-200 px-3 py-2 bg-white">
              <option value="">Location...</option>
              {refs?.locations.map((l) => <option key={l.location_id} value={l.location_id}>{l.name}</option>)}
            </select>
            <select value={newForm.departmentId} onChange={(e) => setNewForm((f) => ({ ...f, departmentId: e.target.value }))} className="rounded-xl border border-slate-200 px-3 py-2 bg-white">
              <option value="">Department...</option>
              {refs?.departments.map((d) => <option key={d.department_id} value={d.department_id}>{d.name}</option>)}
            </select>
          </div>
          <button type="submit" disabled={createMutation.isPending} className="w-full py-2.5 rounded-xl bg-indigo-600 text-white font-semibold">
            Create Stock Item
          </button>
        </form>
      </Drawer>

      <Drawer
        open={Boolean(moveTarget)}
        onClose={() => setMoveTarget(null)}
        title={`Stock Movement — ${moveTarget?.item_name ?? ''}`}
        subtitle={`Current on hand: ${moveTarget?.current_quantity ?? 0} ${moveTarget?.unit_of_measure ?? ''}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            moveMutation.mutate();
          }}
          className="space-y-4 text-xs"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Movement Type *</label>
              <select
                value={moveForm.movementType}
                onChange={(e) => setMoveForm((f) => ({ ...f, movementType: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                <option value="ISSUE">ISSUE (Subtract)</option>
                <option value="RECEIPT">RECEIPT (Add)</option>
                <option value="RETURN">RETURN (Add)</option>
                <option value="LOSS">LOSS (Subtract)</option>
                <option value="ADJUSTMENT">ADJUSTMENT (+/-)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Quantity *</label>
              <input
                type="number"
                required
                value={moveForm.quantity}
                onChange={(e) => setMoveForm((f) => ({ ...f, quantity: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select value={moveForm.departmentId} onChange={(e) => setMoveForm((f) => ({ ...f, departmentId: e.target.value }))} className="rounded-xl border border-slate-200 px-3 py-2 bg-white">
              <option value="">Department (optional)</option>
              {refs?.departments.map((d) => <option key={d.department_id} value={d.department_id}>{d.name}</option>)}
            </select>
            <select value={moveForm.personId} onChange={(e) => setMoveForm((f) => ({ ...f, personId: e.target.value }))} className="rounded-xl border border-slate-200 px-3 py-2 bg-white">
              <option value="">Person (optional)</option>
              {refs?.people.map((p) => <option key={p.person_id} value={p.person_id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Reference Note</label>
            <input
              value={moveForm.referenceNote}
              onChange={(e) => setMoveForm((f) => ({ ...f, referenceNote: e.target.value }))}
              placeholder="e.g. Issued for Sunday morning worship"
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            />
          </div>
          <button type="submit" disabled={moveMutation.isPending} className="w-full py-2.5 rounded-xl bg-indigo-600 text-white font-semibold">
            Record Stock Movement
          </button>
        </form>
      </Drawer>

      <Drawer
        open={Boolean(ledgerTarget)}
        onClose={() => setLedgerTarget(null)}
        title={`Stock Ledger — ${ledgerTarget?.item_name ?? ''}`}
      >
        <div className="space-y-2.5 text-xs">
          {(ledgerData?.items ?? []).map((sm) => (
            <div key={sm.stock_movement_id} className="p-3 rounded-xl border border-slate-200 flex justify-between items-center">
              <div>
                <div className="font-semibold text-slate-900">
                  {sm.movement_type}{' '}
                  <span className={sm.quantity_delta > 0 ? 'text-emerald-600' : 'text-rose-600'}>
                    ({sm.quantity_delta > 0 ? `+${sm.quantity_delta}` : sm.quantity_delta})
                  </span>
                </div>
                <div className="text-slate-500">
                  {sm.reference_note ?? 'No note'} • {sm.department_name ?? ''} {sm.person_name ? `• ${sm.person_name}` : ''}
                </div>
                <div className="text-[11px] text-slate-400">
                  {new Date(sm.movement_date).toLocaleString()} {sm.recorded_by_name ? `by ${sm.recorded_by_name}` : ''}
                </div>
              </div>
              <div className="text-right font-mono font-bold text-slate-800">
                Bal: {sm.resulting_quantity}
              </div>
            </div>
          ))}
        </div>
      </Drawer>
    </div>
  );
}

