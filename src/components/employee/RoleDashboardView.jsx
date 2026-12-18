import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Landmark,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { ROLE_DASHBOARD_META } from '../../config/rolesConfig';
import { fetchRoleDashboardSummary } from '../../services/portalApiService';
import { Button } from '../common/Button';
import { formatShortEmployeeName } from './EmployeeHeader';

export function RoleDashboardView({ employee, onNavigateTab }) {
  const roleKey = employee?.role || 'secretary';
  const roleDef = employee?.roleDef;
  const meta = ROLE_DASHBOARD_META[roleKey] || ROLE_DASHBOARD_META.secretary;

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchRoleDashboardSummary();
      setSummary(data);
    } catch (err) {
      setError(err.message || 'Unable to load dashboard statistics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const welcomeName = formatShortEmployeeName(employee?.displayName, employee?.email);
  const geo = summary?.geography || { districts: 0, mandals: 0, villages: 0 };
  const emp = summary?.employees || { total: 0, active: 0, inactive: 0, relieved: 0 };
  const wf = summary?.workflow || {
    total: 0,
    draft: 0,
    submitted: 0,
    verified: 0,
    approved: 0,
    returned: 0,
    rejected: 0,
    published: 0,
  };

  const kpiCards = [];
  if (roleKey === 'super_admin') {
    kpiCards.push({ label: 'Districts', value: geo.districts, icon: Landmark, tab: 'admin' });
    kpiCards.push({ label: 'Mandals', value: geo.mandals, icon: Building2, tab: 'reports' });
    kpiCards.push({ label: 'Villages / Panchayats', value: geo.villages, icon: MapPin, tab: 'modules' });
    kpiCards.push({
      label: `Employees (${emp.active} Active / ${emp.inactive} Inactive)`,
      value: emp.total,
      icon: Users,
      tab: 'employees',
    });
  } else if (roleKey === 'district_manager') {
    kpiCards.push({ label: 'District Mandals', value: geo.mandals, icon: Building2, tab: 'reports' });
    kpiCards.push({ label: 'District Villages', value: geo.villages, icon: MapPin, tab: 'modules' });
    kpiCards.push({ label: 'District Employees', value: emp.total, icon: Users, tab: 'employees' });
  } else if (roleKey === 'mandal_manager') {
    kpiCards.push({ label: 'Mandal Villages', value: geo.villages, icon: MapPin, tab: 'modules' });
    kpiCards.push({ label: 'Mandal Staff', value: emp.total, icon: Users, tab: 'employees' });
  } else {
    kpiCards.push({
      label: 'Authorized Village / Dept',
      value: employee?.villageId || employee?.department || 'AP',
      icon: MapPin,
      tab: 'modules',
    });
    kpiCards.push({ label: 'Managed Records', value: wf.total, icon: FileText, tab: 'modules' });
  }

  kpiCards.push({
    label: 'Pending Verification / Submitted',
    value: wf.draft + wf.submitted + wf.returned,
    icon: Clock,
    tab: roleDef?.allowedModules?.includes('verification') ? 'verification' : 'announcements',
  });
  kpiCards.push({
    label: 'Pending Approvals (Verified)',
    value: wf.verified + wf.approved,
    icon: ShieldCheck,
    tab: roleDef?.allowedModules?.includes('verification') ? 'verification' : 'announcements',
  });
  kpiCards.push({
    label: 'Published to Public Portal',
    value: wf.published,
    icon: CheckCircle2,
    tab: 'announcements',
  });

  const pendingTasks = summary?.pendingTasks || [];
  const notifications = summary?.notifications || [];

  return (
    <div className="space-y-6">
      {/* Personalized Welcome Banner */}
      <section className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-extrabold text-[#1E293B] sm:text-2xl">
              Welcome, {welcomeName}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase text-[#166534] border border-emerald-200">
                {employee?.roleLabel}
              </span>
              {employee?.employeeId && (
                <span className="rounded-full bg-[#F8FAFC] px-3 py-1 font-mono text-[11px] font-bold text-[#1E293B] border border-[#E2E8F0]">
                  Employee ID: {employee.employeeId}
                </span>
              )}
              <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-900 border border-amber-200">
                {meta.title}
              </span>
            </div>
            <p className="mt-2 text-xs text-[#64748B] sm:text-sm">{meta.subtitle}</p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={RefreshCw}
            onClick={loadSummary}
            disabled={loading}
          >
            Refresh Overview
          </Button>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const IconComp = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigateTab(card.tab)}
              className="group flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 text-left shadow-2xs transition-all hover:-translate-y-0.5 hover:border-[#166534]/40 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#166534] group-hover:bg-[#166534] group-hover:text-white transition-colors">
                  <IconComp className="h-5 w-5" />
                </div>
                <ArrowRight className="h-4 w-4 text-[#94A3B8] group-hover:text-[#166534]" />
              </div>
              <div className="mt-4">
                <p className="text-2xl font-extrabold text-[#1E293B]">
                  {loading ? '—' : card.value}
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[#64748B]">{card.label}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Left: Pending Tasks | Right: Region-Scoped Notifications */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Pending Tasks (Left) */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#1E293B]">
              <ClipboardList className="h-4 w-4 text-[#166534]" />
              <span>Pending Tasks ({pendingTasks.length})</span>
            </h2>
            {roleDef?.allowedModules?.includes('verification') && (
              <button
                type="button"
                onClick={() => onNavigateTab('verification')}
                className="text-xs font-semibold text-[#166534] hover:underline cursor-pointer"
              >
                Open Queue
              </button>
            )}
          </div>

          {loading ? (
            <div className="mt-4 h-36 animate-pulse rounded-xl bg-slate-100" />
          ) : pendingTasks.length === 0 ? (
            <p className="mt-8 text-center text-xs text-[#64748B]">
              No pending drafts, submissions, or corrections in your scope.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#E2E8F0]">
              {pendingTasks.slice(0, 6).map((task) => (
                <li key={task.id} className="py-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigateTab(task.targetTab || 'verification')}
                    className="flex w-full items-start justify-between gap-2 text-left hover:text-[#166534] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#1E293B]">{task.title}</p>
                      <p className="mt-0.5 truncate text-[11px] text-[#64748B]">
                        {task.kind} &bull; {task.description}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                      {task.status}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Regional Notifications (Right) */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#1E293B]">
              <Bell className="h-4 w-4 text-[#F59E0B]" />
              <span>Notifications (Your Region Hierarchy)</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('notifications')}
              className="text-xs font-semibold text-[#166534] hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>

          {loading ? (
            <div className="mt-4 h-36 animate-pulse rounded-xl bg-slate-100" />
          ) : notifications.length === 0 ? (
            <p className="mt-8 text-center text-xs text-[#64748B]">
              No state, district, mandal, or village notifications right now.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#E2E8F0]">
              {notifications.slice(0, 6).map((n) => (
                <li key={n.id} className="py-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigateTab(n.targetTab || 'notifications')}
                    className="flex w-full items-start justify-between gap-2 text-left hover:text-[#166534] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#1E293B]">{n.title}</p>
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-[#64748B]">
                        {n.description}
                      </p>
                    </div>
                    {n.scopeTag && (
                      <span className="shrink-0 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-[#166534]">
                        {n.scopeTag}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
