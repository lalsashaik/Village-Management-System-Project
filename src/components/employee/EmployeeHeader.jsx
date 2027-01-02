import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Clock, LogOut, Menu, UserCog } from 'lucide-react';
import apLogo from '../../assets/images/aplogo.png';
import { NameInitialsAvatar } from '../common/NameInitialsAvatar';

export function formatShortEmployeeName(fullName, email) {
  const clean = String(fullName || '').trim();
  if (!clean) {
    return String(email || 'Employee').split('@')[0];
  }
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0];
  const firstLast = `${parts[0]} ${parts[parts.length - 1]}`;
  // If full first+last name is too long, show first name only cleanly
  if (firstLast.length > 20 || parts[0].length > 14) {
    return parts[0];
  }
  return firstLast;
}

export function EmployeeHeader({ employee, onSignOut, onToggleSidebar, onNavigateProfile }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  const scopeParts = [
    employee?.districtId,
    employee?.mandalId,
    employee?.villageId || employee?.panchayatId,
  ].filter(Boolean);

  const shortName = formatShortEmployeeName(employee?.displayName, employee?.email);
  const lastLoginLabel = employee?.lastLoginAt
    ? new Date(employee.lastLoginAt).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Active Session';

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onPointerDown = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-40 shrink-0 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm shadow-2xs">
      <div className="mx-auto flex max-w-full items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
        {/* Left: Telugu Portal Title + AP Emblem */}
        <div className="flex items-center gap-3">
          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className="rounded-xl border border-[#E2E8F0] bg-white p-2 text-[#1E293B] hover:border-[#166534] lg:hidden cursor-pointer"
              aria-label="Open employee navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}

          <div className="flex items-center gap-3">
            <img
              src={apLogo}
              alt="Government of Andhra Pradesh"
              className="h-10 w-10 shrink-0 object-contain sm:h-11 sm:w-11"
            />
            <div className="leading-tight">
              <h1 className="text-lg font-extrabold tracking-tight text-[#166534] sm:text-xl">
                మన ఊరు
              </h1>
              <p className="text-[11px] font-semibold text-[#64748B] sm:text-xs">
                ఆంధ్రప్రదేశ్ ప్రభుత్వం &bull; ఉద్యోగి పోర్టల్
              </p>
            </div>
          </div>
        </div>

        {/* Right: Avatar + Name + Employee ID Dropdown Box */}
        {employee && (
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className="flex items-center gap-2.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-left transition-colors hover:border-[#166534]/40 hover:bg-white cursor-pointer"
            >
              <NameInitialsAvatar
                name={employee.displayName || shortName}
                gender={employee.gender}
                photoUrl={employee.photoUrl}
                driveFileId={employee.driveFileId}
                alt={shortName}
                className="h-9 w-9 rounded-full border border-emerald-200"
                textClassName="text-xs"
              />
              <div className="hidden min-w-0 sm:block leading-tight">
                <p className="truncate text-xs font-extrabold text-[#1E293B]">{shortName}</p>
                <p className="font-mono text-[11px] font-bold text-[#166534]">
                  ID: {employee.employeeId || '—'}
                </p>
              </div>
              <ChevronDown
                className={`h-4 w-4 text-[#64748B] transition-transform ${
                  menuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-72 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xl"
              >
                <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                  <div className="flex items-center gap-3">
                    <NameInitialsAvatar
                      name={employee.displayName || shortName}
                      gender={employee.gender}
                      photoUrl={employee.photoUrl}
                      driveFileId={employee.driveFileId}
                      alt={employee.displayName}
                      className="h-11 w-11 rounded-full border border-emerald-200"
                      textClassName="text-sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#1E293B]">
                        {employee.displayName || employee.email}
                      </p>
                      <p className="truncate text-[11px] font-semibold text-[#166534]">
                        {employee.roleLabel} &bull; ID: {employee.employeeId}
                      </p>
                      <p className="truncate text-[10px] text-[#64748B]">
                        {scopeParts.length > 0 ? scopeParts.join(' > ') : 'Andhra Pradesh (Statewide)'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="border-b border-[#E2E8F0] px-4 py-2.5 text-xs text-[#475569]">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#64748B]">
                    <Clock className="h-3.5 w-3.5 text-[#166534]" />
                    <span>Last Login</span>
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-bold text-[#1E293B]">
                    {lastLoginLabel}
                  </p>
                </div>

                <div className="p-2 space-y-1">
                  {onNavigateProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onNavigateProfile();
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#1E293B] hover:bg-emerald-50 hover:text-[#166534] cursor-pointer"
                    >
                      <UserCog className="h-4 w-4" />
                      <span>My Profile &amp; Settings</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onSignOut?.();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
