import {
  BarChart3,
  Bell,
  BellRing,
  CalendarDays,
  CheckSquare,
  Database,
  FileBadge2,
  Globe,
  HardDrive,
  Landmark,
  LayoutDashboard,
  Map as MapIcon,
  PanelLeftClose,
  PanelLeftOpen,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import userPlaceholder from '../../assets/images/user-placeholder.png';
import { formatShortEmployeeName } from './EmployeeHeader';

export const EMPLOYEE_NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'web_management', label: 'Web Management', icon: Globe },
  { id: 'certificates', label: 'Certificates', icon: FileBadge2 },
  { id: 'verification', label: 'Verifications & Approvals Queue', icon: CheckSquare },
  { id: 'mapping', label: 'Location and Mapping', icon: MapIcon },
  { id: 'announcements_news', label: 'Announcements and News', icon: BellRing },
  { id: 'events', label: 'Events', icon: CalendarDays },
  { id: 'admin', label: 'Administration Management', icon: Landmark },
  { id: 'modules', label: 'Citizen and Village Data', icon: Database },
  { id: 'employees', label: 'Employees and Transfers', icon: Users },
  { id: 'reports', label: 'Reports and Export', icon: BarChart3 },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'files', label: 'Data Storage & Files', icon: HardDrive },
  { id: 'profile', label: 'Profile Settings', icon: UserCog },
];

export function EmployeeSidebar({
  employee,
  activeTab,
  onSelectTab,
  notificationCount = 0,
  collapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
}) {
  const allowedSet = new Set(
    Array.isArray(employee?.roleDef?.allowedModules) && employee.roleDef.allowedModules.length > 0
      ? employee.roleDef.allowedModules
      : EMPLOYEE_NAV_ITEMS.map((i) => i.id)
  );

  // Backwards compatibility mapping if old `transfers` key is used
  const normalizedActive = activeTab === 'transfers' ? 'employees' : activeTab;

  const visibleItems = EMPLOYEE_NAV_ITEMS.filter((item) => allowedSet.has(item.id));
  const fullName = String(employee?.displayName || '').trim() || formatShortEmployeeName(employee?.displayName, employee?.email);

  const renderProfileCard = (isMini) => {
    if (!employee) return null;
    if (isMini) {
      return (
        <div className="flex shrink-0 justify-center border-b border-[#E2E8F0] py-2.5">
          <button
            type="button"
            onClick={() => {
              onSelectTab('profile');
              onCloseMobile?.();
            }}
            title={`${fullName} • ${employee.roleLabel} • ID: ${employee.employeeId || '—'}`}
            aria-label={`Profile: ${fullName}`}
            className="cursor-pointer rounded-full ring-2 ring-emerald-200 transition-transform hover:scale-105"
          >
            <img
              src={employee.photoUrl || userPlaceholder}
              alt={fullName}
              className="h-9 w-9 rounded-full object-cover bg-white"
            />
          </button>
        </div>
      );
    }

    return (
      <div className="shrink-0 border-b border-[#E2E8F0] bg-[#F8FAFC]/80 p-3">
        <button
          type="button"
          onClick={() => {
            onSelectTab('profile');
            onCloseMobile?.();
          }}
          className="flex w-full items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-white p-2.5 text-left transition-colors hover:border-[#166534]/40 cursor-pointer"
        >
          <img
            src={employee.photoUrl || userPlaceholder}
            alt={fullName}
            className="h-10 w-10 shrink-0 rounded-full border border-emerald-200 object-cover bg-white"
          />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-xs font-extrabold text-[#1E293B]">{fullName}</p>
            <p className="mt-0.5 truncate text-[10px] font-bold uppercase tracking-wide text-[#166534]">
              {employee.roleLabel}
            </p>
            <p className="mt-0.5 font-mono text-[10px] font-bold text-[#64748B]">
              ID: {employee.employeeId || '—'}
            </p>
          </div>
        </button>
      </div>
    );
  };

  const renderNavItems = (isMini) => (
    <div className="space-y-1">
      {visibleItems.map((item) => {
        const IconComp = item.icon;
        const isActive = normalizedActive === item.id;
        return (
          <button
            key={item.id}
            type="button"
            title={isMini ? item.label : undefined}
            aria-label={item.label}
            onClick={() => {
              onSelectTab(item.id);
              onCloseMobile?.();
            }}
            className={`relative flex w-full items-center rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              isMini ? 'justify-center p-2.5' : 'justify-between gap-2.5 px-3 py-2.5 text-left'
            } ${
              isActive
                ? 'bg-[#166534] text-white shadow-2xs'
                : 'text-[#334155] hover:bg-emerald-50/70 hover:text-[#166534]'
            }`}
          >
            <span className={`flex items-center ${isMini ? 'justify-center' : 'gap-2.5 min-w-0'}`}>
              <IconComp className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              {!isMini && <span className="truncate">{item.label}</span>}
            </span>

            {item.id === 'notifications' && notificationCount > 0 && (
              isMini ? (
                <span
                  className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#F59E0B] ring-2 ring-white"
                  aria-label={`${notificationCount} notifications`}
                />
              ) : (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                    isActive ? 'bg-white text-[#166534]' : 'bg-[#F59E0B] text-white'
                  }`}
                >
                  {notificationCount > 99 ? '99+' : notificationCount}
                </span>
              )
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      {/* Desktop Sticky & Collapsible Sidebar */}
      <aside
        aria-label="Employee Portal Sidebar"
        className={`hidden h-full shrink-0 flex-col border-r border-[#E2E8F0] bg-white transition-[width] duration-300 ease-in-out lg:flex ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {/* Top Workspace Label + Collapse / Expand Toggle */}
        <div
          className={`flex shrink-0 items-center border-b border-[#E2E8F0] px-3 py-2.5 ${
            collapsed ? 'justify-center' : 'justify-between gap-2'
          }`}
        >
          {!collapsed && (
            <p className="truncate pl-1 text-[10px] font-extrabold uppercase tracking-wider text-[#64748B]">
              {employee?.roleLabel || 'Employee'} Workspace
            </p>
          )}
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar to icons'}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar to icons'}
              aria-expanded={!collapsed}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] transition-colors hover:border-[#166534]/40 hover:bg-emerald-50 hover:text-[#166534] cursor-pointer"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {/* Sidebar Profile Card (Avatar, First/Last Name, Role & User ID) */}
        {renderProfileCard(collapsed)}

        {/* Scrollable Nav Items inside Sticky Sidebar */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-3">
          {renderNavItems(collapsed)}
        </div>
      </aside>

      {/* Mobile Slide-Out Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#166534]">
                {employee?.roleLabel || 'Employee'} Workspace
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                className="rounded-lg p-1 text-[#64748B] hover:bg-slate-100 cursor-pointer"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderProfileCard(false)}
            <div className="flex-1 overflow-y-auto p-4">
              {renderNavItems(false)}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
