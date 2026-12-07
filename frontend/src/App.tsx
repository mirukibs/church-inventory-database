import React, { useState } from 'react';
import {
  LayoutDashboard,
  Package,
  ArrowLeftRight,
  UserCheck,
  Wrench,
  AlertTriangle,
  Boxes,
  FolderTree,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  PackageCheck,
} from 'lucide-react';
import { useAuth } from './lib/auth-context';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { EquipmentPage } from './pages/EquipmentPage';
import { MovementsPage } from './pages/MovementsPage';
import { AssignmentsPage } from './pages/AssignmentsPage';
import { MaintenancePage } from './pages/MaintenancePage';
import { IncidentsPage } from './pages/IncidentsPage';
import { ConsumablesPage } from './pages/ConsumablesPage';
import { ReferencePage } from './pages/ReferencePage';
import { AuditAndUsersPage } from './pages/AuditAndUsersPage';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'equipment', label: 'Equipment Register', icon: Package },
  { id: 'movements', label: 'Movements & Checkouts', icon: ArrowLeftRight },
  { id: 'assignments', label: 'Custody Assignments', icon: UserCheck },
  { id: 'maintenance', label: 'Maintenance & Repairs', icon: Wrench },
  { id: 'incidents', label: 'Incidents & Loss', icon: AlertTriangle },
  { id: 'consumables', label: 'Consumables & Stock', icon: Boxes },
  { id: 'reference', label: 'Locations & Directory', icon: FolderTree },
  { id: 'audit', label: 'Audit & Users', icon: ShieldCheck },
] as const;

export function App() {
  const { user, isLoading, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white text-sm">
        Loading Church Asset Tracker...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const renderPage = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardPage onNavigate={setActiveTab} />;
      case 'equipment':
        return <EquipmentPage />;
      case 'movements':
        return <MovementsPage />;
      case 'assignments':
        return <AssignmentsPage />;
      case 'maintenance':
        return <MaintenancePage />;
      case 'incidents':
        return <IncidentsPage />;
      case 'consumables':
        return <ConsumablesPage />;
      case 'reference':
        return <ReferencePage />;
      case 'audit':
        return <AuditAndUsersPage />;
      default:
        return <DashboardPage onNavigate={setActiveTab} />;
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-30 w-64 bg-slate-900 text-slate-200 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <PackageCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-white leading-tight">Church Assets</div>
              <div className="text-[11px] text-slate-400">Management System</div>
            </div>
          </div>
          <button onClick={() => setMobileNavOpen(false)} className="lg:hidden text-slate-400">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 bg-slate-950/40">
          <div className="text-xs font-semibold text-white truncate">{user.fullName}</div>
          <div className="text-[11px] text-indigo-300 font-medium">{user.role}</div>
          <button
            onClick={logout}
            className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-20 backdrop-blur-md bg-white/80 border-b border-slate-200/70 px-4 lg:px-8 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 text-slate-700"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-xs font-medium text-slate-500">
              {NAV_ITEMS.find((i) => i.id === activeTab)?.label}
            </div>
          </div>
          <div className="text-xs text-slate-500">
            Signed in as <span className="font-semibold text-slate-800">{user.email}</span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">{renderPage()}</main>
      </div>
    </div>
  );
}

export default App;

