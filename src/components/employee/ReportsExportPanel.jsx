import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  Filter,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import apLogo from '../../assets/images/aplogo.png';
import { DEPARTMENT_OPTIONS } from '../../config/rolesConfig';
import {
  getDistricts,
  getMandalsByDistrict,
  getPanchayatsByMandal,
} from '../../services/locationService';
import {
  fetchAnalyticsOverview,
  fetchScopedReport,
} from '../../services/portalApiService';
import { Button } from '../common/Button';
import { Loading } from '../common/Loading';
import {
  DonutStatusChart,
  HorizontalBarChart,
  MonthlyTrendChart,
} from './AnalyticsCharts';

const REPORT_TYPES = [
  { key: 'panchayat', label: 'Panchayat / Village Report', scopes: ['state', 'district', 'mandal', 'village'] },
  { key: 'district', label: 'District Report', scopes: ['state', 'district'] },
  { key: 'mandal', label: 'Mandal Report', scopes: ['state', 'district', 'mandal'] },
  { key: 'department', label: 'Department Analytics', scopes: ['state', 'district', 'mandal', 'village'] },
  { key: 'verification', label: 'Verification Analytics', scopes: ['state', 'district', 'mandal', 'village'] },
  { key: 'employee_activity', label: 'Employee Activity', requiresManageEmployees: true },
  { key: 'employees', label: 'Employee Roster', requiresManageEmployees: true },
  { key: 'published_content', label: 'Published Content', scopes: ['state', 'district', 'mandal', 'village'] },
];

const RECORD_CATEGORY_FILTERS = [
  { value: 'All', label: 'All Record Modules' },
  { value: 'citizen_services', label: 'Public Services' },
  { value: 'government_schemes', label: 'Government Schemes' },
  { value: 'infrastructure', label: 'Infrastructure & Dev' },
  { value: 'education', label: 'Education' },
  { value: 'health', label: 'Health' },
  { value: 'agriculture', label: 'Agriculture' },
  { value: 'animal_husbandry', label: 'Animal Husbandry' },
  { value: 'welfare', label: 'Welfare' },
  { value: 'announcements', label: 'Announcements' },
  { value: 'news', label: 'News' },
  { value: 'events', label: 'Events' },
  { value: 'drive_files', label: 'Google Drive Files' },
];

function escapeCsvCell(val) {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function ReportsExportPanel({ employee, initialReportType = null }) {
  const roleDef = employee?.roleDef;
  const scopeLevel = roleDef?.scopeLevel || 'village';

  const allowedReports = useMemo(() => {
    return REPORT_TYPES.filter((opt) => {
      if (opt.requiresManageEmployees && !roleDef?.canManageEmployees) return false;
      if (opt.scopes && !opt.scopes.includes(scopeLevel)) return false;
      return true;
    });
  }, [roleDef, scopeLevel]);

  const allowedDepartments = useMemo(() => {
    const allowed = roleDef?.allowedDepartments;
    if (!Array.isArray(allowed) || allowed.length === 0) {
      return ['All', ...DEPARTMENT_OPTIONS, 'Public Services'];
    }
    return ['All', ...allowed];
  }, [roleDef]);

  const lockDistrict = Boolean(roleDef && scopeLevel !== 'state' && employee?.districtId);
  const lockMandal = Boolean(roleDef && ['mandal', 'village'].includes(scopeLevel) && employee?.mandalId);
  const lockVillage = Boolean(
    roleDef && scopeLevel === 'village' && (employee?.villageId || employee?.panchayatId)
  );

  const [filters, setFilters] = useState({
    districtId: employee?.districtId || 'All',
    mandalId: employee?.mandalId || 'All',
    villageId: employee?.villageId || employee?.panchayatId || 'All',
    department: 'All',
    employeeUid: 'All',
    category: 'All',
    verificationStatus: 'All',
    publicationStatus: 'All',
    dateFrom: '',
    dateTo: '',
    search: '',
  });

  const [reportType, setReportType] = useState(
    () =>
      (initialReportType && allowedReports.some((r) => r.key === initialReportType)
        ? initialReportType
        : allowedReports[0]?.key) || 'panchayat'
  );
  const [analytics, setAnalytics] = useState(null);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [districts, setDistricts] = useState([]);
  const [mandals, setMandals] = useState([]);
  const [villages, setVillages] = useState([]);

  useEffect(() => {
    if (allowedReports.length > 0 && !allowedReports.some((r) => r.key === reportType)) {
      setReportType(allowedReports[0].key);
    }
  }, [allowedReports, reportType]);

  useEffect(() => {
    getDistricts()
      .then((res) => setDistricts(res.items || []))
      .catch(() => setDistricts([]));
  }, []);

  useEffect(() => {
    if (!filters.districtId || filters.districtId === 'All') {
      setMandals([]);
      return;
    }
    getMandalsByDistrict(filters.districtId)
      .then((res) => setMandals(res.items || []))
      .catch(() => setMandals([]));
  }, [filters.districtId]);

  useEffect(() => {
    if (!filters.districtId || filters.districtId === 'All' || !filters.mandalId || filters.mandalId === 'All') {
      setVillages([]);
      return;
    }
    getPanchayatsByMandal(filters.districtId, filters.mandalId)
      .then((res) => setVillages(res.items || []))
      .catch(() => setVillages([]));
  }, [filters.districtId, filters.mandalId]);

  const loadAnalyticsAndReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [overviewData, reportData] = await Promise.all([
        fetchAnalyticsOverview(filters),
        fetchScopedReport(reportType, filters),
      ]);
      setAnalytics(overviewData);
      setReport(reportData);
    } catch (err) {
      setError(err.message || 'Unable to compute Firebase analytics & reports.');
    } finally {
      setLoading(false);
    }
  }, [filters, reportType]);

  useEffect(() => {
    loadAnalyticsAndReport();
  }, [loadAnalyticsAndReport]);

  const resetFilters = () => {
    setFilters({
      districtId: lockDistrict ? employee.districtId : 'All',
      mandalId: lockMandal ? employee.mandalId : 'All',
      villageId: lockVillage ? employee.villageId || employee.panchayatId : 'All',
      department: 'All',
      employeeUid: 'All',
      category: 'All',
      verificationStatus: 'All',
      publicationStatus: 'All',
      dateFrom: '',
      dateTo: '',
      search: '',
    });
  };

  const handleDownloadCsv = () => {
    if (!report) return;
    const sum = analytics?.summary || {};
    const metaRows = [
      ['VMS-AP / Mana Ooru – Citizen Connect', report.title],
      ['Generated Date', new Date(report.generatedAt || Date.now()).toLocaleString('en-IN')],
      ['Selected Location', report.selectedLocation],
      ['Selected Department', report.selectedDepartment],
      ['Summary Statistics', `Records: ${sum.totalRecords || 0} | Published: ${sum.publishedRecords || 0} | Pending: ${sum.pendingVerification || 0} | Employees: ${sum.totalEmployees || 0}`],
      [],
      report.columns,
      ...(report.rows || []),
    ];
    const csv = `\uFEFF${metaRows.map((row) => row.map(escapeCsvCell).join(',')).join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vms-ap-${reportType}-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadExcel = () => {
    if (!report) return;
    const sum = analytics?.summary || {};
    const htmlTable = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
      <head><meta charset="UTF-8" /></head>
      <body>
        <table>
          <tr><th colspan="${report.columns.length}" style="font-size:16px;text-align:left;background:#166534;color:#ffffff;">VMS-AP / Mana Ooru — ${escapeHtml(report.title)}</th></tr>
          <tr><td><b>Generated Date</b></td><td colspan="${Math.max(1, report.columns.length - 1)}">${escapeHtml(new Date(report.generatedAt || Date.now()).toLocaleString('en-IN'))}</td></tr>
          <tr><td><b>Location</b></td><td colspan="${Math.max(1, report.columns.length - 1)}">${escapeHtml(report.selectedLocation)}</td></tr>
          <tr><td><b>Department</b></td><td colspan="${Math.max(1, report.columns.length - 1)}">${escapeHtml(report.selectedDepartment)}</td></tr>
          <tr><td><b>Summary</b></td><td colspan="${Math.max(1, report.columns.length - 1)}">Records: ${sum.totalRecords || 0} | Published: ${sum.publishedRecords || 0} | Pending: ${sum.pendingVerification || 0} | Approved: ${sum.approvedRecords || 0}</td></tr>
          <tr></tr>
          <tr>${report.columns.map((c) => `<th style="background:#F8FAFC;border:1px solid #CBD5E1;">${escapeHtml(c)}</th>`).join('')}</tr>
          ${(report.rows || [])
            .map(
              (r) =>
                `<tr>${r
                  .map((cell) => `<td style="border:1px solid #E2E8F0;">${escapeHtml(cell)}</td>`)
                  .join('')}</tr>`
            )
            .join('')}
        </table>
      </body>
      </html>
    `;
    const blob = new Blob([htmlTable], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vms-ap-${reportType}-report-${new Date().toISOString().slice(0, 10)}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sum = analytics?.summary || {};
  const charts = analytics?.charts || {};

  const kpiCards = [
    { label: 'Districts', value: sum.totalDistricts ?? 0 },
    { label: 'Mandals', value: sum.totalMandals ?? 0 },
    { label: 'Villages / Panchayats', value: sum.totalVillages ?? 0 },
    {
      label: `Employees (${sum.activeEmployees ?? 0} Active / ${sum.inactiveEmployees ?? 0} Inactive)`,
      value: sum.totalEmployees ?? 0,
    },
    { label: 'Public Services', value: sum.totalPublicServices ?? 0 },
    { label: 'Government Schemes', value: sum.totalGovernmentSchemes ?? 0 },
    { label: 'Infrastructure', value: sum.totalInfrastructure ?? 0 },
    { label: 'Education', value: sum.totalEducation ?? 0 },
    { label: 'Health', value: sum.totalHealth ?? 0 },
    { label: 'Agriculture', value: sum.totalAgriculture ?? 0 },
    { label: 'Announcements', value: sum.totalAnnouncements ?? 0 },
    { label: 'News & Events', value: sum.totalNewsEvents ?? 0 },
    { label: 'Pending Verification', value: sum.pendingVerification ?? 0 },
    { label: 'Approved', value: sum.approvedRecords ?? 0 },
    { label: 'Published Live', value: sum.publishedRecords ?? 0 },
  ];

  return (
    <section className="space-y-6">
      {/* Official Print Letterhead (Visible cleanly in Print/PDF exports) */}
      <div className="hidden print:flex items-center justify-between border-b-2 border-[#166534] pb-4 mb-4">
        <div className="flex items-center gap-3">
          <img src={apLogo} alt="Andhra Pradesh Emblem" className="h-14 w-14 object-contain" />
          <div>
            <p className="text-lg font-extrabold text-[#166534]">
              VMS-AP &bull; Mana Ooru – Government of Andhra Pradesh
            </p>
            <p className="text-sm font-bold text-[#1E293B]">{report?.title || 'Analytics Report'}</p>
            <p className="text-xs text-[#475569]">
              Location: {report?.selectedLocation} &bull; Dept: {report?.selectedDepartment}
            </p>
          </div>
        </div>
        <div className="text-right text-xs text-[#475569]">
          <p>Generated: {new Date(report?.generatedAt || Date.now()).toLocaleString('en-IN')}</p>
          <p>
            Officer: {employee?.displayName} (ID: {employee?.employeeId || '—'})
          </p>
        </div>
      </div>

      {/* Header & Export Toolbar */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-4 print:hidden">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={apLogo}
              alt="AP Logo"
              className="h-11 w-11 shrink-0 rounded-xl border border-[#E2E8F0] object-contain p-1 bg-[#F8FAFC]"
            />
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#166534]" />
                <h2 className="text-lg font-bold text-[#1E293B]">
                  Reports, Analytics &amp; Administrative Monitoring
                </h2>
              </div>
              <p className="text-xs text-[#64748B]">
                Live statistics computed from Firebase RTDB &amp; Google Drive metadata strictly
                within your authorized role, location, and department scope.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={RefreshCw}
              onClick={loadAnalyticsAndReport}
              disabled={loading}
            >
              Refresh Data
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={Printer}
              onClick={() => window.print()}
              disabled={!report}
            >
              PDF / Print
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={FileSpreadsheet}
              onClick={handleDownloadExcel}
              disabled={!report?.rows?.length}
            >
              Excel (.xls)
            </Button>
            <Button
              size="sm"
              leftIcon={Download}
              onClick={handleDownloadCsv}
              disabled={!report?.rows?.length}
            >
              CSV
            </Button>
          </div>
        </div>

        {/* 9-Dimension Dynamic Filters */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#166534]">
              <Filter className="h-3.5 w-3.5" />
              <span>Dynamic Monitoring Filters</span>
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#475569] hover:text-[#166534] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" /> Reset Filters
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {scopeLevel !== 'village' && (
              <>
                <select
                  value={filters.districtId}
                  disabled={lockDistrict}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      districtId: e.target.value,
                      mandalId: 'All',
                      villageId: 'All',
                    }))
                  }
                  className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs disabled:bg-slate-100"
                  aria-label="Filter by District"
                >
                  <option value="All">All Districts</option>
                  {districts.map((d) => (
                    <option key={d.districtId} value={d.districtId}>
                      {d.districtName}
                    </option>
                  ))}
                </select>

                <select
                  value={filters.mandalId}
                  disabled={lockMandal || filters.districtId === 'All'}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, mandalId: e.target.value, villageId: 'All' }))
                  }
                  className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs disabled:bg-slate-100"
                  aria-label="Filter by Mandal"
                >
                  <option value="All">All Mandals</option>
                  {mandals.map((m) => (
                    <option key={m.mandalId} value={m.mandalId}>
                      {m.mandalName}
                    </option>
                  ))}
                </select>

                <select
                  value={filters.villageId}
                  disabled={lockVillage || filters.mandalId === 'All'}
                  onChange={(e) => setFilters((prev) => ({ ...prev, villageId: e.target.value }))}
                  className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs disabled:bg-slate-100"
                  aria-label="Filter by Village"
                >
                  <option value="All">All Villages / Panchayats</option>
                  {villages.map((v) => (
                    <option key={v.panchayatId} value={v.panchayatId}>
                      {v.panchayatName}
                    </option>
                  ))}
                </select>
              </>
            )}

            <select
              value={filters.department}
              onChange={(e) => setFilters((prev) => ({ ...prev, department: e.target.value }))}
              className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs"
              aria-label="Filter by Department"
            >
              {allowedDepartments.map((d) => (
                <option key={d} value={d}>
                  {d === 'All' ? 'All Departments' : d}
                </option>
              ))}
            </select>

            <select
              value={filters.category}
              onChange={(e) => setFilters((prev) => ({ ...prev, category: e.target.value }))}
              className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs"
              aria-label="Filter by Category"
            >
              {RECORD_CATEGORY_FILTERS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              value={filters.verificationStatus}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, verificationStatus: e.target.value }))
              }
              className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs"
              aria-label="Filter by Verification Status"
            >
              <option value="All">All Verification Status</option>
              <option value="pending">Pending Verification</option>
              <option value="submitted">Submitted</option>
              <option value="verified">Verified</option>
              <option value="approved">Approved</option>
              <option value="returned">Returned for Correction</option>
              <option value="rejected">Rejected</option>
            </select>

            <select
              value={filters.publicationStatus}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, publicationStatus: e.target.value }))
              }
              className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs"
              aria-label="Filter by Publication Status"
            >
              <option value="All">All Publication Status</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>

            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) => setFilters((prev) => ({ ...prev, dateFrom: e.target.value }))}
              className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs"
              aria-label="From Date"
              title="From Date"
            />

            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) => setFilters((prev) => ({ ...prev, dateTo: e.target.value }))}
              className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs"
              aria-label="To Date"
              title="To Date"
            />

            {analytics?.canViewEmployeeDetails ? (
              <select
                value={filters.employeeUid}
                onChange={(e) => setFilters((prev) => ({ ...prev, employeeUid: e.target.value }))}
                className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs"
                aria-label="Filter by Employee"
              >
                <option value="All">All Authorized Staff</option>
                {(analytics.employeeOptions || []).map((emp) => (
                  <option key={emp.uid} value={emp.uid}>
                    {emp.displayName} ({emp.employeeId || emp.roleLabel})
                  </option>
                ))}
              </select>
            ) : (
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                  placeholder="Keyword search..."
                  className="w-full rounded-xl border border-[#E2E8F0] bg-white py-2 pl-8 pr-2.5 text-xs"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Centralized Live KPI Cards Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {kpiCards.map((c) => (
          <div
            key={c.label}
            className="rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-2xs"
          >
            <p className="text-xl font-extrabold text-[#1E293B]">{loading ? '—' : c.value}</p>
            <p className="mt-0.5 text-[11px] font-semibold text-[#64748B]">{c.label}</p>
          </div>
        ))}
      </div>

      {/* Live Firebase Visualizations & Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {['state', 'district'].includes(scopeLevel) && (
          <HorizontalBarChart
            title="District-Wise Statistics"
            subtitle="Total vs published records across accessible districts"
            items={charts.districtStats || []}
            valueKey="total"
            secondaryKey="published"
            labelKey="label"
            emptyText="No district-level records match these filters yet."
          />
        )}

        {['state', 'district', 'mandal'].includes(scopeLevel) && (
          <HorizontalBarChart
            title="Mandal-Wise Statistics"
            subtitle="Records distribution across accessible mandals"
            items={charts.mandalStats || []}
            valueKey="total"
            secondaryKey="published"
            labelKey="label"
            emptyText="No mandal-level records match these filters yet."
          />
        )}

        <HorizontalBarChart
          title="Department-Wise Analytics"
          subtitle="Records & published status across your authorized departments"
          items={charts.departmentStats || []}
          valueKey="total"
          secondaryKey="published"
          labelKey="department"
          emptyText="No department records found."
        />

        <DonutStatusChart
          title="Verification & Approval Distribution"
          subtitle="Live workflow split across submitted, verified, approved, rejected & published"
          segments={charts.verificationDistribution || []}
          emptyText="No workflow records available for this selection."
        />

        <MonthlyTrendChart
          title="Monthly Record Creation & Publication Trends"
          subtitle="Chronological activity grouped by month from Firebase timestamps"
          points={charts.monthlyTrends || []}
        />

        <HorizontalBarChart
          title="Infrastructure & Sector Facilities Breakdown"
          subtitle="Services, schemes, infrastructure, education, health, agriculture & notices"
          items={charts.infrastructureBreakdown || []}
          valueKey="count"
          labelKey="label"
          color="#0284C7"
          emptyText="No facility or sector records found."
        />

        <DonutStatusChart
          title="Employee Status Distribution"
          subtitle="Active, inactive, and relieved staff in your authorized scope"
          segments={charts.employeeStats || []}
          emptyText="No employee records available in this scope."
        />
      </div>

      {/* Scoped Tabular Reports Switcher & Detailed Output Table */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4 print:hidden">
          <div className="flex flex-wrap gap-2">
            {allowedReports.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setReportType(opt.key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  reportType === opt.key
                    ? 'bg-[#166534] text-white'
                    : 'border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#166534]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
          <h3 className="text-sm font-bold text-[#1E293B]">
            {report?.title || 'Detailed Report'} ({report?.rows?.length || 0} rows)
          </h3>
          <span>
            Scope: <strong>{report?.selectedLocation}</strong> &bull; Dept:{' '}
            <strong>{report?.selectedDepartment}</strong>
          </span>
        </div>

        {loading ? (
          <Loading label="Loading analytics & reports..." />
        ) : !report?.rows?.length ? (
          <p className="py-8 text-center text-xs text-[#64748B]">
            No Firebase records matched the selected report type and filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                  {report.columns.map((col) => (
                    <th key={col} className="px-3 py-2.5">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {report.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-3 py-2 text-[#1E293B]">
                        {String(cell ?? '—')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
