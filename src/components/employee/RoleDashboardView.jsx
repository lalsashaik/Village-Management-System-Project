import { useCallback, useEffect, useState } from 'react';
import {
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
import { Loading } from '../common/Loading';
import { formatShortEmployeeName } from './EmployeeHeader';

export function RoleDashboardView({ employee }) {
  const roleKey = employee?.role || 'secretary';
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
    kpiCards.push({ label: 'Districts', value: geo.districts, icon: Landmark });
    kpiCards.push({ label: 'Mandals', value: geo.mandals, icon: Building2 });
    kpiCards.push({ label: 'Villages / Panchayats', value: geo.villages, icon: MapPin });
    kpiCards.push({
      label: `Employees (${emp.active} Active / ${emp.inactive} Inactive)`,
      value: emp.total,
      icon: Users,
    });
  } else if (roleKey === 'district_manager') {
    kpiCards.push({ label: 'District Mandals', value: geo.mandals, icon: Building2 });
    kpiCards.push({ label: 'District Villages', value: geo.villages, icon: MapPin });
    kpiCards.push({ label: 'District Employees', value: emp.total, icon: Users });
  } else if (roleKey === 'mandal_manager') {
    kpiCards.push({ label: 'Mandal Villages', value: geo.villages, icon: MapPin });
    kpiCards.push({ label: 'Mandal Staff', value: emp.total, icon: Users });
  } else {
    kpiCards.push({
      label: 'Authorized Village / Dept',
      value: employee?.villageId || employee?.department || 'AP',
      icon: MapPin,
    });
    kpiCards.push({ label: 'Managed Records', value: wf.total, icon: FileText });
  }

  kpiCards.push({
    label: 'Pending Verification / Submitted',
    value: wf.draft + wf.submitted + wf.returned,
    icon: Clock,
  });
  kpiCards.push({
    label: 'Pending Approvals (Verified)',
    value: wf.verified + wf.approved,
    icon: ShieldCheck,
  });
  kpiCards.push({
    label: 'Published to Public Portal',
    value: wf.published,
    icon: CheckCircle2,
  });

  const pendingTasks = summary?.pendingTasks || [];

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

      {/* KPI Metrics Grid — Always fits cleanly in a single row on desktop */}
      <div
        className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${
          kpiCards.length >= 7
            ? 'xl:grid-cols-7 lg:grid-cols-4'
            : kpiCards.length === 6
              ? 'xl:grid-cols-6 lg:grid-cols-3'
              : kpiCards.length === 5
                ? 'lg:grid-cols-5'
                : 'lg:grid-cols-4'
        }`}
      >
        {kpiCards.map((card) => {
          const IconComp = card.icon;
          return (
            <div
              key={card.label}
              className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 text-left shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#166534]">
                  <IconComp className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-4">
                {loading ? (
                  <div className="flex h-8 items-center">
                    <span
                      className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-emerald-200 border-t-[#166534] border-r-[#F59E0B]"
                      aria-label="Loading metric"
                    />
                  </div>
                ) : (
                  <p className="truncate text-2xl font-extrabold text-[#1E293B]" title={String(card.value)}>
                    {card.value}
                  </p>
                )}
                <p className="mt-0.5 text-xs font-semibold text-[#64748B]">{card.label}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pending Tasks Overview */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#1E293B]">
            <ClipboardList className="h-4 w-4 text-[#166534]" />
            <span>Pending Tasks ({pendingTasks.length})</span>
          </h2>
        </div>

        {loading ? (
          <Loading label="Loading pending tasks..." />
        ) : pendingTasks.length === 0 ? (
          <p className="mt-8 text-center text-xs text-[#64748B]">
            No pending drafts, submissions, or corrections in your scope.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-[#E2E8F0]">
            {pendingTasks.slice(0, 8).map((task) => (
              <li key={task.id} className="py-2.5">
                <div className="flex w-full items-start justify-between gap-2 text-left">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#1E293B]">{task.title}</p>
                    <p className="mt-0.5 truncate text-[11px] text-[#64748B]">
                      {task.kind} &bull; {task.description}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                    {task.status}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
