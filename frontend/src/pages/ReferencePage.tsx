import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MapPin, Building2, Tag, Users } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { useReferenceData } from '../lib/useReferenceData';
import { useToast } from '../components/ToastProvider';

export function ReferencePage() {
  const { canWrite, canManage } = useAuth();
  const { notify } = useToast();
  const qc = useQueryClient();
  const { data: refs } = useReferenceData();
  const [tab, setTab] = useState<'locations' | 'departments' | 'categories' | 'people'>('locations');

  const [locForm, setLocForm] = useState({ name: '', locationType: 'ROOM', parentLocationId: '', description: '' });
  const [deptForm, setDeptForm] = useState({ code: '', name: '', description: '' });
  const [catForm, setCatForm] = useState({ name: '', parentCategoryId: '' });
  const [personForm, setPersonForm] = useState({ name: '', phoneNumber: '', email: '' });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['reference-data'] });

  const createLoc = useMutation({
    mutationFn: () =>
      apiFetch('/api/locations', {
        method: 'POST',
        body: JSON.stringify({
          name: locForm.name,
          locationType: locForm.locationType,
          parentLocationId: locForm.parentLocationId || null,
          description: locForm.description || null,
        }),
      }),
    onSuccess: () => {
      notify('Location added');
      setLocForm({ name: '', locationType: 'ROOM', parentLocationId: '', description: '' });
      invalidate();
    },
    onError: (e) => notify(e instanceof ApiError ? e.message : 'Failed to create location', 'error'),
  });

  const createDept = useMutation({
    mutationFn: () =>
      apiFetch('/api/departments', {
        method: 'POST',
        body: JSON.stringify({
          code: deptForm.code || null,
          name: deptForm.name,
          description: deptForm.description || null,
        }),
      }),
    onSuccess: () => {
      notify('Department added');
      setDeptForm({ code: '', name: '', description: '' });
      invalidate();
    },
    onError: (e) => notify(e instanceof ApiError ? e.message : 'Failed to create department', 'error'),
  });

  const createCat = useMutation({
    mutationFn: () =>
      apiFetch('/api/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: catForm.name,
          parentCategoryId: catForm.parentCategoryId || null,
        }),
      }),
    onSuccess: () => {
      notify('Category added');
      setCatForm({ name: '', parentCategoryId: '' });
      invalidate();
    },
    onError: (e) => notify(e instanceof ApiError ? e.message : 'Failed to create category', 'error'),
  });

  const createPerson = useMutation({
    mutationFn: () =>
      apiFetch('/api/people', {
        method: 'POST',
        body: JSON.stringify({
          name: personForm.name,
          phoneNumber: personForm.phoneNumber || null,
          email: personForm.email || null,
        }),
      }),
    onSuccess: () => {
      notify('Person added to directory');
      setPersonForm({ name: '', phoneNumber: '', email: '' });
      invalidate();
    },
    onError: (e) => notify(e instanceof ApiError ? e.message : 'Failed to add person', 'error'),
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Directory & Reference Data</h1>
        <p className="text-sm text-slate-500">
          Manage church rooms & storage locations, departments, taxonomy categories, and custodians.
        </p>
      </div>

      <div className="flex gap-2 border-b border-slate-200 text-xs font-semibold">
        {[
          { key: 'locations', label: 'Locations', icon: MapPin },
          { key: 'departments', label: 'Departments', icon: Building2 },
          { key: 'categories', label: 'Categories', icon: Tag },
          { key: 'people', label: 'People Directory', icon: Users },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key as typeof tab)}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 border-b-2 ${
                tab === t.key ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'locations' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-soft divide-y divide-slate-100 text-xs">
            {refs?.locations.map((l) => (
              <div key={l.location_id} className="p-3.5 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900">{l.name}</div>
                  <div className="text-slate-500">
                    {l.parent_location_name ? `Inside ${l.parent_location_name}` : 'Top-level venue'}
                    {l.description ? ` • ${l.description}` : ''}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold text-[11px]">
                  {l.location_type}
                </span>
              </div>
            ))}
          </div>
          {canManage && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createLoc.mutate();
              }}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft space-y-3 text-xs h-fit"
            >
              <h3 className="font-semibold text-slate-900">Add Location</h3>
              <input required placeholder="Location name" value={locForm.name} onChange={(e) => setLocForm((f) => ({ ...f, name: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <select value={locForm.locationType} onChange={(e) => setLocForm((f) => ({ ...f, locationType: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white">
                <option value="ROOM">ROOM</option>
                <option value="STORAGE">STORAGE</option>
                <option value="BUILDING">BUILDING</option>
                <option value="CAMPUS">CAMPUS</option>
                <option value="EXTERNAL">EXTERNAL</option>
              </select>
              <select value={locForm.parentLocationId} onChange={(e) => setLocForm((f) => ({ ...f, parentLocationId: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white">
                <option value="">No parent location</option>
                {refs?.locations.map((l) => <option key={l.location_id} value={l.location_id}>{l.name}</option>)}
              </select>
              <input placeholder="Description" value={locForm.description} onChange={(e) => setLocForm((f) => ({ ...f, description: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <button type="submit" className="w-full py-2 rounded-xl bg-indigo-600 text-white font-semibold">Add Location</button>
            </form>
          )}
        </div>
      )}

      {tab === 'departments' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-soft divide-y divide-slate-100 text-xs">
            {refs?.departments.map((d) => (
              <div key={d.department_id} className="p-3.5">
                <div className="font-semibold text-slate-900">
                  {d.code && <span className="font-mono text-indigo-600 mr-2">{d.code}</span>}
                  {d.name}
                </div>
                {d.description && <div className="text-slate-500 mt-0.5">{d.description}</div>}
              </div>
            ))}
          </div>
          {canManage && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createDept.mutate();
              }}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft space-y-3 text-xs h-fit"
            >
              <h3 className="font-semibold text-slate-900">Add Department</h3>
              <input placeholder="Code (e.g. DEP-006)" value={deptForm.code} onChange={(e) => setDeptForm((f) => ({ ...f, code: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <input required placeholder="Department name" value={deptForm.name} onChange={(e) => setDeptForm((f) => ({ ...f, name: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <input placeholder="Description" value={deptForm.description} onChange={(e) => setDeptForm((f) => ({ ...f, description: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <button type="submit" className="w-full py-2 rounded-xl bg-indigo-600 text-white font-semibold">Add Department</button>
            </form>
          )}
        </div>
      )}

      {tab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-soft divide-y divide-slate-100 text-xs">
            {refs?.categories.map((c) => (
              <div key={c.category_id} className="p-3 flex items-center justify-between">
                <span className="font-semibold text-slate-800">
                  {c.parent_category_name ? `${c.parent_category_name} › ` : ''}
                  {c.name}
                </span>
                <span className="text-[11px] text-slate-400">
                  {c.parent_category_id ? 'Subcategory' : 'Root Category'}
                </span>
              </div>
            ))}
          </div>
          {canWrite && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createCat.mutate();
              }}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft space-y-3 text-xs h-fit"
            >
              <h3 className="font-semibold text-slate-900">Add Category</h3>
              <input required placeholder="Category name" value={catForm.name} onChange={(e) => setCatForm((f) => ({ ...f, name: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <select value={catForm.parentCategoryId} onChange={(e) => setCatForm((f) => ({ ...f, parentCategoryId: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white">
                <option value="">Top-level category</option>
                {refs?.categories.filter((c) => !c.parent_category_id).map((c) => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
              </select>
              <button type="submit" className="w-full py-2 rounded-xl bg-indigo-600 text-white font-semibold">Add Category</button>
            </form>
          )}
        </div>
      )}

      {tab === 'people' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-soft divide-y divide-slate-100 text-xs">
            {refs?.people.map((p) => (
              <div key={p.person_id} className="p-3.5 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900">{p.name}</div>
                  <div className="text-slate-500">{[p.phone_number, p.email].filter(Boolean).join(' • ') || 'No contact info'}</div>
                </div>
              </div>
            ))}
          </div>
          {canWrite && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createPerson.mutate();
              }}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft space-y-3 text-xs h-fit"
            >
              <h3 className="font-semibold text-slate-900">Add Person</h3>
              <input required placeholder="Full name" value={personForm.name} onChange={(e) => setPersonForm((f) => ({ ...f, name: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <input placeholder="Phone number" value={personForm.phoneNumber} onChange={(e) => setPersonForm((f) => ({ ...f, phoneNumber: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <input type="email" placeholder="Email" value={personForm.email} onChange={(e) => setPersonForm((f) => ({ ...f, email: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <button type="submit" className="w-full py-2 rounded-xl bg-indigo-600 text-white font-semibold">Add Person</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

