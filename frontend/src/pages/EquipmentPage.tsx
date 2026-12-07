import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Download,
  Package,
  ArrowLeftRight,
  UserCheck,
  Wrench,
  AlertTriangle,
  Archive,
  Edit3,
  Loader2,
} from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { useReferenceData } from '../lib/useReferenceData';
import { formatDate, formatTzs, type EquipmentRow } from '../lib/types';
import { ConditionBadge, StatusBadge } from '../components/Badges';
import { Drawer } from '../components/Drawer';
import { QrTagCard } from '../components/QrTagCard';
import { useToast } from '../components/ToastProvider';

interface EquipmentDetailResponse {
  equipment: EquipmentRow;
  timeline: {
    auditLogs: { audit_id: string; changed_field: string; old_value: string | null; new_value: string | null; changed_at: string; actor_name: string | null }[];
    movements: { movement_id: string; movement_type: string; movement_status: string; destination_name: string; moved_by_name: string; checkout_date: string; expected_return_date: string | null; actual_return_date: string | null }[];
    assignments: { assignment_id: string; department_name: string; custodian_name: string | null; assigned_date: string; released_date: string | null; notes: string | null }[];
    maintenance: { maintenance_id: string; maintenance_type: string; status: string; problem_description: string; cost_tzs: string; reported_date: string; completed_date: string | null }[];
    incidents: { incident_id: string; incident_type: string; status: string; description: string; incident_date: string }[];
  };
}

export function EquipmentPage() {
  const { canWrite, canManage } = useAuth();
  const { notify } = useToast();
  const qc = useQueryClient();
  const { data: refs } = useReferenceData();

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [condition, setCondition] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkActionOpen, setBulkActionOpen] = useState(false);
  const [bulkPatch, setBulkPatch] = useState({ locationId: '', departmentId: '', status: '' });

  const [detailId, setDetailId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'audit' | 'movements' | 'assignments' | 'maintenance' | 'incidents'>('overview');
  const [formOpen, setFormOpen] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState<EquipmentRow | null>(null);

  const [quickAction, setQuickAction] = useState<null | 'checkout' | 'assign' | 'maintenance' | 'incident' | 'retire'>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const queryStr = new URLSearchParams({
    page: String(page),
    limit: '25',
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    ...(departmentId ? { departmentId } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(locationId ? { locationId } : {}),
    ...(condition ? { condition } : {}),
    ...(status ? { status } : {}),
  }).toString();

  const { data, isLoading } = useQuery({
    queryKey: ['equipment', queryStr],
    queryFn: () =>
      apiFetch<{ items: EquipmentRow[]; total: number; page: number; limit: number }>(
        `/api/equipment?${queryStr}`,
      ),
  });

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ['equipment-detail', detailId],
    queryFn: () => apiFetch<EquipmentDetailResponse>(`/api/equipment/${detailId}`),
    enabled: Boolean(detailId),
  });

  const refreshAll = () => {
    qc.invalidateQueries({ queryKey: ['equipment'] });
    qc.invalidateQueries({ queryKey: ['equipment-detail'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const bulkMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/equipment/bulk', {
        method: 'POST',
        body: JSON.stringify({
          equipmentIds: selectedIds,
          ...(bulkPatch.locationId ? { locationId: bulkPatch.locationId } : {}),
          ...(bulkPatch.departmentId ? { departmentId: bulkPatch.departmentId } : {}),
          ...(bulkPatch.status ? { status: bulkPatch.status } : {}),
        }),
      }),
    onSuccess: () => {
      notify(`Updated ${selectedIds.length} selected items`);
      setSelectedIds([]);
      setBulkActionOpen(false);
      refreshAll();
    },
    onError: (err) => notify(err instanceof ApiError ? err.message : 'Bulk update failed', 'error'),
  });

  const handleExportCsv = async () => {
    try {
      const csv = await apiFetch<string>('/api/equipment/export.csv');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'church-equipment-register.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      notify('Failed to export CSV', 'error');
    }
  };

  const items = data?.items ?? [];
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / 25));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Equipment Master Register</h1>
          <p className="text-sm text-slate-500">
            {data?.total ?? 0} tracked equipment records • Click any row to inspect lifecycle history or act.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
          {canWrite && (
            <button
              onClick={() => {
                setEditingEquipment(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
            >
              <Plus className="h-4 w-4" /> Add Equipment
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-soft space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-6 gap-2.5">
          <div className="md:col-span-2 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, EQ-#, tag, serial, brand..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <select
            value={departmentId}
            onChange={(e) => {
              setDepartmentId(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
          >
            <option value="">All Departments</option>
            {refs?.departments.map((d) => (
              <option key={d.department_id} value={d.department_id}>
                {d.name}
              </option>
            ))}
          </select>
          <select
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
          >
            <option value="">All Categories</option>
            {refs?.categories.map((c) => (
              <option key={c.category_id} value={c.category_id}>
                {c.parent_category_name ? `${c.parent_category_name} › ${c.name}` : c.name}
              </option>
            ))}
          </select>
          <select
            value={condition}
            onChange={(e) => {
              setCondition(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
          >
            <option value="">All Conditions</option>
            <option value="GOOD">GOOD</option>
            <option value="NEEDS_REPAIR">NEEDS REPAIR</option>
            <option value="BROKEN">BROKEN</option>
            <option value="UNKNOWN">UNKNOWN</option>
          </select>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
          >
            <option value="">Active Statuses</option>
            <option value="IN_USE">IN USE</option>
            <option value="IN_STORAGE">IN STORAGE</option>
            <option value="CHECKED_OUT">CHECKED OUT</option>
            <option value="UNDER_MAINTENANCE">UNDER MAINTENANCE</option>
            <option value="LOST">LOST</option>
            <option value="RETIRED">RETIRED</option>
            <option value="DISPOSED">DISPOSED</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <select
              value={locationId}
              onChange={(e) => {
                setLocationId(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs bg-white"
            >
              <option value="">All Locations</option>
              {refs?.locations.map((l) => (
                <option key={l.location_id} value={l.location_id}>
                  {l.name}
                </option>
              ))}
            </select>
            {(searchInput || departmentId || categoryId || locationId || condition || status) && (
              <button
                onClick={() => {
                  setSearchInput('');
                  setDebouncedSearch('');
                  setDepartmentId('');
                  setCategoryId('');
                  setLocationId('');
                  setCondition('');
                  setStatus('');
                }}
                className="text-indigo-600 font-semibold hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>

          {canWrite && selectedIds.length > 0 && (
            <div className="flex items-center gap-2 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-xl">
              <span className="font-semibold text-indigo-800">{selectedIds.length} selected</span>
              <button
                onClick={() => setBulkActionOpen(true)}
                className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-semibold"
              >
                Bulk Update
              </button>
              <button onClick={() => setSelectedIds([])} className="text-indigo-700 hover:underline">
                Clear
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bulk Action Bar Modal */}
      {bulkActionOpen && (
        <div className="bg-white rounded-2xl border border-indigo-200 p-4 shadow-soft flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Move Location</label>
            <select
              value={bulkPatch.locationId}
              onChange={(e) => setBulkPatch((p) => ({ ...p, locationId: e.target.value }))}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            >
              <option value="">No change</option>
              {refs?.locations.map((l) => (
                <option key={l.location_id} value={l.location_id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Assign Department</label>
            <select
              value={bulkPatch.departmentId}
              onChange={(e) => setBulkPatch((p) => ({ ...p, departmentId: e.target.value }))}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            >
              <option value="">No change</option>
              {refs?.departments.map((d) => (
                <option key={d.department_id} value={d.department_id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Set Status</label>
            <select
              value={bulkPatch.status}
              onChange={(e) => setBulkPatch((p) => ({ ...p, status: e.target.value }))}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            >
              <option value="">No change</option>
              <option value="IN_USE">IN USE</option>
              <option value="IN_STORAGE">IN STORAGE</option>
              <option value="UNDER_MAINTENANCE">UNDER MAINTENANCE</option>
            </select>
          </div>
          <button
            onClick={() => bulkMutation.mutate()}
            disabled={bulkMutation.isPending}
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
          >
            Apply to {selectedIds.length} items
          </button>
          <button
            onClick={() => setBulkActionOpen(false)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                {canWrite && (
                  <th className="p-3 w-10">
                    <input
                      type="checkbox"
                      checked={items.length > 0 && selectedIds.length === items.length}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? items.map((i) => i.equipment_id) : [])
                      }
                    />
                  </th>
                )}
                <th className="p-3">Asset #</th>
                <th className="p-3">Equipment</th>
                <th className="p-3">Category</th>
                <th className="p-3">Department / Location</th>
                <th className="p-3">Qty</th>
                <th className="p-3">Condition</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Value (TZS)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {isLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={9} className="p-3">
                      <div className="h-5 bg-slate-100 rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-slate-500">
                    <Package className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                    No equipment matches your current filters.
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr
                    key={row.equipment_id}
                    onClick={() => {
                      setDetailId(row.equipment_id);
                      setDetailTab('overview');
                      setQuickAction(null);
                    }}
                    className="hover:bg-indigo-50/40 cursor-pointer transition-colors"
                  >
                    {canWrite && (
                      <td className="p-3" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(row.equipment_id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? [...prev, row.equipment_id]
                                : prev.filter((id) => id !== row.equipment_id),
                            )
                          }
                        />
                      </td>
                    )}
                    <td className="p-3 font-mono font-semibold text-indigo-600 whitespace-nowrap">
                      {row.asset_number}
                      {row.asset_tag && (
                        <div className="text-[10px] text-slate-400 font-normal">Tag: {row.asset_tag}</div>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="font-semibold text-slate-900">{row.equipment_name}</div>
                      {(row.brand || row.model) && (
                        <div className="text-[11px] text-slate-500">
                          {[row.brand, row.model].filter(Boolean).join(' • ')}
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-slate-600">
                      {row.parent_category_name ? `${row.parent_category_name} / ` : ''}
                      {row.category_name}
                    </td>
                    <td className="p-3">
                      <div className="font-medium text-slate-800">{row.department_name ?? 'Unassigned'}</div>
                      <div className="text-[11px] text-slate-500">{row.location_name ?? 'No location'}</div>
                    </td>
                    <td className="p-3 font-semibold text-slate-700">{row.quantity}</td>
                    <td className="p-3">
                      <ConditionBadge value={row.condition} />
                    </td>
                    <td className="p-3">
                      <StatusBadge value={row.status} />
                    </td>
                    <td className="p-3 text-right font-medium text-slate-800 whitespace-nowrap">
                      {formatTzs(row.purchase_price_tzs)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600 bg-slate-50/50">
          <span>
            Page {page} of {totalPages} ({data?.total ?? 0} total)
          </span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1 rounded-lg border border-slate-200 bg-white disabled:opacity-40"
            >
              Previous
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1 rounded-lg border border-slate-200 bg-white disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Equipment Detail Slide-Over Drawer */}
      <Drawer
        open={Boolean(detailId)}
        onClose={() => {
          setDetailId(null);
          setQuickAction(null);
        }}
        title={detailData?.equipment.equipment_name ?? 'Equipment Details'}
        subtitle={
          detailData
            ? `${detailData.equipment.asset_number} • ${detailData.equipment.department_name ?? 'Unassigned'}`
            : ''
        }
        widthClass="max-w-3xl"
      >
        {detailLoading || !detailData ? (
          <div className="flex items-center justify-center py-16 text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <div className="space-y-5">
            <QrTagCard
              assetNumber={detailData.equipment.asset_number}
              assetTag={detailData.equipment.asset_tag}
              equipmentName={detailData.equipment.equipment_name}
              departmentName={detailData.equipment.department_name}
            />

            {canWrite && (
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => {
                    setEditingEquipment(detailData.equipment);
                    setFormOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  onClick={() => setQuickAction('checkout')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-xs font-semibold hover:bg-sky-100"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" /> Check Out / Move
                </button>
                <button
                  onClick={() => setQuickAction('assign')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold hover:bg-indigo-100"
                >
                  <UserCheck className="h-3.5 w-3.5" /> Assign Custody
                </button>
                <button
                  onClick={() => setQuickAction('maintenance')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-50 border border-purple-200 text-purple-800 text-xs font-semibold hover:bg-purple-100"
                >
                  <Wrench className="h-3.5 w-3.5" /> Log Maintenance
                </button>
                <button
                  onClick={() => setQuickAction('incident')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold hover:bg-amber-100"
                >
                  <AlertTriangle className="h-3.5 w-3.5" /> Report Incident
                </button>
                {canManage && detailData.equipment.status !== 'DISPOSED' && (
                  <button
                    onClick={() => setQuickAction('retire')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold hover:bg-rose-100"
                  >
                    <Archive className="h-3.5 w-3.5" /> Retire / Dispose
                  </button>
                )}
              </div>
            )}

            {quickAction && (
              <QuickEquipmentActionForm
                action={quickAction}
                equipment={detailData.equipment}
                refs={refs}
                onClose={() => setQuickAction(null)}
                onSuccess={() => {
                  setQuickAction(null);
                  refreshAll();
                }}
              />
            )}

            {/* Tabs */}
            <div className="border-b border-slate-200 flex gap-4 text-xs font-semibold overflow-x-auto">
              {(
                [
                  ['overview', 'Overview'],
                  ['movements', `Movements (${detailData.timeline.movements.length})`],
                  ['assignments', `Custody (${detailData.timeline.assignments.length})`],
                  ['maintenance', `Maintenance (${detailData.timeline.maintenance.length})`],
                  ['incidents', `Incidents (${detailData.timeline.incidents.length})`],
                  ['audit', `Audit (${detailData.timeline.auditLogs.length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setDetailTab(key)}
                  className={`pb-2.5 border-b-2 whitespace-nowrap ${
                    detailTab === key
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {detailTab === 'overview' && (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <InfoRow label="Condition" value={<ConditionBadge value={detailData.equipment.condition} />} />
                <InfoRow label="Operational Status" value={<StatusBadge value={detailData.equipment.status} />} />
                <InfoRow label="Category" value={`${detailData.equipment.parent_category_name ?? ''} › ${detailData.equipment.category_name ?? ''}`} />
                <InfoRow label="Tracking" value={`${detailData.equipment.tracking_method} (Qty: ${detailData.equipment.quantity})`} />
                <InfoRow label="Department" value={detailData.equipment.department_name ?? '—'} />
                <InfoRow label="Current Location" value={detailData.equipment.location_name ?? '—'} />
                <InfoRow label="Custodian" value={detailData.equipment.custodian_name ?? '—'} />
                <InfoRow label="Ownership" value={`${detailData.equipment.ownership}${detailData.equipment.owner_name ? ` (${detailData.equipment.owner_name})` : ''}`} />
                <InfoRow label="Brand / Model" value={[detailData.equipment.brand, detailData.equipment.model].filter(Boolean).join(' / ') || '—'} />
                <InfoRow label="Serial Number" value={detailData.equipment.serial_number ?? '—'} />
                <InfoRow label="Acquisition Source" value={detailData.equipment.acquisition_source} />
                <InfoRow label="Purchase Price" value={formatTzs(detailData.equipment.purchase_price_tzs)} />
                <InfoRow label="Purchase Date" value={formatDate(detailData.equipment.purchase_date)} />
                <InfoRow label="Warranty Expiry" value={formatDate(detailData.equipment.warranty_expiry_date)} />
                <InfoRow label="Supplier / Donor" value={detailData.equipment.supplier_or_donor ?? '—'} />
                <InfoRow label="Total Maint. Cost" value={formatTzs(detailData.equipment.total_maintenance_cost_tzs)} />
                <div className="col-span-2 p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[11px] font-semibold text-slate-500 mb-1">Specifications & Notes</div>
                  <div className="text-slate-700 whitespace-pre-wrap">
                    {detailData.equipment.specifications || 'No specifications recorded.'}
                  </div>
                  {detailData.equipment.notes && (
                    <div className="mt-2 pt-2 border-t border-slate-200 text-slate-600">
                      Notes: {detailData.equipment.notes}
                    </div>
                  )}
                </div>
              </div>
            )}

            {detailTab === 'movements' && (
              <div className="space-y-2 text-xs">
                {detailData.timeline.movements.length === 0 ? (
                  <p className="text-slate-400 py-6 text-center">No movements logged for this item.</p>
                ) : (
                  detailData.timeline.movements.map((m) => (
                    <div key={m.movement_id} className="p-3 rounded-xl border border-slate-200 flex justify-between">
                      <div>
                        <div className="font-semibold text-slate-800">{m.destination_name}</div>
                        <div className="text-slate-500">
                          {m.movement_type.replace(/_/g, ' ')} • Moved by {m.moved_by_name} on {formatDate(m.checkout_date)}
                        </div>
                      </div>
                      <StatusBadge value={m.movement_status} />
                    </div>
                  ))
                )}
              </div>
            )}

            {detailTab === 'assignments' && (
              <div className="space-y-2 text-xs">
                {detailData.timeline.assignments.map((a) => (
                  <div key={a.assignment_id} className="p-3 rounded-xl border border-slate-200 flex justify-between">
                    <div>
                      <div className="font-semibold text-slate-800">
                        {a.department_name} {a.custodian_name ? `— ${a.custodian_name}` : ''}
                      </div>
                      <div className="text-slate-500">
                        Assigned {formatDate(a.assigned_date)}
                        {a.released_date ? ` • Released ${formatDate(a.released_date)}` : ' • Currently Active'}
                      </div>
                    </div>
                    <StatusBadge value={a.released_date ? 'RETURNED' : 'IN_USE'} />
                  </div>
                ))}
              </div>
            )}

            {detailTab === 'maintenance' && (
              <div className="space-y-2 text-xs">
                {detailData.timeline.maintenance.length === 0 ? (
                  <p className="text-slate-400 py-6 text-center">No maintenance records.</p>
                ) : (
                  detailData.timeline.maintenance.map((m) => (
                    <div key={m.maintenance_id} className="p-3 rounded-xl border border-slate-200 flex justify-between">
                      <div>
                        <div className="font-semibold text-slate-800">{m.problem_description}</div>
                        <div className="text-slate-500">
                          {m.maintenance_type} • {formatDate(m.reported_date)} • {formatTzs(m.cost_tzs)}
                        </div>
                      </div>
                      <StatusBadge value={m.status} />
                    </div>
                  ))
                )}
              </div>
            )}

            {detailTab === 'incidents' && (
              <div className="space-y-2 text-xs">
                {detailData.timeline.incidents.length === 0 ? (
                  <p className="text-slate-400 py-6 text-center">No incidents reported.</p>
                ) : (
                  detailData.timeline.incidents.map((i) => (
                    <div key={i.incident_id} className="p-3 rounded-xl border border-slate-200 flex justify-between">
                      <div>
                        <div className="font-semibold text-slate-800">{i.incident_type}: {i.description}</div>
                        <div className="text-slate-500">{formatDate(i.incident_date)}</div>
                      </div>
                      <StatusBadge value={i.status} />
                    </div>
                  ))
                )}
              </div>
            )}

            {detailTab === 'audit' && (
              <div className="space-y-2 text-xs">
                {detailData.timeline.auditLogs.length === 0 ? (
                  <p className="text-slate-400 py-6 text-center">No audit changes recorded yet.</p>
                ) : (
                  detailData.timeline.auditLogs.map((a) => (
                    <div key={a.audit_id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="font-semibold text-slate-800">{a.changed_field}</span>:{' '}
                      <span className="text-slate-400">{a.old_value ?? '—'}</span> →{' '}
                      <span className="font-semibold text-indigo-700">{a.new_value ?? '—'}</span>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {a.actor_name ?? 'System'} • {new Date(a.changed_at).toLocaleString()}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Add / Edit Equipment Drawer */}
      <EquipmentFormDrawer
        open={formOpen}
        equipment={editingEquipment}
        refs={refs}
        onClose={() => setFormOpen(false)}
        onSuccess={() => {
          setFormOpen(false);
          refreshAll();
        }}
      />
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="p-2.5 rounded-xl bg-slate-50/80 border border-slate-100">
      <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">{label}</div>
      <div className="text-slate-800 font-medium mt-0.5">{value}</div>
    </div>
  );
}

function QuickEquipmentActionForm({
  action,
  equipment,
  refs,
  onClose,
  onSuccess,
}: {
  action: 'checkout' | 'assign' | 'maintenance' | 'incident' | 'retire';
  equipment: EquipmentRow;
  refs: ReturnType<typeof useReferenceData>['data'];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { notify } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const [movementType, setMovementType] = useState<'EXTERNAL_CHECKOUT' | 'INTERNAL_TRANSFER' | 'BORROW_REQUEST'>('EXTERNAL_CHECKOUT');
  const [toLocationId, setToLocationId] = useState('');
  const [destinationName, setDestinationName] = useState('');
  const [movedByPersonId, setMovedByPersonId] = useState(refs?.people[0]?.person_id ?? '');
  const [expectedReturnDate, setExpectedReturnDate] = useState('');
  const [purpose, setPurpose] = useState('');

  const [deptId, setDeptId] = useState(equipment.department_id ?? refs?.departments[0]?.department_id ?? '');
  const [custodianId, setCustodianId] = useState(equipment.custodian_person_id ?? '');

  const [problem, setProblem] = useState('');
  const [maintCost, setMaintCost] = useState('0');
  const [incType, setIncType] = useState('DAMAGE');
  const [incDesc, setIncDesc] = useState('');
  const [retireStatus, setRetireStatus] = useState<'RETIRED' | 'DISPOSED'>('RETIRED');
  const [retireReason, setRetireReason] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (action === 'checkout') {
        await apiFetch('/api/movements', {
          method: 'POST',
          body: JSON.stringify({
            equipmentId: equipment.equipment_id,
            movementType,
            toLocationId: toLocationId || null,
            destinationName: destinationName || null,
            movedByPersonId,
            expectedReturnDate: expectedReturnDate || null,
            purpose: purpose || null,
          }),
        });
        notify('Movement logged successfully');
      } else if (action === 'assign') {
        await apiFetch('/api/assignments', {
          method: 'POST',
          body: JSON.stringify({
            equipmentId: equipment.equipment_id,
            departmentId: deptId,
            custodianPersonId: custodianId || null,
          }),
        });
        notify('Custody assignment updated');
      } else if (action === 'maintenance') {
        await apiFetch('/api/maintenance', {
          method: 'POST',
          body: JSON.stringify({
            equipmentId: equipment.equipment_id,
            maintenanceType: 'CORRECTIVE',
            status: 'IN_PROGRESS',
            problemDescription: problem,
            costTzs: Number(maintCost) || 0,
          }),
        });
        notify('Maintenance ticket created');
      } else if (action === 'incident') {
        await apiFetch('/api/incidents', {
          method: 'POST',
          body: JSON.stringify({
            equipmentId: equipment.equipment_id,
            incidentType: incType,
            description: incDesc,
          }),
        });
        notify('Incident reported');
      } else if (action === 'retire') {
        await apiFetch(`/api/equipment/${equipment.equipment_id}/retire`, {
          method: 'POST',
          body: JSON.stringify({ targetStatus: retireStatus, reason: retireReason }),
        });
        notify(`Equipment marked as ${retireStatus}`);
      }
      onSuccess();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Action failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-4 rounded-xl bg-slate-50 border border-indigo-200 space-y-3 text-xs">
      <div className="font-semibold text-slate-900 capitalize">{action} — {equipment.asset_number}</div>

      {action === 'checkout' && (
        <div className="grid grid-cols-2 gap-2.5">
          <select
            value={movementType}
            onChange={(e) => setMovementType(e.target.value as typeof movementType)}
            className="rounded-lg border border-slate-200 px-2.5 py-2 bg-white"
          >
            <option value="EXTERNAL_CHECKOUT">External Checkout</option>
            <option value="INTERNAL_TRANSFER">Internal Room Transfer</option>
            <option value="BORROW_REQUEST">Borrow Request</option>
          </select>
          <select
            required
            value={movedByPersonId}
            onChange={(e) => setMovedByPersonId(e.target.value)}
            className="rounded-lg border border-slate-200 px-2.5 py-2 bg-white"
          >
            <option value="">Person taking item...</option>
            {refs?.people.map((p) => (
              <option key={p.person_id} value={p.person_id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            value={toLocationId}
            onChange={(e) => setToLocationId(e.target.value)}
            className="rounded-lg border border-slate-200 px-2.5 py-2 bg-white"
          >
            <option value="">Target Church Location (optional)</option>
            {refs?.locations.map((l) => (
              <option key={l.location_id} value={l.location_id}>
                {l.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={destinationName}
            onChange={(e) => setDestinationName(e.target.value)}
            placeholder="Or External Venue (e.g. Dodoma Crusade)"
            className="rounded-lg border border-slate-200 px-2.5 py-2 bg-white"
          />
          <input
            type="date"
            value={expectedReturnDate}
            onChange={(e) => setExpectedReturnDate(e.target.value)}
            className="rounded-lg border border-slate-200 px-2.5 py-2 bg-white"
          />
          <input
            type="text"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder="Purpose of movement"
            className="rounded-lg border border-slate-200 px-2.5 py-2 bg-white"
          />
        </div>
      )}

      {action === 'assign' && (
        <div className="grid grid-cols-2 gap-2.5">
          <select
            required
            value={deptId}
            onChange={(e) => setDeptId(e.target.value)}
            className="rounded-lg border border-slate-200 px-2.5 py-2 bg-white"
          >
            {refs?.departments.map((d) => (
              <option key={d.department_id} value={d.department_id}>
                {d.name}
              </option>
            ))}
          </select>
          <select
            value={custodianId}
            onChange={(e) => setCustodianId(e.target.value)}
            className="rounded-lg border border-slate-200 px-2.5 py-2 bg-white"
          >
            <option value="">Department custody only (no individual)</option>
            {refs?.people.map((p) => (
              <option key={p.person_id} value={p.person_id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {action === 'maintenance' && (
        <div className="space-y-2">
          <textarea
            required
            value={problem}
            onChange={(e) => setProblem(e.target.value)}
            placeholder="Describe problem / repair needed..."
            className="w-full rounded-lg border border-slate-200 px-2.5 py-2 bg-white"
          />
          <input
            type="number"
            min="0"
            value={maintCost}
            onChange={(e) => setMaintCost(e.target.value)}
            placeholder="Estimated cost (TZS)"
            className="rounded-lg border border-slate-200 px-2.5 py-2 bg-white"
          />
        </div>
      )}

      {action === 'incident' && (
        <div className="space-y-2">
          <select
            value={incType}
            onChange={(e) => setIncType(e.target.value)}
            className="rounded-lg border border-slate-200 px-2.5 py-2 bg-white"
          >
            <option value="DAMAGE">DAMAGE</option>
            <option value="MALFUNCTION">MALFUNCTION</option>
            <option value="LOSS">LOSS</option>
            <option value="THEFT">THEFT</option>
          </select>
          <textarea
            required
            value={incDesc}
            onChange={(e) => setIncDesc(e.target.value)}
            placeholder="Describe what happened..."
            className="w-full rounded-lg border border-slate-200 px-2.5 py-2 bg-white"
          />
        </div>
      )}

      {action === 'retire' && (
        <div className="space-y-2">
          <select
            value={retireStatus}
            onChange={(e) => setRetireStatus(e.target.value as 'RETIRED' | 'DISPOSED')}
            className="rounded-lg border border-slate-200 px-2.5 py-2 bg-white"
          >
            <option value="RETIRED">RETIRED (kept for records)</option>
            <option value="DISPOSED">DISPOSED (permanently written off)</option>
          </select>
          <input
            required
            value={retireReason}
            onChange={(e) => setRetireReason(e.target.value)}
            placeholder="Reason for retirement or disposal..."
            className="w-full rounded-lg border border-slate-200 px-2.5 py-2 bg-white"
          />
        </div>
      )}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={submitting}
          className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold"
        >
          {submitting ? 'Saving...' : 'Confirm'}
        </button>
        <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white">
          Cancel
        </button>
      </div>
    </form>
  );
}

function EquipmentFormDrawer({
  open,
  equipment,
  refs,
  onClose,
  onSuccess,
}: {
  open: boolean;
  equipment: EquipmentRow | null;
  refs: ReturnType<typeof useReferenceData>['data'];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { notify } = useToast();
  const [saving, setSaving] = useState(false);

  const [assetNumber, setAssetNumber] = useState('');
  const [assetTag, setAssetTag] = useState('');
  const [equipmentName, setEquipmentName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [trackingMethod, setTrackingMethod] = useState<'INDIVIDUAL' | 'QUANTITY'>('INDIVIDUAL');
  const [quantity, setQuantity] = useState('1');
  const [condition, setCondition] = useState<'GOOD' | 'NEEDS_REPAIR' | 'BROKEN' | 'UNKNOWN'>('GOOD');
  const [status, setStatus] = useState('IN_USE');
  const [ownership, setOwnership] = useState<'CHURCH' | 'PERSONAL' | 'BORROWED'>('CHURCH');
  const [departmentId, setDepartmentId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [custodianId, setCustodianId] = useState('');
  const [acquisitionSource, setAcquisitionSource] = useState('PURCHASE');
  const [supplierOrDonor, setSupplierOrDonor] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [warrantyDate, setWarrantyDate] = useState('');
  const [specifications, setSpecifications] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    if (equipment) {
      setAssetNumber(equipment.asset_number);
      setAssetTag(equipment.asset_tag ?? '');
      setEquipmentName(equipment.equipment_name);
      setCategoryId(equipment.category_id);
      setBrand(equipment.brand ?? '');
      setModel(equipment.model ?? '');
      setSerialNumber(equipment.serial_number ?? '');
      setTrackingMethod(equipment.tracking_method);
      setQuantity(String(equipment.quantity));
      setCondition(equipment.condition);
      setStatus(equipment.status ?? 'IN_USE');
      setOwnership(equipment.ownership);
      setDepartmentId(equipment.department_id ?? '');
      setLocationId(equipment.location_id ?? '');
      setCustodianId(equipment.custodian_person_id ?? '');
      setAcquisitionSource(equipment.acquisition_source);
      setSupplierOrDonor(equipment.supplier_or_donor ?? '');
      setPurchasePrice(equipment.purchase_price_tzs ? String(equipment.purchase_price_tzs) : '');
      setPurchaseDate(equipment.purchase_date ? equipment.purchase_date.slice(0, 10) : '');
      setWarrantyDate(equipment.warranty_expiry_date ? equipment.warranty_expiry_date.slice(0, 10) : '');
      setSpecifications(equipment.specifications ?? '');
      setNotes(equipment.notes ?? '');
    } else {
      setAssetTag('');
      setEquipmentName('');
      setCategoryId(refs?.categories[0]?.category_id ?? '');
      setBrand('');
      setModel('');
      setSerialNumber('');
      setTrackingMethod('INDIVIDUAL');
      setQuantity('1');
      setCondition('GOOD');
      setStatus('IN_USE');
      setOwnership('CHURCH');
      setDepartmentId(refs?.departments[0]?.department_id ?? '');
      setLocationId(refs?.locations[0]?.location_id ?? '');
      setCustodianId('');
      setAcquisitionSource('PURCHASE');
      setSupplierOrDonor('');
      setPurchasePrice('');
      setPurchaseDate(new Date().toISOString().slice(0, 10));
      setWarrantyDate('');
      setSpecifications('');
      setNotes('');
      apiFetch<{ assetNumber: string }>('/api/equipment/next-asset-number')
        .then((r) => setAssetNumber(r.assetNumber))
        .catch(() => setAssetNumber(''));
    }
  }, [open, equipment, refs]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...(equipment ? {} : { assetNumber: assetNumber || undefined }),
        assetTag: assetTag.trim() || null,
        equipmentName: equipmentName.trim(),
        categoryId,
        brand: brand.trim() || null,
        model: model.trim() || null,
        serialNumber: serialNumber.trim() || null,
        trackingMethod,
        quantity: trackingMethod === 'INDIVIDUAL' ? 1 : Number(quantity) || 1,
        condition,
        status: status || null,
        ownership,
        departmentId: departmentId || null,
        locationId: locationId || null,
        custodianPersonId: custodianId || null,
        acquisitionSource,
        supplierOrDonor: supplierOrDonor.trim() || null,
        purchasePriceTzs: purchasePrice ? Number(purchasePrice) : null,
        purchaseDate: purchaseDate || null,
        warrantyExpiryDate: warrantyDate || null,
        specifications: specifications.trim() || null,
        notes: notes.trim() || null,
      };

      if (equipment) {
        await apiFetch(`/api/equipment/${equipment.equipment_id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        notify('Equipment record updated');
      } else {
        await apiFetch('/api/equipment', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify('New equipment added to register');
      }
      onSuccess();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Failed to save equipment', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={equipment ? `Edit ${equipment.asset_number}` : 'Register New Equipment'}
      subtitle="Smart defaults pre-populated; all fields validated against PostgreSQL invariants."
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Asset Number</label>
            <input
              value={assetNumber}
              onChange={(e) => setAssetNumber(e.target.value)}
              disabled={Boolean(equipment)}
              required
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono bg-slate-50"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Physical Tag / QR ID</label>
            <input
              value={assetTag}
              onChange={(e) => setAssetTag(e.target.value)}
              placeholder="Optional physical sticker ID"
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            />
          </div>
          <div className="col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">Equipment Name *</label>
            <input
              required
              value={equipmentName}
              onChange={(e) => setEquipmentName(e.target.value)}
              placeholder="e.g. Blackmagic Design ATEM Mini Pro"
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Category *</label>
            <select
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
            >
              {refs?.categories.map((c) => (
                <option key={c.category_id} value={c.category_id}>
                  {c.parent_category_name ? `${c.parent_category_name} › ${c.name}` : c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Tracking Method</label>
            <select
              value={trackingMethod}
              onChange={(e) => setTrackingMethod(e.target.value as 'INDIVIDUAL' | 'QUANTITY')}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
            >
              <option value="INDIVIDUAL">INDIVIDUAL (Qty = 1)</option>
              <option value="QUANTITY">QUANTITY (Bulk Count)</option>
            </select>
          </div>
          {trackingMethod === 'QUANTITY' && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Quantity *</label>
              <input
                type="number"
                min="1"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
          )}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Brand</label>
            <input value={brand} onChange={(e) => setBrand(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Model</label>
            <input value={model} onChange={(e) => setModel(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Serial Number</label>
            <input value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Condition</label>
            <select value={condition} onChange={(e) => setCondition(e.target.value as typeof condition)} className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white">
              <option value="GOOD">GOOD</option>
              <option value="NEEDS_REPAIR">NEEDS REPAIR</option>
              <option value="BROKEN">BROKEN</option>
              <option value="UNKNOWN">UNKNOWN</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white">
              <option value="IN_USE">IN USE</option>
              <option value="IN_STORAGE">IN STORAGE</option>
              <option value="UNDER_MAINTENANCE">UNDER MAINTENANCE</option>
              <option value="CHECKED_OUT">CHECKED OUT</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Department</label>
            <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white">
              <option value="">Unassigned</option>
              {refs?.departments.map((d) => (
                <option key={d.department_id} value={d.department_id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Location</label>
            <select value={locationId} onChange={(e) => setLocationId(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white">
              <option value="">No Location</option>
              {refs?.locations.map((l) => (
                <option key={l.location_id} value={l.location_id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Custodian</label>
            <select value={custodianId} onChange={(e) => setCustodianId(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white">
              <option value="">None</option>
              {refs?.people.map((p) => (
                <option key={p.person_id} value={p.person_id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Ownership</label>
            <select value={ownership} onChange={(e) => setOwnership(e.target.value as typeof ownership)} className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white">
              <option value="CHURCH">CHURCH</option>
              <option value="PERSONAL">PERSONAL</option>
              <option value="BORROWED">BORROWED</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Acquisition Source</label>
            <select value={acquisitionSource} onChange={(e) => setAcquisitionSource(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white">
              <option value="PURCHASE">PURCHASE</option>
              <option value="DONATION">DONATION</option>
              <option value="GRANT">GRANT</option>
              <option value="MINISTRY_PROJECT">MINISTRY PROJECT</option>
              <option value="OTHER">OTHER</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Supplier / Donor</label>
            <input value={supplierOrDonor} onChange={(e) => setSupplierOrDonor(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Purchase Price (TZS)</label>
            <input type="number" min="0" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Purchase Date</label>
            <input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Warranty Expiry</label>
            <input type="date" value={warrantyDate} onChange={(e) => setWarrantyDate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
          </div>
          <div className="col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">Specifications</label>
            <textarea rows={2} value={specifications} onChange={(e) => setSpecifications(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
          </div>
          <div className="col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">Operational Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
          </div>
        </div>

        <div className="pt-2 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 font-semibold">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
          >
            {saving ? 'Saving...' : equipment ? 'Save Changes' : 'Create Equipment'}
          </button>
        </div>
      </form>
    </Drawer>
  );
}

