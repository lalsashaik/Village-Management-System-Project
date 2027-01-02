import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  Database,
  FileBadge2,
  Globe,
  HardDrive,
  Landmark,
  Layers,
  LayoutDashboard,
  Map as MapIcon,
  Megaphone,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { NameInitialsAvatar } from '../common/NameInitialsAvatar';
import { formatShortEmployeeName } from './EmployeeHeader';

export const EMPLOYEE_NAV_TREE = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  {
    id: 'services_approvals',
    label: 'Services & Approvals',
    icon: ClipboardCheck,
    children: [
      { id: 'certificates', label: 'Services', icon: Briefcase },
      { id: 'verification', label: 'Verifications & Approvals', icon: CheckSquare },
    ],
  },
  {
    id: 'administration_staff',
    label: 'Administration & Staff',
    icon: Landmark,
    children: [
      { id: 'admin', label: 'Administration Management', icon: Landmark },
      { id: 'staff_profiles', label: 'Staff Profiles (Public)', icon: Users },
      { id: 'employees', label: 'Staff Management', icon: Users },
      { id: 'mapping', label: 'Location & Mapping', icon: MapIcon },
    ],
  },
  {
    id: 'public_portal_content',
    label: 'Public Portal Content',
    icon: Layers,
    children: [
      { id: 'web_management', label: 'Web Management', icon: Globe },
      { id: 'popup_notice', label: 'Popup / Overlay Banner', icon: Megaphone },
      { id: 'events', label: 'Events', icon: CalendarDays },
      { id: 'facilities', label: 'Facilities', icon: Building2 },
      { id: 'modules', label: 'Village Data & Schemes', icon: Database },
    ],
  },
  { id: 'site_appearance', label: 'Site Appearance', icon: Sparkles, superAdminOnly: true },
  { id: 'reports', label: 'Reports & Export', icon: BarChart3 },
  { id: 'files', label: 'Google Drive Storage', icon: HardDrive, superAdminOnly: true },
  { id: 'profile', label: 'Profile Settings', icon: UserCog },
];

export const EMPLOYEE_NAV_ITEMS = EMPLOYEE_NAV_TREE.flatMap((entry) =>
  entry.children ? entry.children : [entry]
);

export function EmployeeSidebar({
  employee,
  activeTab,
  onSelectTab,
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

  // Backwards compatibility mapping if old `transfers` or `announcements*` keys are used
  const normalizedActive =
    activeTab === 'transfers'
      ? 'employees'
      : ['announcements_news', 'announcements', 'news'].includes(activeTab)
        ? 'notifications'
        : activeTab;

  const isSuperAdmin = employee?.role === 'super_admin';

  const visibleTree = useMemo(() => {
    const canViewLeaf = (item) =>
      (isSuperAdmin || allowedSet.has(item.id)) && (!item.superAdminOnly || isSuperAdmin);

    return EMPLOYEE_NAV_TREE.map((entry) => {
      if (!entry.children) {
        return canViewLeaf(entry) ? entry : null;
      }
      const permittedChildren = entry.children.filter(canViewLeaf);
      if (permittedChildren.length === 0) return null;
      return { ...entry, children: permittedChildren };
    }).filter(Boolean);
  }, [allowedSet, isSuperAdmin]);

  const activeParentGroupId = useMemo(() => {
    const match = visibleTree.find(
      (entry) => entry.children && entry.children.some((c) => c.id === normalizedActive)
    );
    return match?.id || null;
  }, [visibleTree, normalizedActive]);

  const [openGroups, setOpenGroups] = useState(() =>
    activeParentGroupId ? { [activeParentGroupId]: true } : {}
  );

  useEffect(() => {
    if (activeParentGroupId) {
      setOpenGroups((prev) => ({ ...prev, [activeParentGroupId]: true }));
    }
  }, [activeParentGroupId]);

  const toggleGroup = (groupId) => {
    setOpenGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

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
            <NameInitialsAvatar
              name={fullName}
              gender={employee.gender}
              photoUrl={employee.photoUrl}
              driveFileId={employee.driveFileId}
              alt={fullName}
              className="h-9 w-9 rounded-full"
              textClassName="text-xs"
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
          <NameInitialsAvatar
            name={fullName}
            gender={employee.gender}
            photoUrl={employee.photoUrl}
            driveFileId={employee.driveFileId}
            alt={fullName}
            className="h-10 w-10 rounded-full border border-emerald-200"
            textClassName="text-xs"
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

  const renderLeafButton = (item, { isMini = false, isNested = false } = {}) => {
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
          isMini
            ? 'justify-center p-2.5'
            : isNested
              ? 'justify-between gap-2 px-2.5 py-2 text-left'
              : 'justify-between gap-2.5 px-3 py-2.5 text-left'
        } ${
          isActive
            ? 'bg-[#166534] text-white shadow-2xs'
            : 'text-[#334155] hover:bg-emerald-50/70 hover:text-[#166534]'
        }`}
      >
        <span className={`flex items-center ${isMini ? 'justify-center' : 'gap-2.5 min-w-0'}`}>
          <IconComp
            className={`${isNested && !isMini ? 'h-4 w-4' : 'h-4.5 w-4.5'} shrink-0`}
            aria-hidden="true"
          />
          {!isMini && <span className="truncate">{item.label}</span>}
        </span>
      </button>
    );
  };

  const renderNavItems = (isMini) => {
    if (isMini) {
      return (
        <div className="space-y-1.5">
          {visibleTree.map((entry, idx) => {
            if (!entry.children) {
              return renderLeafButton(entry, { isMini: true });
            }
            return (
              <div
                key={entry.id}
                className={idx > 0 ? 'space-y-1 border-t border-[#F1F5F9] pt-1.5' : 'space-y-1'}
              >
                {entry.children.map((child) => renderLeafButton(child, { isMini: true }))}
              </div>
            );
          })}
        </div>
      );
    }

    return (
      <div className="space-y-1">
        {visibleTree.map((entry) => {
          if (!entry.children) {
            return renderLeafButton(entry, { isMini: false });
          }

          const GroupIcon = entry.icon;
          const isOpen = Boolean(openGroups[entry.id]);
          const hasActiveChild = entry.children.some((c) => c.id === normalizedActive);

          return (
            <div key={entry.id} className="space-y-1">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleGroup(entry.id)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer ${
                  hasActiveChild
                    ? 'bg-emerald-50 text-[#14532D] ring-1 ring-emerald-200/80'
                    : 'text-[#1E293B] hover:bg-emerald-50/60 hover:text-[#166534]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <GroupIcon
                    className={`h-4.5 w-4.5 shrink-0 ${
                      hasActiveChild ? 'text-[#166534]' : 'text-[#475569]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{entry.label}</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#64748B] transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-[#166534]' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {isOpen && (
                <div className="ml-4 space-y-0.5 border-l-2 border-[#166534]/20 pl-2.5">
                  {entry.children.map((child) =>
                    renderLeafButton(child, { isMini: false, isNested: true })
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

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
            className="fixed inset-0 bg-slate-950/55"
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
