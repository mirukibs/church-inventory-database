import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plus } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { useReferenceData } from '../lib/useReferenceData';
import { formatDate, formatTzs, type EquipmentRow } from '../lib/types';
import { StatusBadge } from '../components/Badges';
import { Drawer } from '../components/Drawer';
import { useToast } from '../components/ToastProvider';

interface IncidentRow {
  incident_id: string;
  asset_number: string;
  equipment_name: string;
  incident_type: string;
  status: string;
  incident_date: string;
  location_name: string | null;
  reported_by_name: string | null;
  responsible_person_name: string | null;
  description: string;
  estimated_loss_tzs: string | null;
  resolution_notes: string | null;
}

export function IncidentsPage() {
  const { canWrite } = useAuth();
  const { notify } = useToast();
  const qc = useQueryClient();
  const { data: refs } = useReferenceData();
  const [createOpen, setCreateOpen] = useState(false);
  const [resolveTarget, setResolveTarget] = useState<IncidentRow | null>(null);

  const [form, setForm] = useState({
    equipmentId: '',
    incidentType: 'DAMAGE',
    locationId: '',
    reportedByPersonId: '',
    responsiblePersonId: '',
    description: '',
    estimatedLossTzs: '',
  });
  const [resolveForm, setResolveForm] = useState({ status: 'RESOLVED', resolutionNotes: '' });

  const { data, isLoading } = useQuery({
    queryKey: ['incidents'],
    queryFn: () => apiFetch<{ items: IncidentRow[] }>('/api/incidents'),
  });

  const { data: eqList } = useQuery({
    queryKey: ['equipment-select'],
    queryFn: () => apiFetch<{ items: EquipmentRow[] }>('/api/equipment?limit=200'),
    enabled: createOpen,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['incidents'] });
    qc.invalidateQueries({ queryKey: ['equipment'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/incidents', {
        method: 'POST',
        body: JSON.stringify({
          equipmentId: form.equipmentId,
          incidentType: form.incidentType,
          locationId: form.locationId || null,
          reportedByPersonId: form.reportedByPersonId || null,
          responsiblePersonId: form.responsiblePersonId || null,
          description: form.description,
          estimatedLossTzs: form.estimatedLossTzs ? Number(form.estimatedLossTzs) : null,
        }),
      }),
    onSuccess: () => {
      notify('Incident report logged');
      setCreateOpen(false);
      refresh();
    },
    onError: (e) => notify(e instanceof ApiError ? e.message : 'Failed to log incident', 'error'),
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/incidents/${resolveTarget!.incident_id}`, {
        method: 'PATCH',
        body: JSON.stringify(resolveForm),
      }),
    onSuccess: () => {
      notify('Incident updated');
      setResolveTarget(null);
      refresh();
    },
    onError: (e) => notify(e instanceof ApiError ? e.message : 'Update failed', 'error'),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Damage, Loss & Incident Reports</h1>
          <p className="text-sm text-slate-500">
            Accountability records for equipment damage, theft, misplacement, or malfunction.
          </p>
        </div>
        {canWrite && (
          <button
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-sm"
          >
            <Plus className="h-4 w-4" /> Report Incident
          </button>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <th className="p-3">Equipment</th>
              <th className="p-3">Type</th>
              <th className="p-3">Description & Location</th>
              <th className="p-3">Date</th>
              <th className="p-3">Est. Loss</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr><td colSpan={7} className="p-8 text-center text-slate-400">Loading incidents...</td></tr>
            ) : (data?.items.length ?? 0) === 0 ? (
              <tr>
                <td colSpan={7} className="p-10 text-center text-slate-500">
                  <AlertTriangle className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                  No incidents reported.
                </td>
              </tr>
            ) : (
              data?.items.map((i) => (
                <tr key={i.incident_id} className="hover:bg-slate-50/70">
                  <td className="p-3">
                    <div className="font-mono font-semibold text-indigo-600">{i.asset_number}</div>
                    <div className="font-semibold text-slate-900">{i.equipment_name}</div>
                  </td>
                  <td className="p-3 font-semibold text-slate-700">{i.incident_type}</td>
                  <td className="p-3">
                    <div className="text-slate-800">{i.description}</div>
                    {i.location_name && <div className="text-[11px] text-slate-400">At: {i.location_name}</div>}
                    {i.resolution_notes && (
                      <div className="text-[11px] text-emerald-700 mt-0.5">Resolution: {i.resolution_notes}</div>
                    )}
                  </td>
                  <td className="p-3 text-slate-600">{formatDate(i.incident_date)}</td>
                  <td className="p-3 font-semibold text-slate-800">{formatTzs(i.estimated_loss_tzs)}</td>
                  <td className="p-3">
                    <StatusBadge value={i.status} />
                  </td>
                  <td className="p-3 text-right">
                    {canWrite && i.status !== 'CLOSED' && (
                      <button
                        onClick={() => {
                          setResolveTarget(i);
                          setResolveForm({ status: 'RESOLVED', resolutionNotes: i.resolution_notes ?? '' });
                        }}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 font-semibold"
                      >
                        Update
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Drawer open={createOpen} onClose={() => setCreateOpen(false)} title="Report Equipment Incident">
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
              <label className="block font-semibold text-slate-700 mb-1">Incident Type *</label>
              <select
                value={form.incidentType}
                onChange={(e) => setForm((f) => ({ ...f, incidentType: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                <option value="DAMAGE">DAMAGE</option>
                <option value="MALFUNCTION">MALFUNCTION</option>
                <option value="LOSS">LOSS</option>
                <option value="THEFT">THEFT</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Location</label>
              <select
                value={form.locationId}
                onChange={(e) => setForm((f) => ({ ...f, locationId: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                <option value="">Unknown / Offsite</option>
                {refs?.locations.map((l) => (
                  <option key={l.location_id} value={l.location_id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reported By</label>
              <select
                value={form.reportedByPersonId}
                onChange={(e) => setForm((f) => ({ ...f, reportedByPersonId: e.target.value }))}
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
              <label className="block font-semibold text-slate-700 mb-1">Est. Financial Loss (TZS)</label>
              <input
                type="number"
                min="0"
                value={form.estimatedLossTzs}
                onChange={(e) => setForm((f) => ({ ...f, estimatedLossTzs: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description *</label>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="w-full py-2.5 rounded-xl bg-amber-600 text-white font-semibold"
          >
            Submit Incident Report
          </button>
        </form>
      </Drawer>

      <Drawer
        open={Boolean(resolveTarget)}
        onClose={() => setResolveTarget(null)}
        title={`Update Incident — ${resolveTarget?.asset_number ?? ''}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateMutation.mutate();
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Status</label>
            <select
              value={resolveForm.status}
              onChange={(e) => setResolveForm((f) => ({ ...f, status: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
            >
              <option value="REPORTED">REPORTED</option>
              <option value="INVESTIGATING">INVESTIGATING</option>
              <option value="RESOLVED">RESOLVED</option>
              <option value="CLOSED">CLOSED</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Investigation / Resolution Notes</label>
            <textarea
              rows={3}
              value={resolveForm.resolutionNotes}
              onChange={(e) => setResolveForm((f) => ({ ...f, resolutionNotes: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="w-full py-2.5 rounded-xl bg-indigo-600 text-white font-semibold"
          >
            Save Incident Update
          </button>
        </form>
      </Drawer>
    </div>
  );
}

