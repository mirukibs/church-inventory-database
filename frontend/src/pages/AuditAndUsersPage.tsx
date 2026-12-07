import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert, UserPlus } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { useReferenceData } from '../lib/useReferenceData';
import { useToast } from '../components/ToastProvider';

interface AuditRow {
  audit_id: string;
  asset_number: string;
  equipment_name: string;
  changed_field: string;
  old_value: string | null;
  new_value: string | null;
  actor_name: string | null;
  actor_email: string | null;
  ip_address: string | null;
  changed_at: string;
}

interface UserItem {
  user_id: string;
  email: string;
  full_name: string;
  role: string;
  department_name: string | null;
  is_active: boolean;
}

export function AuditAndUsersPage() {
  const { isAdmin, user } = useAuth();
  const { notify } = useToast();
  const qc = useQueryClient();
  const { data: refs } = useReferenceData();
  const [tab, setTab] = useState<'audit' | 'users'>('audit');

  const [userForm, setUserForm] = useState({
    email: '',
    password: '',
    fullName: '',
    role: 'STOREKEEPER',
    departmentId: '',
  });

  const { data: auditData } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => apiFetch<{ items: AuditRow[] }>('/api/audit-logs?limit=150'),
  });

  const canViewUsers = isAdmin || user?.role === 'AUDITOR';
  const { data: usersData } = useQuery({
    queryKey: ['users'],
    queryFn: () => apiFetch<{ items: UserItem[] }>('/api/users'),
    enabled: canViewUsers && tab === 'users',
  });

  const createUser = useMutation({
    mutationFn: () =>
      apiFetch('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          email: userForm.email,
          password: userForm.password,
          fullName: userForm.fullName,
          role: userForm.role,
          departmentId: userForm.departmentId || null,
        }),
      }),
    onSuccess: () => {
      notify('User account created');
      setUserForm({ email: '', password: '', fullName: '', role: 'STOREKEEPER', departmentId: '' });
      qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (e) => notify(e instanceof ApiError ? e.message : 'Failed to create user', 'error'),
  });

  const toggleActive = async (u: UserItem) => {
    try {
      await apiFetch(`/api/users/${u.user_id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !u.is_active }),
      });
      notify(`Account ${!u.is_active ? 'activated' : 'deactivated'}`);
      qc.invalidateQueries({ queryKey: ['users'] });
    } catch (e) {
      notify(e instanceof ApiError ? e.message : 'Update failed', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Audit Trail & Access Control</h1>
        <p className="text-sm text-slate-500">
          Immutable database-trigger audit records and Role-Based Access Control (RBAC) accounts.
        </p>
      </div>

      <div className="flex gap-2 border-b border-slate-200 text-xs font-semibold">
        <button
          onClick={() => setTab('audit')}
          className={`px-4 py-2.5 border-b-2 ${tab === 'audit' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'}`}
        >
          Equipment Audit Log
        </button>
        {canViewUsers && (
          <button
            onClick={() => setTab('users')}
            className={`px-4 py-2.5 border-b-2 ${tab === 'users' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500'}`}
          >
            System Users & Roles
          </button>
        )}
      </div>

      {tab === 'audit' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="p-3">Timestamp</th>
                <th className="p-3">Asset</th>
                <th className="p-3">Field</th>
                <th className="p-3">Old Value</th>
                <th className="p-3">New Value</th>
                <th className="p-3">Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(auditData?.items ?? []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-slate-500">
                    <ShieldAlert className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                    No audit changes logged yet.
                  </td>
                </tr>
              ) : (
                auditData?.items.map((a) => (
                  <tr key={a.audit_id} className="hover:bg-slate-50/70">
                    <td className="p-3 text-slate-500 whitespace-nowrap">
                      {new Date(a.changed_at).toLocaleString()}
                    </td>
                    <td className="p-3">
                      <span className="font-mono font-semibold text-indigo-600 mr-1.5">{a.asset_number}</span>
                      <span className="font-medium text-slate-800">{a.equipment_name}</span>
                    </td>
                    <td className="p-3 font-semibold text-slate-700">{a.changed_field}</td>
                    <td className="p-3 text-slate-400 font-mono">{a.old_value ?? '—'}</td>
                    <td className="p-3 text-indigo-700 font-semibold font-mono">{a.new_value ?? '—'}</td>
                    <td className="p-3 text-slate-600">{a.actor_name ?? 'System'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'users' && canViewUsers && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-soft divide-y divide-slate-100 text-xs">
            {usersData?.items.map((u) => (
              <div key={u.user_id} className="p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-900">
                    {u.full_name}{' '}
                    <span className="ml-1.5 px-2 py-0.5 rounded-full text-[10px] bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {u.role}
                    </span>
                  </div>
                  <div className="text-slate-500">
                    {u.email} {u.department_name ? `• ${u.department_name}` : ''}
                  </div>
                </div>
                {isAdmin && (
                  <button
                    onClick={() => toggleActive(u)}
                    className={`px-2.5 py-1 rounded-lg border font-semibold ${
                      u.is_active
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
                    }`}
                  >
                    {u.is_active ? 'Active' : 'Inactive'}
                  </button>
                )}
              </div>
            ))}
          </div>

          {isAdmin && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createUser.mutate();
              }}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft space-y-3 text-xs h-fit"
            >
              <h3 className="font-semibold text-slate-900 flex items-center gap-1.5">
                <UserPlus className="h-4 w-4 text-indigo-600" /> Create RBAC Account
              </h3>
              <input required placeholder="Full Name" value={userForm.fullName} onChange={(e) => setUserForm((f) => ({ ...f, fullName: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <input required type="email" placeholder="Email" value={userForm.email} onChange={(e) => setUserForm((f) => ({ ...f, email: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <input required type="password" minLength={8} placeholder="Password (min 8 chars)" value={userForm.password} onChange={(e) => setUserForm((f) => ({ ...f, password: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              <select value={userForm.role} onChange={(e) => setUserForm((f) => ({ ...f, role: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white">
                <option value="ADMIN">ADMIN</option>
                <option value="INVENTORY_MANAGER">INVENTORY_MANAGER</option>
                <option value="DEPARTMENT_LEAD">DEPARTMENT_LEAD</option>
                <option value="STOREKEEPER">STOREKEEPER</option>
                <option value="AUDITOR">AUDITOR</option>
                <option value="VIEWER">VIEWER</option>
              </select>
              <select value={userForm.departmentId} onChange={(e) => setUserForm((f) => ({ ...f, departmentId: e.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white">
                <option value="">All Departments</option>
                {refs?.departments.map((d) => <option key={d.department_id} value={d.department_id}>{d.name}</option>)}
              </select>
              <button type="submit" className="w-full py-2 rounded-xl bg-indigo-600 text-white font-semibold">
                Create Account
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

