import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useNavigationType, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import { ScrollToTopButton } from '../../components/common/ScrollToTopButton';
import { Loading } from '../../components/common/Loading';
import { applyScrollPosition } from '../../utils/scrollHistory';
import { useEmployeeAuth } from '../../context/EmployeeAuthContext';
import {
  deleteDriveFile,
  fetchDriveFiles,
  fetchDriveStatus,
  startGoogleDriveOAuth,
  transitionDriveFileWorkflow,
} from '../../services/driveApiService';
import { EmployeeHeader } from '../../components/employee/EmployeeHeader';
import { EmployeeSidebar } from '../../components/employee/EmployeeSidebar';
import { DriveConnectionBanner } from '../../components/employee/DriveConnectionBanner';
import { DriveUploadPanel } from '../../components/employee/DriveUploadPanel';
import { DriveFileList } from '../../components/employee/DriveFileList';
import { DriveFileDetailModal } from '../../components/employee/DriveFileDetailModal';
import { DriveReplaceModal } from '../../components/employee/DriveReplaceModal';
import { EditorialManagementPanel } from '../../components/employee/EditorialManagementPanel';
import { EmployeeTransferPanel } from '../../components/employee/EmployeeTransferPanel';
import { AdministrationPanel } from '../../components/employee/AdministrationPanel';
import { RoleDashboardView } from '../../components/employee/RoleDashboardView';
import { VerificationQueuePanel } from '../../components/employee/VerificationQueuePanel';
import { CertificateManagementPanel } from '../../components/employee/CertificateManagementPanel';
import { LocationMappingPanel } from '../../components/employee/LocationMappingPanel';
import { CentralModulesPanel } from '../../components/employee/CentralModulesPanel';
import { ReportsExportPanel } from '../../components/employee/ReportsExportPanel';
import { EmployeeProfileSettings } from '../../components/employee/EmployeeProfileSettings';
import { WebManagementPanel } from '../../components/employee/WebManagementPanel';
import { PopupBannerPanel } from '../../components/employee/PopupBannerPanel';
import { FacilitiesManagementPanel } from '../../components/employee/FacilitiesManagementPanel';
import {
  SectionSubMenuHub,
  SubMenuBackBar,
} from '../../components/employee/SectionSubMenuHub';
import { getSectionHubConfig } from '../../components/employee/employeeHubConfig';

export const EMPLOYEE_TAB_TO_ROUTE = {
  dashboard: '/portal/dashboard',
  web_management: '/portal/homepage-management',
  site_appearance: '/portal/site-appearance',
  popup_notice: '/portal/popup-banner',
  certificates: '/portal/services',
  verification: '/portal/verifications',
  mapping: '/portal/location-mapping',
  announcements_news: '/portal/notifications',
  announcements: '/portal/notifications',
  news: '/portal/notifications',
  events: '/portal/events',
  admin: '/portal/administration-management',
  staff_profiles: '/portal/staff-profiles',
  facilities: '/portal/facilities',
  modules: '/portal/citizen-village-data',
  employees: '/portal/employees-transfers',
  transfers: '/portal/employees-transfers',
  reports: '/portal/reports-export',
  notifications: '/portal/notifications',
  files: '/portal/data-storage',
  profile: '/portal/profile-settings',
};

export function EmployeeDrivePage({ initialTab = 'dashboard' }) {
  const {
    authUser,
    employee,
    loading: authLoading,
    profileError,
    serverOnline,
    signOut,
    reloadProfile,
  } = useEmployeeAuth();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const [searchParams, setSearchParams] = useSearchParams();
  const mainScrollRef = useRef(null);
  const viewScrollMapRef = useRef(new Map());
  const navigationTypeRef = useRef(navigationType);
  navigationTypeRef.current = navigationType;
  const transitionTimerRef = useRef(null);

  const [activeTab, setActiveTab] = useState(initialTab);
  const [activeSubCard, setActiveSubCard] = useState(null);
  const [activeLeafCard, setActiveLeafCard] = useState(null);
  const [sectionTransitioning, setSectionTransitioning] = useState(false);
  const prevViewKeyRef = useRef(`${initialTab}::::`);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('vms_emp_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [driveStatus, setDriveStatus] = useState(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [connectingOAuth, setConnectingOAuth] = useState(false);
  const [oauthMessage, setOauthMessage] = useState(null);

  const [files, setFiles] = useState([]);
  const [filesLoading, setFilesLoading] = useState(true);
  const [filters, setFilters] = useState({ search: '', category: 'All', status: 'All' });
  const [busyFileId, setBusyFileId] = useState(null);

  const [detailFile, setDetailFile] = useState(null);
  const [replaceFile, setReplaceFile] = useState(null);
  const [actionAlert, setActionAlert] = useState(null);

  const handleToggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('vms_emp_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  };

  // Redirect unauthenticated users cleanly to Employee Login
  useEffect(() => {
    if (!authLoading && (!authUser || !employee?.roleDef)) {
      navigate('/portal/login', { replace: true });
    }
  }, [authLoading, authUser, employee, navigate]);

  // Keep activeTab synchronized with route `initialTab` and restore sub-hub card from URL query for Browser/Mobile Back
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const resolvedTab = ['announcements_news', 'announcements', 'news'].includes(activeTab)
      ? 'notifications'
      : activeTab === 'certificates'
        ? 'services'
        : activeTab;
    const hub = getSectionHubConfig(resolvedTab, employee);
    if (!hub) {
      setActiveSubCard(null);
      setActiveLeafCard(null);
      return;
    }
    const secKey = searchParams.get('section');
    const foundSub = secKey ? hub.cards.find((c) => c.key === secKey) || null : null;
    setActiveSubCard(foundSub);

    const leafKey = searchParams.get('item');
    if (foundSub?.subHubKey && leafKey) {
      const nested = getSectionHubConfig(foundSub.subHubKey, employee);
      setActiveLeafCard(nested?.cards.find((c) => c.key === leafKey) || null);
    } else {
      setActiveLeafCard(null);
    }
  }, [activeTab, searchParams, employee]);

  useEffect(() => {
    if (employee?.role === 'super_admin') return;
    const allowed = employee?.roleDef?.allowedModules;
    if (Array.isArray(allowed) && allowed.length > 0 && !allowed.includes(activeTab)) {
      navigate('/portal/dashboard', { replace: true });
      setActiveSubCard(null);
      setActiveLeafCard(null);
    }
  }, [employee?.roleDef?.allowedModules, activeTab, navigate]);

  const handleSelectSidebarTab = (tabId) => {
    const normalizedTab = ['announcements_news', 'announcements', 'news'].includes(tabId)
      ? 'notifications'
      : tabId;
    const targetRoute = EMPLOYEE_TAB_TO_ROUTE[normalizedTab] || '/portal/dashboard';
    setActiveTab(normalizedTab);
    setActiveSubCard(null);
    setActiveLeafCard(null);
    navigate(targetRoute);
  };

  useEffect(() => {
    const viewKey = `${activeTab}::${activeSubCard?.key || ''}::${activeLeafCard?.key || ''}`;
    if (prevViewKeyRef.current !== viewKey) {
      if (mainScrollRef.current && prevViewKeyRef.current) {
        viewScrollMapRef.current.set(prevViewKeyRef.current, mainScrollRef.current.scrollTop || 0);
      }
      prevViewKeyRef.current = viewKey;
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
      setSectionTransitioning(true);
      const targetTop = navigationTypeRef.current === 'POP' ? viewScrollMapRef.current.get(viewKey) || 0 : 0;
      const syncScroll = () => applyScrollPosition(targetTop, mainScrollRef.current);
      syncScroll();
      const raf = window.requestAnimationFrame(syncScroll);
      transitionTimerRef.current = setTimeout(() => {
        setSectionTransitioning(false);
        transitionTimerRef.current = null;
        applyScrollPosition(targetTop, mainScrollRef.current);
      }, 180);
      return () => {
        window.cancelAnimationFrame(raf);
      };
    }
    return undefined;
  }, [activeTab, activeSubCard?.key, activeLeafCard?.key]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    };
  }, []);

  // Surface OAuth callback status message from URL params
  useEffect(() => {
    const oauthResult = searchParams.get('oauth');
    if (!oauthResult) return;

    if (oauthResult === 'connected') {
      const account = searchParams.get('account');
      setOauthMessage({
        type: 'success',
        text: `Google Drive connected successfully${account ? ` (${account})` : ''}.`,
      });
    } else if (oauthResult === 'error') {
      setOauthMessage({
        type: 'error',
        text: searchParams.get('reason') || 'Google Drive OAuth authorization failed.',
      });
    }

    const next = new URLSearchParams(searchParams);
    next.delete('oauth');
    next.delete('account');
    next.delete('reason');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const loadDriveStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const s = await fetchDriveStatus();
      setDriveStatus(s);
    } catch (err) {
      setDriveStatus({ connected: false, error: err.message });
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const loadFiles = useCallback(async () => {
    setFilesLoading(true);
    try {
      const list = await fetchDriveFiles(filters);
      setFiles(list);
    } catch (err) {
      setActionAlert({ type: 'error', text: err.message });
    } finally {
      setFilesLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    if (employee?.roleDef) {
      loadDriveStatus();
    }
  }, [employee?.roleDef, serverOnline, loadDriveStatus]);

  useEffect(() => {
    if (employee?.roleDef) {
      loadFiles();
    }
  }, [employee?.roleDef, serverOnline, loadFiles]);

  const handleConnectOAuth = async () => {
    setConnectingOAuth(true);
    setOauthMessage(null);
    try {
      const { authUrl } = await startGoogleDriveOAuth();
      if (authUrl) {
        window.location.href = authUrl;
      }
    } catch (err) {
      setOauthMessage({ type: 'error', text: err.message });
      setConnectingOAuth(false);
    }
  };

  const handleWorkflowAction = async (fileId, action, visibility = 'public') => {
    let remarks = '';
    if (action === 'reject') {
      remarks = window.prompt('Enter reason for rejecting this file:', 'Needs clearer image / document') || '';
    }
    setBusyFileId(fileId);
    setActionAlert(null);
    try {
      const updated = await transitionDriveFileWorkflow({ fileId, action, visibility, remarks });
      setFiles((prev) => prev.map((f) => (f.fileId === fileId ? updated : f)));
      setActionAlert({
        type: 'success',
        text: `Updated "${updated.fileName}" to status: ${updated.status}.`,
      });
    } catch (err) {
      setActionAlert({ type: 'error', text: err.message });
    } finally {
      setBusyFileId(null);
    }
  };

  const handleDeleteFile = async (fileId) => {
    setBusyFileId(fileId);
    setActionAlert(null);
    try {
      await deleteDriveFile(fileId);
      setFiles((prev) => prev.filter((f) => f.fileId !== fileId));
      setActionAlert({
        type: 'success',
        text: 'File permanently deleted from Google Drive, Firebase RTDB, and Public Portal sync.',
      });
    } catch (err) {
      setActionAlert({ type: 'error', text: err.message });
    } finally {
      setBusyFileId(null);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/portal/login', { replace: true });
  };

  if (authLoading || !authUser || !employee?.roleDef) {
    if (profileError && !authLoading) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
          <div className="max-w-md rounded-2xl border border-red-200 bg-white px-6 py-5 text-center text-sm font-medium text-red-700 shadow-2xs">
            {profileError}
          </div>
        </div>
      );
    }
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <Loading fullScreen label="Loading Employee Portal session..." />
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#F8FAFC]">
      <EmployeeHeader
        employee={employee}
        onSignOut={handleSignOut}
        onToggleSidebar={() => setSidebarMobileOpen((v) => !v)}
        onNavigateProfile={() => handleSelectSidebarTab('profile')}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <EmployeeSidebar
          employee={employee}
          activeTab={activeTab}
          onSelectTab={handleSelectSidebarTab}
          collapsed={sidebarCollapsed}
          onToggleCollapse={handleToggleSidebarCollapsed}
          mobileOpen={sidebarMobileOpen}
          onCloseMobile={() => setSidebarMobileOpen(false)}
        />

        <main ref={mainScrollRef} className="min-w-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-7xl space-y-6">
            {actionAlert && (
              <div
                className={`vms-toast-enter flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium ${
                  actionAlert.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-[#166534]'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {actionAlert.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 vms-check-pop" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{actionAlert.text}</span>
              </div>
            )}

            {employee?.role === 'super_admin' &&
              !statusLoading &&
              driveStatus &&
              !driveStatus.connected &&
              !driveStatus.rtdbSyncMode &&
              activeTab !== 'files' && (
                <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 px-4 py-3.5 text-amber-950 shadow-xs sm:flex-row sm:items-center">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                    <div className="text-xs leading-relaxed">
                      <p className="font-bold text-amber-950">
                        Site Google Drive Session Needs Reconnection
                        {driveStatus.error ? ` (${driveStatus.error})` : ''}
                      </p>
                      <p className="mt-0.5 text-amber-900">
                        Existing Drive photos & PDFs cannot load until Google Drive OAuth is
                        reconnected once by Super Admin. Publish the OAuth consent screen &ldquo;In
                        Production&rdquo; in Google Cloud Console to prevent 7-day token expiry.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleConnectOAuth}
                    disabled={connectingOAuth}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#166534] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#14532D] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${connectingOAuth ? 'animate-spin' : ''}`}
                    />
                    {connectingOAuth ? 'Opening Google...' : 'Reconnect Google Drive'}
                  </button>
                </div>
              )}

            {sectionTransitioning ? (
              <Loading fullScreen label="Loading Portal Section..." />
            ) : (
              <div
                key={`${activeTab}::${activeSubCard?.key || 'root'}::${activeLeafCard?.key || 'leaf'}`}
                className="vms-page-enter space-y-6"
              >
                {activeTab === 'dashboard' && (
                  <RoleDashboardView employee={employee} />
                )}

                {(() => {
                  if (activeTab === 'dashboard') return null;

                  const resolvedTab = ['announcements_news', 'announcements', 'news'].includes(activeTab)
                    ? 'notifications'
                    : activeTab === 'certificates'
                      ? 'services'
                      : activeTab;
                  const hubConfig = getSectionHubConfig(resolvedTab, employee);
                  if (hubConfig && !activeSubCard) {
                    return (
                      <SectionSubMenuHub
                        title={hubConfig.title}
                        subtitle={hubConfig.subtitle}
                        icon={hubConfig.icon}
                        cards={hubConfig.cards}
                        onSelectCard={(card) => {
                          const next = new URLSearchParams(searchParams);
                          next.set('section', card.key);
                          next.delete('item');
                          setSearchParams(next);
                          setActiveSubCard(card);
                          setActiveLeafCard(null);
                        }}
                      />
                    );
                  }

                  // Handle 2nd-level Sub-Hub (e.g. Services -> Certificates -> Certificate Sub-Cards)
                  if (activeSubCard?.subHubKey && !activeLeafCard) {
                    const nestedHub = getSectionHubConfig(activeSubCard.subHubKey, employee);
                    if (nestedHub) {
                      return (
                        <div className="space-y-4">
                          <SubMenuBackBar
                            sectionTitle={hubConfig?.title || 'Services'}
                            activeCardTitle={activeSubCard.title}
                            onBack={() => {
                              const next = new URLSearchParams(searchParams);
                              next.delete('section');
                              next.delete('item');
                              setSearchParams(next);
                              setActiveSubCard(null);
                              setActiveLeafCard(null);
                            }}
                          />
                          <SectionSubMenuHub
                            title={nestedHub.title}
                            subtitle={nestedHub.subtitle}
                            icon={nestedHub.icon}
                            cards={nestedHub.cards}
                            onSelectCard={(leafCard) => {
                              const next = new URLSearchParams(searchParams);
                              next.set('section', activeSubCard.key);
                              next.set('item', leafCard.key);
                              setSearchParams(next);
                              setActiveLeafCard(leafCard);
                            }}
                          />
                        </div>
                      );
                    }
                  }

                  const activeNestedHub = activeSubCard?.subHubKey
                    ? getSectionHubConfig(activeSubCard.subHubKey, employee)
                    : null;

                  const backBar = activeLeafCard && activeNestedHub ? (
                    <SubMenuBackBar
                      sectionTitle={activeNestedHub.title}
                      activeCardTitle={activeLeafCard.title}
                      onBack={() => {
                        const next = new URLSearchParams(searchParams);
                        next.delete('item');
                        setSearchParams(next);
                        setActiveLeafCard(null);
                      }}
                    />
                  ) : hubConfig ? (
                    <SubMenuBackBar
                      sectionTitle={hubConfig.title}
                      activeCardTitle={activeSubCard?.title}
                      onBack={() => {
                        const next = new URLSearchParams(searchParams);
                        next.delete('section');
                        next.delete('item');
                        setSearchParams(next);
                        setActiveSubCard(null);
                        setActiveLeafCard(null);
                      }}
                    />
                  ) : null;

                  const subProps = (activeLeafCard?.props || activeSubCard?.props) || {};
                  const panelKey = activeLeafCard?.key || activeSubCard?.key || 'root';

                  return (
                    <div className="space-y-4">
                      {backBar}

                      {activeTab === 'web_management' && (
                        <WebManagementPanel
                          key={panelKey}
                          employee={employee}
                          {...subProps}
                        />
                      )}

                      {activeTab === 'site_appearance' && employee?.role === 'super_admin' && (
                        <WebManagementPanel
                          key="site_appearance_direct"
                          employee={employee}
                          initialSection="site_appearance"
                          directAppearanceOnly
                        />
                      )}

                      {activeTab === 'popup_notice' && (
                        <PopupBannerPanel
                          key="popup_notice_direct"
                          employee={employee}
                        />
                      )}

                      {activeTab === 'certificates' && (
                        <CertificateManagementPanel
                          key={panelKey}
                          employee={employee}
                          {...subProps}
                        />
                      )}

                      {activeTab === 'verification' && (
                        <VerificationQueuePanel
                          key={activeSubCard?.key || 'ver'}
                          employee={employee}
                          onNavigateTab={handleSelectSidebarTab}
                          {...subProps}
                        />
                      )}

                      {activeTab === 'mapping' && (
                        <LocationMappingPanel
                          key={activeSubCard?.key || 'map'}
                          employee={employee}
                          {...subProps}
                        />
                      )}

                      {activeTab === 'modules' && (
                        <CentralModulesPanel
                          key={activeSubCard?.key || 'mod'}
                          employee={employee}
                          {...subProps}
                        />
                      )}

                      {activeTab === 'files' && (
                        <div className="space-y-6">
                          <DriveConnectionBanner
                            status={driveStatus}
                            loading={statusLoading}
                            oauthMessage={oauthMessage}
                            canManageOAuth={Boolean(employee?.roleDef?.canManageOAuth)}
                            onRefresh={loadDriveStatus}
                            onConnectOAuth={handleConnectOAuth}
                            connectingOAuth={connectingOAuth}
                          />

                          <DriveUploadPanel
                            employee={employee}
                            driveConnected={Boolean(driveStatus?.connected)}
                            onUploadSuccess={() => {
                              loadFiles();
                            }}
                          />

                          <DriveFileList
                            files={files}
                            loading={filesLoading}
                            employee={employee}
                            filters={filters}
                            onFiltersChange={setFilters}
                            onRefresh={loadFiles}
                            onViewFile={setDetailFile}
                            onReplaceFile={setReplaceFile}
                            onWorkflowAction={handleWorkflowAction}
                            onDeleteFile={handleDeleteFile}
                            busyFileId={busyFileId}
                          />
                        </div>
                      )}

                      {['notifications', 'announcements_news', 'announcements', 'news', 'events'].includes(activeTab) && (
                        <EditorialManagementPanel
                          key={`${activeTab === 'events' ? 'events' : 'announcements'}_${activeSubCard?.key || 'ed'}`}
                          moduleType={activeTab === 'events' ? 'events' : 'announcements'}
                          employee={employee}
                          driveConnected={Boolean(driveStatus?.connected)}
                          initialStatusFilter={
                            subProps.initialStatusFilter ||
                            (activeTab === 'events' ? 'All' : 'published')
                          }
                          initialOpenCreate={Boolean(subProps.initialOpenCreate)}
                        />
                      )}

                      {activeTab === 'admin' && (
                        <AdministrationPanel
                          key={activeSubCard?.key || 'adm'}
                          employee={employee}
                          {...subProps}
                        />
                      )}

                      {activeTab === 'staff_profiles' && (
                        <AdministrationPanel
                          key={activeSubCard?.key || 'staff_prof'}
                          employee={employee}
                          allowedLevelKeys={['panchayat_staff', 'sachivalayam_staff']}
                          {...subProps}
                        />
                      )}

                      {activeTab === 'facilities' && (
                        <FacilitiesManagementPanel
                          key={activeSubCard?.key || 'fac'}
                          employee={employee}
                          {...subProps}
                        />
                      )}

                      {(activeTab === 'employees' || activeTab === 'transfers') && (
                        <EmployeeTransferPanel employee={employee} onSelfUpdated={reloadProfile} />
                      )}

                      {activeTab === 'reports' && (
                        <ReportsExportPanel
                          key={activeSubCard?.key || 'rep'}
                          employee={employee}
                          {...subProps}
                        />
                      )}

                      {activeTab === 'profile' && (
                        <EmployeeProfileSettings employee={employee} onProfileUpdated={reloadProfile} />
                      )}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Sticky Bottom Footer */}
      <footer className="sticky bottom-0 z-30 shrink-0 border-t border-[#E2E8F0] bg-white/95 px-4 py-2.5 text-[11px] text-[#64748B] backdrop-blur-sm sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            &copy; 2026 <strong className="font-semibold text-[#166534]">Mana Ooru (మన ఊరు)</strong> &bull; Panchayat Raj &amp; Rural Development, Govt. of Andhra Pradesh.
          </span>
          <span className="font-bold text-[#334155]">Developed By LALSA SHAIK</span>
        </div>
      </footer>

      <ScrollToTopButton scrollContainerRef={mainScrollRef} bottomOffsetClass="bottom-14" />

      <DriveFileDetailModal fileRecord={detailFile} onClose={() => setDetailFile(null)} />

      <DriveReplaceModal
        fileRecord={replaceFile}
        onClose={() => setReplaceFile(null)}
        onReplaced={(updated) => {
          setFiles((prev) => prev.map((f) => (f.fileId === updated.fileId ? updated : f)));
          setActionAlert({
            type: 'success',
            text: `Replaced "${updated.fileName}" in Google Drive. Status reset to Draft for re-verification.`,
          });
        }}
      />
    </div>
  );
}

export default EmployeeDrivePage;
